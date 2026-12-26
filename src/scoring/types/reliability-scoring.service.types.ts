import type { ScoreBand } from 'src/scoring/enums/score-band.enum'
import type { CalendarDate, DateWindow } from 'src/shared/date-time/calendar-date.types'
import type { AccountType } from 'src/shared/enums/account-type.enum'
import type { CategoryGroup } from 'src/shared/enums/category-group.enum'

import type { ResilienceScore } from './resilience.service.types'
import type { SignalScore } from './scoring-signal.types'

export type ScoringTransaction = {
    date: CalendarDate
    amountCents: number
    group: CategoryGroup
    categoryCode: string
    accountType: AccountType
}

export type ReliabilityScoringData = {
    scoringWindow: DateWindow
    transactions: ScoringTransaction[]
    essentialCategoryCodes: string[]
}

export type ScoreMetrics = {
    income_regularity: number
    income_coverage_ratio: number | null
    essential_payments_consistency: number
    good_months: number
    negative_balance_days: number
    late_fee_events: number
}

export type ScorePoints = {
    income_regularity: number
    income_coverage: number
    essential_consistency: number
    resilience: number
}

export type DataQuality = {
    transactions_in_window: number
    months_with_transactions: number
}

export type PartScores = {
    incomeRegularity: SignalScore<number>
    incomeCoverage: SignalScore<number | null>
    essentialConsistency: SignalScore<number>
    resilience: ResilienceScore
}

export type ReliabilityScore = {
    reliabilityIndex: number
    band: ScoreBand
    metrics: ScoreMetrics
    points: ScorePoints
    drivers: string[]
    dataQuality: DataQuality
    modelVersion: string
}
