import { Test, type TestingModule } from '@nestjs/testing'
import { beforeAll, describe, expect, it } from 'vitest'

import { ScoreBand } from 'src/scoring/enums/score-band.enum'
import { ScoringModule } from 'src/scoring/scoring.module'
import type {
    ReliabilityScore,
    ReliabilityScoringData,
    ScoringTransaction
} from 'src/scoring/types/reliability-scoring.service.types'
import { getScoreBand } from 'src/scoring/utils/score-band.utils'
import { roundHalfUp } from 'src/scoring/utils/scoring-math.utils'
import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'
import { AccountType } from 'src/shared/enums/account-type.enum'
import { CategoryGroup } from 'src/shared/enums/category-group.enum'

import { IncomeCoverageService } from './income-coverage.service'
import { ReliabilityScoringService } from './reliability-scoring.service'

const ESSENTIAL_CATEGORY_CODES: string[] = ['6513', '5411', '4900']

const CATEGORY_GROUP_BY_CODE: Record<string, CategoryGroup> = {
    '6513': CategoryGroup.ESSENTIAL,
    '5411': CategoryGroup.ESSENTIAL,
    '9001': CategoryGroup.INCOME,
    '6540': CategoryGroup.SAVINGS,
    '6012': CategoryGroup.FEES,
    '7995': CategoryGroup.HIGH_RISK,
    '5812': CategoryGroup.DISCRETIONARY
}

function createTransaction(
    date: string,
    amountInEuros: number,
    categoryCode: string,
    accountType: AccountType = AccountType.CHECKING
): ScoringTransaction {
    return {
        date: date as CalendarDate,
        amountCents: Math.round(amountInEuros * 100),
        group: CATEGORY_GROUP_BY_CODE[categoryCode],
        categoryCode,
        accountType
    }
}

function createSalariedMonth(month: string): ScoringTransaction[] {
    return [
        createTransaction(`${month}-01`, -800, '6513'),
        createTransaction(`${month}-10`, -200, '5411'),
        createTransaction(`${month}-28`, 2000, '9001'),
        createTransaction(`${month}-28`, 100, '6540', AccountType.SAVINGS)
    ]
}

