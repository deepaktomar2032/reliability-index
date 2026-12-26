import { HttpStatus, type INestApplication } from '@nestjs/common'
import nock from 'nock'
import type { Transaction } from 'objection'
import request, { type Response, type Test } from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SyncLogModel } from 'src/sync-log/models/sync-log.model'
import { SyncLogService } from 'src/sync-log/services/sync-log.service'

import {
    BANK_URL,
    HISTORY_START,
    countRows,
    createTestApp,
    mockAccounts,
    mockCategories,
    mockPages,
    upstreamRow
} from './helpers'
import type { MockAccount, UpstreamRow } from './helpers.types'

const SYNC_TO: string = '2026-12-19'
const USER_ID: string = 'user_1'

const ACCOUNTS: MockAccount[] = [
    { id: 'acc_chk', type: 'checking' },
    { id: 'acc_sav', type: 'savings' }
]

const CHECKING_PAGES: UpstreamRow[][] = [
    [
        upstreamRow('t3', 'acc_chk', '2026-03-01', -950, '6513'),
        upstreamRow('t1', 'acc_chk', '2025-09-28', 3200, '9001')
    ],
    [upstreamRow('t5', 'acc_chk', '2026-06-10', -40.15), upstreamRow('t2', 'acc_chk', '2025-10-02', -4.85)],
    [upstreamRow('t4', 'acc_chk', '2026-01-15', -19.99)]
]

const SAVINGS_PAGES: UpstreamRow[][] = [
    [upstreamRow('s1', 'acc_sav', '2025-09-28', 300, '6540'), upstreamRow('s2', 'acc_sav', '2025-10-28', 300, '6540')]
]

function mockSuccessfulSync(): void {
    mockCategories()
    mockAccounts(USER_ID, ACCOUNTS)
    mockPages('acc_chk', SYNC_TO, CHECKING_PAGES)
    mockPages('acc_sav', SYNC_TO, SAVINGS_PAGES)
}

function mockCheckingAccountOnly(): void {
    mockCategories()
    mockAccounts(USER_ID, [ACCOUNTS[0]])
}

function postSync(app: INestApplication, userId: string = USER_ID): Test {
    return request(app.getHttpServer()).post(`/api/users/${userId}/sync`)
}

