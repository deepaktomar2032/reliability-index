import { Injectable } from '@nestjs/common'

import { SCORING_CONFIG } from 'src/scoring/scoring.config'
import type {
    PartScores,
    ReliabilityScore,
    ReliabilityScoringData
} from 'src/scoring/types/reliability-scoring.service.types'
import type { MonthlyTotals, ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import { getScoreBand } from 'src/scoring/utils/score-band.utils'
import { clampToRange } from 'src/scoring/utils/scoring-math.utils'
import type { CalendarDate, DateWindow } from 'src/shared/date-time/calendar-date.types'
import { getCalendarMonthsWindow } from 'src/shared/date-time/calendar-date.utils'

import { EssentialConsistencyService } from './essential-consistency.service'
import { IncomeCoverageService } from './income-coverage.service'
import { IncomeRegularityService } from './income-regularity.service'
import { ResilienceService } from './resilience.service'
import { ScoringLedgerService } from './scoring-ledger.service'

@Injectable()
export class ReliabilityScoringService {
    constructor(
        private readonly scoringLedgerService: ScoringLedgerService,
        private readonly incomeRegularityService: IncomeRegularityService,
        private readonly incomeCoverageService: IncomeCoverageService,
        private readonly essentialConsistencyService: EssentialConsistencyService,
        private readonly resilienceService: ResilienceService
    ) {}

    calculateReliabilityScore(scoringData: ReliabilityScoringData): ReliabilityScore {
        const ledger: ScoringLedger = this.scoringLedgerService.buildLedger(scoringData)

        const partScores: PartScores = this.calculatePartScores(ledger, scoringData.essentialCategoryCodes)

        const reliabilityIndex: number = this.calculateReliabilityIndex(partScores)

        const monthsWithTransactions: number = this.countMonthsWithTransactions(ledger)

        return {
            reliabilityIndex,
            band: getScoreBand(reliabilityIndex),
            metrics: {
                income_regularity: partScores.incomeRegularity.metric,
                income_coverage_ratio: partScores.incomeCoverage.metric,
                essential_payments_consistency: partScores.essentialConsistency.metric,
                good_months: this.countGoodMonths(ledger),
                negative_balance_days: partScores.resilience.negativeBalanceDays,
                late_fee_events: partScores.resilience.lateFeeEvents
            },
            points: {
                income_regularity: partScores.incomeRegularity.points,
                income_coverage: partScores.incomeCoverage.points,
                essential_consistency: partScores.essentialConsistency.points,
                resilience: partScores.resilience.points
            },
            drivers: this.collectDrivers(partScores, monthsWithTransactions, ledger.months.length),
            dataQuality: {
                transactions_in_window: ledger.transactionCount,
                months_with_transactions: monthsWithTransactions
            },
            modelVersion: SCORING_CONFIG.modelVersion
        }
    }

    getScoringWindow(asOf: CalendarDate): DateWindow {
        return getCalendarMonthsWindow(asOf, SCORING_CONFIG.windowMonths)
    }

    private calculatePartScores(ledger: ScoringLedger, essentialCategoryCodes: string[]): PartScores {
        return {
            incomeRegularity: this.incomeRegularityService.calculateScore(ledger),
            incomeCoverage: this.incomeCoverageService.calculateScore(ledger),
            essentialConsistency: this.essentialConsistencyService.calculateScore(ledger, essentialCategoryCodes),
            resilience: this.resilienceService.calculateScore(ledger)
        }
    }

    private calculateReliabilityIndex(partScores: PartScores): number {
        const totalPoints: number =
            partScores.incomeRegularity.points +
            partScores.incomeCoverage.points +
            partScores.essentialConsistency.points +
            partScores.resilience.points

        return clampToRange(totalPoints, 0, 100)
    }

    private collectDrivers(partScores: PartScores, monthsWithTransactions: number, monthCount: number): string[] {
        const drivers: string[] = [
            partScores.incomeRegularity.driver,
            partScores.incomeCoverage.driver,
            partScores.essentialConsistency.driver,
            ...partScores.resilience.drivers
        ]

        if (monthsWithTransactions < monthCount) {
            drivers.push(
                `Transactions in only ${monthsWithTransactions}/${monthCount} months; history may be incomplete`
            )
        }

        return drivers
    }

    private countMonthsWithTransactions(ledger: ScoringLedger): number {
        return ledger.months.filter((month: MonthlyTotals): boolean => month.transactionCount > 0).length
    }

    private countGoodMonths(ledger: ScoringLedger): number {
        return ledger.months.filter((month: MonthlyTotals): boolean => month.creditCents >= month.essentialNetCents)
            .length
    }
}
