import { Injectable } from '@nestjs/common'

import { SCORING_CONFIG } from 'src/scoring/scoring.config'
import type {
    NegativeBalanceScore,
    ResilienceScore,
    ResilienceSignalScore
} from 'src/scoring/types/resilience.service.types'
import type { MonthlyTotals, ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import type { ResilienceConfig } from 'src/scoring/types/scoring.config.types'
import { clampToRange, formatPoints, roundHalfUp } from 'src/scoring/utils/scoring-math.utils'

const RESILIENCE_CONFIG: ResilienceConfig = SCORING_CONFIG.resilience

@Injectable()
export class ResilienceService {
    calculateScore(ledger: ScoringLedger): ResilienceScore {
        const savingsScore: ResilienceSignalScore = this.scoreSavings(ledger)
        const negativeBalanceScore: NegativeBalanceScore = this.scoreNegativeBalanceDays(ledger)
        const lateFeeScore: ResilienceSignalScore = this.scoreLateFees(ledger)
        const highRiskScore: ResilienceSignalScore = this.scoreHighRiskSpending(ledger)

        const totalPoints: number =
            savingsScore.points + negativeBalanceScore.points + lateFeeScore.points + highRiskScore.points

        return {
            points: clampToRange(totalPoints, RESILIENCE_CONFIG.min, RESILIENCE_CONFIG.max),
            negativeBalanceDays: negativeBalanceScore.negativeDays,
            lateFeeEvents: ledger.feeEventCount,
            drivers: [savingsScore.driver, negativeBalanceScore.driver, lateFeeScore.driver, highRiskScore.driver]
        }
    }

    private scoreSavings(ledger: ScoringLedger): ResilienceSignalScore {
        const totalMonths: number = ledger.months.length

        const monthsWithSaving: number = ledger.months.filter(
            (month: MonthlyTotals): boolean => month.netSavingsCents > 0
        ).length

        const points: number = roundHalfUp((monthsWithSaving / totalMonths) * RESILIENCE_CONFIG.savings.maxPoints)

        if (monthsWithSaving === 0) {
            return { points, driver: 'No savings in the window (0)' }
        }

        return { points, driver: `Saved money in ${monthsWithSaving}/${totalMonths} months ${formatPoints(points)}` }
    }

    private scoreNegativeBalanceDays(ledger: ScoringLedger): NegativeBalanceScore {
        let balanceCents: number = 0
        let negativeDays: number = 0

        for (const day of ledger.days) {
            balanceCents += ledger.netCentsByDay.get(day) ?? 0

            if (balanceCents < 0) {
                negativeDays++
            }
        }

        const { maxPenalty, daysForMaxPenalty }: ResilienceConfig['negativeBalance'] = RESILIENCE_CONFIG.negativeBalance
        const points: number = -roundHalfUp(maxPenalty * Math.min(1, negativeDays / daysForMaxPenalty))

        if (negativeDays === 0) {
            return { points, negativeDays, driver: 'No days with a negative balance (estimated) (0)' }
        }

        return {
            points,
            negativeDays,
            driver: `Estimated ${negativeDays} days with a negative balance ${formatPoints(points)}`
        }
    }

    private scoreLateFees(ledger: ScoringLedger): ResilienceSignalScore {
        const feeEventCount: number = ledger.feeEventCount
        const { penaltyPerEvent, maxPenalty }: ResilienceConfig['lateFees'] = RESILIENCE_CONFIG.lateFees
        const points: number = -Math.min(maxPenalty, feeEventCount * penaltyPerEvent)

        if (feeEventCount === 0) {
            return { points, driver: 'No late fee events (0)' }
        }

        const eventWord: string = feeEventCount === 1 ? 'event' : 'events'

        return { points, driver: `${feeEventCount} late fee ${eventWord} ${formatPoints(points)}` }
    }

    private scoreHighRiskSpending(ledger: ScoringLedger): ResilienceSignalScore {
        if (ledger.outflowCents === 0) {
            return { points: 0, driver: 'No spending observed in window (0)' }
        }

        const { maxPenalty, shareForMaxPenalty }: ResilienceConfig['highRisk'] = RESILIENCE_CONFIG.highRisk
        const highRiskShare: number = ledger.highRiskCents / ledger.outflowCents
        const points: number = -roundHalfUp(maxPenalty * Math.min(1, highRiskShare / shareForMaxPenalty))

        if (points === 0) {
            return { points, driver: 'No significant high-risk spending (0)' }
        }

        const sharePercent: string = (100 * highRiskShare).toFixed(1)

        return { points, driver: `High-risk spending is ${sharePercent}% of outflow ${formatPoints(points)}` }
    }
}