describe('POST /api/users/:userId/sync', (): void => {
    let app: INestApplication

    async function expectNothingStored(): Promise<void> {
        expect(await countRows(app, 'users')).toBe(0)
        expect(await countRows(app, 'transactions')).toBe(0)
        expect(await countRows(app, 'sync_logs')).toBe(0)
    }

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

    it('fetches every page of every account and returns the summary', async (): Promise<void> => {
        mockSuccessfulSync()

        const response: Response = await postSync(app).expect(HttpStatus.OK)

        expect(response.body).toEqual({
            user_id: USER_ID,
            synced_accounts: 2,
            new_transactions: 7,
            duplicate_transactions: 0,
            synced_from: HISTORY_START,
            synced_to: SYNC_TO
        })

        expect(nock.pendingMocks()).toEqual([])
        expect(await countRows(app, 'transactions')).toBe(7)
        expect(await countRows(app, 'sync_logs')).toBe(1)
    })

    it('stores nothing twice on a re-sync', async (): Promise<void> => {
        mockSuccessfulSync()
        await postSync(app).expect(HttpStatus.OK)
        mockSuccessfulSync()

        const response: Response = await postSync(app).expect(HttpStatus.OK)

        expect(response.body).toMatchObject({ new_transactions: 0, duplicate_transactions: 7 })
        expect(await countRows(app, 'transactions')).toBe(7)
    })

    describe('fails with 502 and stores nothing', (): void => {
        it('when the same transaction ID is on two pages (the offset moved)', async (): Promise<void> => {
            mockCheckingAccountOnly()
            mockPages('acc_chk', SYNC_TO, [[CHECKING_PAGES[0][0]], [CHECKING_PAGES[0][0]]])

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body.details).toMatchObject({ rule: 'duplicate_id_in_sync', entity_id: 't3' })
            await expectNothingStored()
        })

        it('when a cursor repeats', async (): Promise<void> => {
            mockCheckingAccountOnly()
            nock(BANK_URL)
                .get('/accounts/acc_chk/transactions')
                .query({ from: HISTORY_START, to: SYNC_TO })
                .reply(HttpStatus.OK, { transactions: [CHECKING_PAGES[0][0]], next_cursor: 'c1' })

            nock(BANK_URL)
                .get('/accounts/acc_chk/transactions')
                .query({ from: HISTORY_START, to: SYNC_TO, cursor: 'c1' })
                .reply(HttpStatus.OK, { transactions: [CHECKING_PAGES[0][1]], next_cursor: 'c1' })

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body.details).toMatchObject({ rule: 'repeated_cursor' })
            await expectNothingStored()
        })

        it('when a page has no next_cursor key, instead of quietly ending the paging', async (): Promise<void> => {
            mockCheckingAccountOnly()
            nock(BANK_URL)
                .get('/accounts/acc_chk/transactions')
                .query({ from: HISTORY_START, to: SYNC_TO })
                .reply(HttpStatus.OK, { transactions: [CHECKING_PAGES[0][0]] })

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body.code).toBe('UPSTREAM_DATA_INVALID')
            await expectNothingStored()
        })

        it('when a page holds a transaction of another account', async (): Promise<void> => {
            mockCheckingAccountOnly()
            mockPages('acc_chk', SYNC_TO, [[upstreamRow('x1', 'acc_other', '2026-01-01', -1)]])

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body.details).toMatchObject({ rule: 'account_mismatch', entity_id: 'x1' })
            await expectNothingStored()
        })

        it('when the Banking API keeps failing (3 attempts)', async (): Promise<void> => {
            mockCheckingAccountOnly()
            nock(BANK_URL)
                .get('/accounts/acc_chk/transactions')
                .query(true)
                .times(3)
                .reply(HttpStatus.INTERNAL_SERVER_ERROR)

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body).toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', details: { status: 500 } })
            await expectNothingStored()
        })

        it('when the Banking API answers 404 to the first call (a wrong base URL)', async (): Promise<void> => {
            nock(BANK_URL).get('/dictionaries/merchant-categories').reply(HttpStatus.NOT_FOUND)

            const response: Response = await postSync(app).expect(HttpStatus.BAD_GATEWAY)

            expect(response.body).toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', details: { status: 404 } })
            await expectNothingStored()
        })
    })

    it('retries a 503 and then succeeds', async (): Promise<void> => {
        mockCheckingAccountOnly()
        nock(BANK_URL)
            .get('/accounts/acc_chk/transactions')
            .query({ from: HISTORY_START, to: SYNC_TO })
            .reply(HttpStatus.SERVICE_UNAVAILABLE)

        mockPages('acc_chk', SYNC_TO, [CHECKING_PAGES[2]])

        const response: Response = await postSync(app).expect(HttpStatus.OK)

        expect(response.body.new_transactions).toBe(1)
    })

    it('rolls back every write when saving fails after the last write', async (): Promise<void> => {
        const syncLogService: SyncLogService = app.get(SyncLogService)
        const insert: SyncLogService['insert'] = syncLogService.insert.bind(syncLogService)

        vi.spyOn(syncLogService, 'insert').mockImplementation(
            async (syncLog: Partial<SyncLogModel>, trx: Transaction): Promise<SyncLogModel> => {
                await insert(syncLog, trx)

                throw new Error('simulated failure before commit')
            }
        )

        mockSuccessfulSync()

        await postSync(app).expect(HttpStatus.INTERNAL_SERVER_ERROR)
        await expectNothingStored()
    })

    it('answers 404 for a user the Banking API does not know', async (): Promise<void> => {
        mockCategories()
        nock(BANK_URL)
            .get('/users/ghost/accounts')
            .reply(HttpStatus.NOT_FOUND, { error: 'No accounts found for user ghost' })

        const response: Response = await postSync(app, 'ghost').expect(HttpStatus.NOT_FOUND)

        expect(response.body.code).toBe('USER_NOT_FOUND')
    })

    it('rejects an invalid user ID with 400 before calling the Banking API', async (): Promise<void> => {
        const response: Response = await postSync(app, 'bad!id').expect(HttpStatus.BAD_REQUEST)

        expect(response.body.code).toBe('INVALID_USER_ID')
    })

    it('skips a transaction whose category code is not in the dictionary and stores the rest', async (): Promise<void> => {
        mockCheckingAccountOnly()
        mockPages('acc_chk', SYNC_TO, [[upstreamRow('x1', 'acc_chk', '2026-01-01', -1, '0000'), CHECKING_PAGES[2][0]]])

        const response: Response = await postSync(app).expect(HttpStatus.OK)

        expect(response.body.new_transactions).toBe(1)
        expect(await countRows(app, 'transactions')).toBe(1)
    })
})
