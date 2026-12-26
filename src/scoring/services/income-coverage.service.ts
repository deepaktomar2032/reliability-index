import { Injectable } from '@nestjs/common'

import { SCORING_CONFIG } from 'src/scoring/scoring.config'
import type { ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import type { SignalScore } from 'src/scoring/types/scoring-signal.types'
import type { CoverageBreakpoint } from 'src/scoring/types/scoring.config.types'
import { formatPoints, roundHalfUp, roundToTwoDecimals } from 'src/scoring/utils/scoring-math.utils'

@Injectable()
export class IncomeCoverageService {
    calculateScore(ledger: ScoringLedger): SignalScore<number | null> {
        if (ledger.essentialNetCents <= 0) {
            const neutralPoints: number = SCORING_CONFIG.incomeCoverage.neutralPoints

            return {
                metric: null,
                points: neutralPoints,
                driver: `No essential expenses detected; coverage neutral ${formatPoints(neutralPoints)}`
            }
        }

        const coverageRatio: number = roundToTwoDecimals(ledger.creditCents / ledger.essentialNetCents)
        const points: number = roundHalfUp(this.calculateCoveragePoints(coverageRatio))
        const ratioText: string = coverageRatio.toFixed(2)

        const driver: string =
            coverageRatio >= 1
                ? `Income covers essential expenses ${ratioText}x ${formatPoints(points)}`
                : `Income covers only ${ratioText}x of essential expenses ${formatPoints(points)}`

        return { metric: coverageRatio, points, driver }
    }

    calculateCoveragePoints(coverageRatio: number): number {
        const breakpoints: ReadonlyArray<CoverageBreakpoint> = SCORING_CONFIG.incomeCoverage.breakpoints

        const upperIndex: number = breakpoints.findIndex(
            ([ratio]: CoverageBreakpoint): boolean => ratio > coverageRatio
        )

        if (upperIndex === -1) {
            return breakpoints[breakpoints.length - 1][1]
        }

        if (upperIndex === 0) {
            return breakpoints[0][1]
        }

        const [lowerRatio, lowerPoints]: CoverageBreakpoint = breakpoints[upperIndex - 1]
        const [upperRatio, upperPoints]: CoverageBreakpoint = breakpoints[upperIndex]
        const shareOfStep: number = (coverageRatio - lowerRatio) / (upperRatio - lowerRatio)

        return lowerPoints + shareOfStep * (upperPoints - lowerPoints)
    }
}
