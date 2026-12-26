import { Injectable } from '@nestjs/common'

import { SCORING_CONFIG } from 'src/scoring/scoring.config'
import type { MonthlyTotals, ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import type { SignalScore } from 'src/scoring/types/scoring-signal.types'
import { formatPoints, roundHalfUp, roundToTwoDecimals } from 'src/scoring/utils/scoring-math.utils'

@Injectable()
export class IncomeRegularityService {
    calculateScore(ledger: ScoringLedger): SignalScore<number> {
        const totalMonths: number = ledger.months.length

        const monthsWithIncome: number = ledger.months.filter(
            (month: MonthlyTotals): boolean => month.creditCents > 0
        ).length

        const incomeRegularity: number = roundToTwoDecimals(monthsWithIncome / totalMonths)
        const points: number = roundHalfUp(incomeRegularity * SCORING_CONFIG.incomeRegularity.maxPoints)

        return {
            metric: incomeRegularity,
            points,
            driver: `Income present in ${monthsWithIncome}/${totalMonths} months ${formatPoints(points)}`
        }
    }
}
