import { HttpStatus, type INestApplication } from '@nestjs/common'
import nock from 'nock'
import request, { type Response, type Test } from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { createTestApp, mockAccounts, mockCategories, mockPages, mockRecordedUser1001, upstreamRow } from './helpers'

const SYNC_TO: string = '2026-12-19'

function getScore(app: INestApplication, userId: string, query: string): Test {
    return request(app.getHttpServer()).get(`/api/users/${userId}/reliability${query}`)
}

function postSync(app: INestApplication, userId: string): Test {
    return request(app.getHttpServer()).post(`/api/users/${userId}/sync`)
}

describe('GET /api/users/:userId/reliability', (): void => {
    let app: INestApplication

    beforeAll((): void => {
        nock.disableNetConnect()
        nock.enableNetConnect(/127\.0\.0\.1|localhost/)
    })

    beforeEach(async (): Promise<void> => {
        app = await createTestApp()
    })

    afterEach(async (): Promise<void> => {
        nock.cleanAll()
        await app.close()
    })

    afterAll((): void => {
        nock.enableNetConnect()
    })

    it('scores user_1001 from the recorded Banking API responses: 64, MEDIUM', async (): Promise<void> => {
        mockRecordedUser1001()
        await postSync(app, 'user_1001').expect(HttpStatus.OK)

        const response: Response = await getScore(app, 'user_1001', '?as_of=2026-02-20').expect(HttpStatus.OK)

        expect(response.body).toEqual({
            user_id: 'user_1001',
            from: '2026-02-20',
            currency: 'EUR',
            reliability_index: 64,
            score_band: 'MEDIUM',
            metrics: {
                income_regularity: 0.83,
                income_coverage_ratio: 1.43,
                essential_payments_consistency: 0.89,
                good_months: 4,
                negative_balance_days: 54,
                late_fee_events: 1
            },
            drivers: [
                'Income present in 5/6 months (+21)',
                'Income covers essential expenses 1.43x (+18)',
                'Essential payments present in 32/36 category-months (+22)',
                'Saved money in 3/6 months (+13)',
                'Estimated 54 days with a negative balance (-9)',
                '1 late fee event (-1)',
                'No significant high-risk spending (0)'
            ],
            window: { start: '2025-09-01', end: '2026-02-20' },
            model_version: 'reliability-index-v1',
            points: { income_regularity: 21, income_coverage: 18, essential_consistency: 22, resilience: 3 },
            data_quality: { transactions_in_window: 168, months_with_transactions: 6 },
            data_as_of: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
        })
    })

    describe(`with a user synced from 2025-09-01 to ${SYNC_TO}`, (): void => {
        beforeEach(async (): Promise<void> => {
            mockCategories()
            mockAccounts('user_2', [{ id: 'acc_2', type: 'checking' }])
            mockPages('acc_2', SYNC_TO, [
                [
                    upstreamRow('b1', 'acc_2', '2025-09-30', -10),
                    upstreamRow('b2', 'acc_2', '2025-10-01', -20),
                    upstreamRow('b3', 'acc_2', '2026-03-15', 1000, '9001'),
                    upstreamRow('b4', 'acc_2', '2026-03-16', -30),
                    upstreamRow('b5', 'acc_2', '2026-12-19', -5)
                ]
            ])

            await postSync(app, 'user_2').expect(HttpStatus.OK)
        })

        it('scores the first day of the window and as_of itself, and nothing outside', async (): Promise<void> => {
            const response: Response = await getScore(app, 'user_2', '?as_of=2026-03-15').expect(HttpStatus.OK)

            expect(response.body.window).toEqual({ start: '2025-10-01', end: '2026-03-15' })
            expect(response.body.data_quality.transactions_in_window).toBe(2)
        })

        it.each([
            ['2026-02-01', 'the window starts on the first synced day'],
            ['2026-12-19', 'as_of is the last synced day']
        ])('scores as_of=%s: %s', async (asOf: string): Promise<void> => {
            await getScore(app, 'user_2', `?as_of=${asOf}`).expect(HttpStatus.OK)
        })

        it.each([
            ['2026-01-31', 'the window starts before the first synced day'],
            ['2026-12-20', 'as_of is after the last synced day']
        ])('answers 409 for as_of=%s: %s', async (asOf: string): Promise<void> => {
            const response: Response = await getScore(app, 'user_2', `?as_of=${asOf}`).expect(HttpStatus.CONFLICT)

            expect(response.body).toMatchObject({
                code: 'SYNC_COVERAGE_INCOMPLETE',
                details: { latest_sync: { from: '2025-09-01', to: SYNC_TO } }
            })
        })

        it.each([
            ['a missing', ''],
            ['a repeated', '?as_of=2026-02-20&as_of=2026-02-21'],
            ['an impossible', '?as_of=2026-02-30']
        ])('rejects %s as_of with 400', async (_label: string, query: string): Promise<void> => {
            const response: Response = await getScore(app, 'user_2', query).expect(HttpStatus.BAD_REQUEST)

            expect(response.body.code).toBe('INVALID_AS_OF')
        })
    })

    it('answers 422 when the window is covered but holds no transactions', async (): Promise<void> => {
        mockCategories()
        mockAccounts('user_3', [{ id: 'acc_3', type: 'checking' }])
        mockPages('acc_3', SYNC_TO, [[]])
        await postSync(app, 'user_3').expect(HttpStatus.OK)

        const response: Response = await getScore(app, 'user_3', `?as_of=${SYNC_TO}`).expect(
            HttpStatus.UNPROCESSABLE_ENTITY
        )

        expect(response.body.code).toBe('INSUFFICIENT_DATA')
    })

    it('answers 404 for a user that was never synced', async (): Promise<void> => {
        const response: Response = await getScore(app, 'user_never', '?as_of=2026-02-20').expect(HttpStatus.NOT_FOUND)

        expect(response.body.code).toBe('USER_NOT_SYNCED')
    })
})
