import { Injectable } from '@nestjs/common'

import { SCORING_CONFIG } from 'src/scoring/scoring.config'
import type { MonthlyTotals, ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import type { SignalScore } from 'src/scoring/types/scoring-signal.types'
import { formatPoints, roundHalfUp, roundToTwoDecimals } from 'src/scoring/utils/scoring-math.utils'

@Injectable()
export class EssentialConsistencyService {
    calculateScore(ledger: ScoringLedger, essentialCategoryCodes: string[]): SignalScore<number> {
        const essentialCodes: Set<string> = new Set(essentialCategoryCodes)
        const possibleCategoryMonths: number = ledger.months.length * essentialCodes.size

        const presentCategoryMonths: number = ledger.months.reduce(
            (total: number, month: MonthlyTotals): number =>
                total + this.countEssentialCategoriesPaid(month, essentialCodes),
            0
        )

        const consistency: number =
            possibleCategoryMonths === 0 ? 0 : roundToTwoDecimals(presentCategoryMonths / possibleCategoryMonths)

        const points: number = roundHalfUp(consistency * SCORING_CONFIG.essentialConsistency.maxPoints)

        return {
            metric: consistency,
            points,
            driver: `Essential payments present in ${presentCategoryMonths}/${possibleCategoryMonths} category-months ${formatPoints(points)}`
        }
    }

    private countEssentialCategoriesPaid(month: MonthlyTotals, essentialCodes: Set<string>): number {
        return [...month.essentialCategoryCodes].filter((categoryCode: string): boolean =>
            essentialCodes.has(categoryCode)
        ).length
    }
}
