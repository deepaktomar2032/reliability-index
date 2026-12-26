export type CoverageBreakpoint = readonly [ratio: number, points: number]

export type ScoringConfig = {
    modelVersion: string
    windowMonths: number
    incomeRegularity: { maxPoints: number }
    incomeCoverage: {
        breakpoints: ReadonlyArray<CoverageBreakpoint>
        neutralPoints: number
    }
    essentialConsistency: { maxPoints: number }
    resilience: ResilienceConfig
    bands: { highMin: number; mediumMin: number }
}

export type ResilienceConfig = {
    min: number
    max: number
    savings: { maxPoints: number }
    negativeBalance: { maxPenalty: number; daysForMaxPenalty: number }
    lateFees: { penaltyPerEvent: number; maxPenalty: number }
    highRisk: { maxPenalty: number; shareForMaxPenalty: number }
}