describe('ReliabilityScoringService', (): void => {
    let reliabilityScoringService: ReliabilityScoringService
    let incomeCoverageService: IncomeCoverageService

    beforeAll(async (): Promise<void> => {
        const testingModule: TestingModule = await Test.createTestingModule({ imports: [ScoringModule] }).compile()

        reliabilityScoringService = testingModule.get(ReliabilityScoringService)
        incomeCoverageService = testingModule.get(IncomeCoverageService)
    })

    function calculateScore(
        transactions: ScoringTransaction[],
        essentialCategoryCodes: string[] = ESSENTIAL_CATEGORY_CODES
    ): ReliabilityScore {
        const scoringData: ReliabilityScoringData = {
            scoringWindow: reliabilityScoringService.getScoringWindow('2026-02-20' as CalendarDate),
            transactions,
            essentialCategoryCodes
        }

        return reliabilityScoringService.calculateReliabilityScore(scoringData)
    }

    it('rounds half up, also for negatives and through float noise', (): void => {
        expect(roundHalfUp(12.5)).toBe(13)
        expect(roundHalfUp(-2.5)).toBe(-3)
        expect(roundHalfUp(0.58 * 25)).toBe(15)
    })

    it.each([
        [49, ScoreBand.LOW],
        [50, ScoreBand.MEDIUM],
        [74, ScoreBand.MEDIUM],
        [75, ScoreBand.HIGH]
    ])('puts index %i in band %s', (reliabilityIndex: number, band: ScoreBand): void => {
        expect(getScoreBand(reliabilityIndex)).toBe(band)
    })

    it.each([
        [0.5, 7.5],
        [1.5, 18.5],
        [2.5, 23.5],
        [5, 25]
    ])('gives coverage ratio %s → %s points', (coverageRatio: number, points: number): void => {
        expect(incomeCoverageService.calculateCoveragePoints(coverageRatio)).toBeCloseTo(points, 10)
    })

    it('scores a salaried user who saves every month', (): void => {
        const transactions: ScoringTransaction[] = ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01'].flatMap(
            createSalariedMonth
        )

        expect(calculateScore(transactions)).toEqual({
            reliabilityIndex: 73,
            band: ScoreBand.MEDIUM,
            metrics: {
                income_regularity: 0.83,
                income_coverage_ratio: 2.1,
                essential_payments_consistency: 0.56,
                good_months: 6,
                negative_balance_days: 27,
                late_fee_events: 0
            },
            points: { income_regularity: 21, income_coverage: 22, essential_consistency: 14, resilience: 16 },
            drivers: [
                'Income present in 5/6 months (+21)',
                'Income covers essential expenses 2.10x (+22)',
                'Essential payments present in 10/18 category-months (+14)',
                'Saved money in 5/6 months (+21)',
                'Estimated 27 days with a negative balance (-5)',
                'No late fee events (0)',
                'No significant high-risk spending (0)',
                'Transactions in only 5/6 months; history may be incomplete'
            ],
            dataQuality: { transactions_in_window: 20, months_with_transactions: 5 },
            modelVersion: 'reliability-index-v1'
        })
    })

    it('gives the same score when the transactions arrive in another order', (): void => {
        const transactions: ScoringTransaction[] = ['2025-09', '2025-10', '2025-11'].flatMap(createSalariedMonth)

        expect(calculateScore([...transactions].reverse())).toEqual(calculateScore(transactions))
    })

    it('scores a user with no spending without dividing by zero', (): void => {
        const reliabilityScore: ReliabilityScore = calculateScore([
            createTransaction('2025-09-10', 2000, '6540', AccountType.SAVINGS),
            createTransaction('2025-10-10', -500, '6540', AccountType.SAVINGS)
        ])

        expect(reliabilityScore.metrics.income_coverage_ratio).toBeNull()
        expect(reliabilityScore.points.income_coverage).toBe(15)
        expect(reliabilityScore.drivers).toContain('No spending observed in window (0)')
    })

    it('scores essential consistency 0 when the dictionary has no essential category', (): void => {
        const reliabilityScore: ReliabilityScore = calculateScore(createSalariedMonth('2025-09'), [])

        expect(reliabilityScore.metrics.essential_payments_consistency).toBe(0)
        expect(reliabilityScore.drivers).toContain('Essential payments present in 0/0 category-months (0)')
    })

    it('rewards money moved into savings, not money taken out', (): void => {
        const deposits: ScoringTransaction[] = [
            createTransaction('2025-09-10', -300, '6540', AccountType.CHECKING),
            createTransaction('2025-10-10', 300, '6540', AccountType.SAVINGS)
        ]

        const withdrawals: ScoringTransaction[] = [
            createTransaction('2025-09-10', -300, '6540', AccountType.SAVINGS),
            createTransaction('2025-10-10', 300, '6540', AccountType.CHECKING)
        ]

        expect(calculateScore(deposits).drivers).toContain('Saved money in 2/6 months (+8)')
        expect(calculateScore(withdrawals).drivers).toContain('No savings in the window (0)')
    })

    it('charges a 2% high-risk share exactly -1', (): void => {
        const reliabilityScore: ReliabilityScore = calculateScore([
            createTransaction('2025-09-01', 1000, '9001'),
            createTransaction('2025-09-02', -98, '5812'),
            createTransaction('2025-09-03', -2, '7995')
        ])

        expect(reliabilityScore.drivers).toContain('High-risk spending is 2.0% of outflow (-1)')
    })

    it('caps the late-fee penalty at -5', (): void => {
        const transactions: ScoringTransaction[] = Array.from(
            { length: 7 },
            (_unused: unknown, index: number): ScoringTransaction => createTransaction(`2025-09-1${index}`, -10, '6012')
        )

        expect(calculateScore(transactions).drivers).toContain('7 late fee events (-5)')
    })
})
