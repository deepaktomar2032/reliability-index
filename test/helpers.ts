import { HttpStatus, type INestApplication } from '@nestjs/common'
import { Test, type TestingModule } from '@nestjs/testing'
import type { Knex } from 'knex'
import nock from 'nock'

import { AppModule } from 'src/app.module'
import { KNEX_CONNECTION } from 'src/database/database.module'
import { DateTimeService } from 'src/shared/date-time/date-time.service'
import { SYNC_CONFIG } from 'src/sync/sync.config'

import recordedAccounts from './fixtures/user_1001/accounts.json'
import recordedCategories from './fixtures/user_1001/categories.json'
import recordedPages from './fixtures/user_1001/pages.json'
import type { MockAccount, RecordedPage, RecordedPages, UpstreamCategory, UpstreamRow } from './helpers.types'

export const BANK_URL: string = 'http://bank.test'
export const HISTORY_START: string = SYNC_CONFIG.historyStart
const NOW: string = '2026-12-19T12:00:00Z'

const CATEGORIES: UpstreamCategory[] = [
    { code: '6513', name: 'Rent Payments', group: 'essential' },
    { code: '5411', name: 'Grocery Stores', group: 'essential' },
    { code: '9001', name: 'Payroll / Salary', group: 'income' },
    { code: '6540', name: 'Savings Transfer', group: 'savings' }
]

export async function createTestApp(): Promise<INestApplication> {
    process.env.BANKING_API_BASE_URL = BANK_URL
    process.env.BANKING_API_KEY = 'test-key'

    const moduleRef: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(DateTimeService)
        .useValue({ now: (): Date => new Date(NOW) })
        .compile()

    const app: INestApplication = moduleRef.createNestApplication()

    app.setGlobalPrefix('api')
    await app.init()

    return app
}

export async function countRows(app: INestApplication, table: 'transactions' | 'sync_logs' | 'users'): Promise<number> {
    const connection: Knex = app.get<Knex>(KNEX_CONNECTION)

    const [result]: { total: string | number }[] =
        await connection(table).count<{ total: string | number }[]>('* as total')

    return Number(result.total)
}

export function upstreamRow(
    id: string,
    accountId: string,
    date: string,
    amount: number,
    code: string = '5411'
): UpstreamRow {
    return {
        id,
        account_id: accountId,
        amount,
        currency: 'EUR',
        date,
        description: `ROW ${id}`,
        merchant_category_code: code,
        merchant_name: `Merchant ${code}`,
        type: amount >= 0 ? 'credit' : 'debit'
    }
}

export function mockCategories(): void {
    nock(BANK_URL).get('/dictionaries/merchant-categories').reply(HttpStatus.OK, { categories: CATEGORIES })
}

export function mockAccounts(userId: string, accounts: MockAccount[]): void {
    nock(BANK_URL)
        .get(`/users/${userId}/accounts`)
        .reply(HttpStatus.OK, {
            accounts: accounts.map((account: MockAccount): Record<string, unknown> => ({
                ...account,
                user_id: userId,
                currency: 'EUR'
            }))
        })
}

export function mockPages(accountId: string, to: string, pages: UpstreamRow[][]): void {
    const scope: nock.Scope = nock(BANK_URL)

    pages.forEach((transactions: UpstreamRow[], pageIndex: number): void => {
        const query: Record<string, string> = { from: HISTORY_START, to }

        if (pageIndex > 0) {
            query.cursor = `c${pageIndex}`
        }

        scope
            .get(`/accounts/${accountId}/transactions`)
            .query(query)
            .reply(HttpStatus.OK, {
                transactions,
                next_cursor: pageIndex < pages.length - 1 ? `c${pageIndex + 1}` : null
            })
    })
}

export function mockRecordedUser1001(): void {
    nock(BANK_URL).get('/dictionaries/merchant-categories').reply(HttpStatus.OK, recordedCategories)
    nock(BANK_URL).get('/users/user_1001/accounts').reply(HttpStatus.OK, recordedAccounts)

    for (const [accountId, pages] of Object.entries(recordedPages as RecordedPages)) {
        pages.forEach((page: RecordedPage): void => {
            nock(BANK_URL).get(`/accounts/${accountId}/transactions`).query(page.query).reply(HttpStatus.OK, page.body)
        })
    }
}
