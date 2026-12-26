import type { ScoringConfig } from './types/scoring.config.types'

export const SCORING_CONFIG: Readonly<ScoringConfig> = {
    modelVersion: 'reliability-index-v1',
    windowMonths: 6,
    incomeRegularity: { maxPoints: 25 },
    incomeCoverage: {
        breakpoints: [
            [0, 0],
            [1, 15],
            [2, 22],
            [3, 25]
        ],
        neutralPoints: 15
    },
    essentialConsistency: { maxPoints: 25 },
    resilience: {
        min: -20,
        max: 25,
        savings: { maxPoints: 25 },
        negativeBalance: { maxPenalty: 10, daysForMaxPenalty: 60 },
        lateFees: { penaltyPerEvent: 1, maxPenalty: 5 },
        highRisk: { maxPenalty: 5, shareForMaxPenalty: 0.2 }
    },
    bands: { highMin: 75, mediumMin: 50 }
}
