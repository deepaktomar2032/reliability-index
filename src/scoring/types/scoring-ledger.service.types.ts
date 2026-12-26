import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'

export type MonthlyTotals = {
    monthKey: string
    creditCents: number
    essentialNetCents: number
    essentialCategoryCodes: Set<string>
    netSavingsCents: number
    transactionCount: number
}

export type ScoringLedger = {
    months: MonthlyTotals[]
    days: CalendarDate[]
    netCentsByDay: Map<CalendarDate, number>
    creditCents: number
    essentialNetCents: number
    outflowCents: number
    highRiskCents: number
    feeEventCount: number
    transactionCount: number
}
