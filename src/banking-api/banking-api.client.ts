import { HttpStatus, Injectable } from '@nestjs/common'
import { ZodError } from 'zod'

import { convertEurosToCents } from 'src/shared/currency/currency.utils'
import type { CalendarDate, DateWindow } from 'src/shared/date-time/calendar-date.types'
import { parseCalendarDate } from 'src/shared/date-time/calendar-date.utils'
import { env } from 'src/shared/env'
import { throwDataInvalidError, throwDataInvalidErrorFromZod } from 'src/shared/errors/data-invalid-error'
import { UpstreamUnavailableException } from 'src/shared/errors/upstream-unavailable.exception'
import { RestClient } from 'src/shared/rest-client/rest-client'

import { BANKING_API_PATHS } from './banking-api.endpoints'
import { AccountsResponseSchema } from './external/accounts.schema'
import { CategoriesResponseSchema } from './external/categories.schema'
import type {
    AccountRow,
    AccountsResponse,
    CategoriesResponse,
    TransactionPageResponse,
    TransactionRow
} from './external/responses.types'
import { TransactionPageResponseSchema } from './external/transactions.schema'
import type { Account, MerchantCategory, Transaction, TransactionPage } from './types/banking-api.types'

const MAX_PAGES_PER_ACCOUNT: number = 100

@Injectable()
export class BankingApiClient extends RestClient {
    constructor() {
        super(env.BANKING_API_BASE_URL, { Authorization: `Bearer ${env.BANKING_API_KEY}` })
    }

    async fetchCategories(): Promise<MerchantCategory[]> {
        try {
            const response: unknown = await this.get(BANKING_API_PATHS.categories)
            const categoriesResponse: CategoriesResponse = CategoriesResponseSchema.parse(response)

            return categoriesResponse.categories
        } catch (error) {
            if (error instanceof ZodError) {
                throwDataInvalidErrorFromZod(error)
            }

            throw error
        }
    }

    async fetchAccounts(userId: string): Promise<Account[]> {
        try {
            const response: unknown = await this.get(BANKING_API_PATHS.accounts(userId))
            const accountsResponse: AccountsResponse = AccountsResponseSchema.parse(response)

            this.checkAccountsBelongToUser(accountsResponse, userId)

            return accountsResponse.accounts.map((account: AccountRow): Account => ({
                providerId: account.id,
                type: account.type,
                currency: account.currency
            }))
        } catch (error) {
            if (error instanceof UpstreamUnavailableException && error.upstreamStatus === HttpStatus.NOT_FOUND) {
                return []
            }

            if (error instanceof ZodError) {
                throwDataInvalidErrorFromZod(error)
            }

            throw error
        }
    }

    async fetchTransactions(accountId: string, requestedRange: DateWindow): Promise<Transaction[]> {
        const transactions: Transaction[] = []
        const seenCursors: Set<string> = new Set<string>()
        let cursor: string | undefined

        for (let pageNumber: number = 1; pageNumber <= MAX_PAGES_PER_ACCOUNT; pageNumber++) {
            const page: TransactionPage = await this.fetchTransactionPage(accountId, requestedRange, cursor)

            transactions.push(...page.transactions)

            if (page.nextCursor === null) {
                return transactions
            }

            if (page.transactions.length === 0) {
                throwDataInvalidError('empty_page_with_cursor', accountId)
            }

            if (seenCursors.has(page.nextCursor)) {
                throwDataInvalidError('repeated_cursor', accountId)
            }

            seenCursors.add(page.nextCursor)
            cursor = page.nextCursor
        }

        throwDataInvalidError('max_pages_exceeded', accountId)
    }

    private async fetchTransactionPage(
        accountId: string,
        requestedRange: DateWindow,
        cursor: string | undefined
    ): Promise<TransactionPage> {
        try {
            const response: unknown = await this.get(BANKING_API_PATHS.transactions(accountId), {
                from: requestedRange.start,
                to: requestedRange.end,
                cursor
            })

            const transactionPageResponse: TransactionPageResponse = TransactionPageResponseSchema.parse(response)

            this.checkTransactionsMatchRequest(transactionPageResponse, accountId, requestedRange)

            return {
                transactions: transactionPageResponse.transactions.map((transaction: TransactionRow): Transaction => ({
                    providerId: transaction.id,
                    providerAccountId: transaction.account_id,
                    date: parseCalendarDate(transaction.date) as CalendarDate,
                    amountCents: convertEurosToCents(transaction.amount) as number,
                    currency: transaction.currency,
                    merchantCategoryCode: transaction.merchant_category_code,
                    merchantName: transaction.merchant_name ?? null,
                    description: transaction.description ?? null
                })),
                nextCursor: transactionPageResponse.next_cursor
            }
        } catch (error) {
            if (error instanceof ZodError) {
                throwDataInvalidErrorFromZod(error)
            }

            throw error
        }
    }

    private checkAccountsBelongToUser(accountsResponse: AccountsResponse, userId: string): void {
        const otherUsersAccount: AccountRow | undefined = accountsResponse.accounts.find(
            (account: AccountRow): boolean => account.user_id !== userId
        )

        if (otherUsersAccount) {
            throwDataInvalidError('account_user_mismatch', otherUsersAccount.id)
        }
    }

    private checkTransactionsMatchRequest(
        transactionPageResponse: TransactionPageResponse,
        accountId: string,
        requestedRange: DateWindow
    ): void {
        const transactions: TransactionRow[] = transactionPageResponse.transactions

        const otherAccountsTransaction: TransactionRow | undefined = transactions.find(
            (transaction: TransactionRow): boolean => transaction.account_id !== accountId
        )

        if (otherAccountsTransaction) {
            throwDataInvalidError('account_mismatch', otherAccountsTransaction.id)
        }

        const transactionOutsideRange: TransactionRow | undefined = transactions.find(
            (transaction: TransactionRow): boolean =>
                transaction.date < requestedRange.start || transaction.date > requestedRange.end
        )

        if (transactionOutsideRange) {
            throwDataInvalidError('date_out_of_range', transactionOutsideRange.id)
        }
    }
}
