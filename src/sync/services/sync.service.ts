import { Injectable, NotFoundException } from '@nestjs/common'
import type { Transaction as DatabaseTransaction } from 'objection'

import type { AccountModel } from 'src/account/models/account.model'
import { AccountService } from 'src/account/services/account.service'
import { BankingApiClient } from 'src/banking-api/banking-api.client'
import type { Account, MerchantCategory, Transaction } from 'src/banking-api/types/banking-api.types'
import { BaseModel } from 'src/database/models/base.model'
import type { MerchantCategoryModel } from 'src/merchant/models/merchant-category.model'
import { MerchantService } from 'src/merchant/services/merchant.service'
import { mapWithConcurrency } from 'src/shared/concurrency/concurrency.utils'
import type { CalendarDate, DateWindow } from 'src/shared/date-time/calendar-date.types'
import { parseCalendarDate, toUtcCalendarDate } from 'src/shared/date-time/calendar-date.utils'
import { DateTimeService } from 'src/shared/date-time/date-time.service'
import { CategoryGroup } from 'src/shared/enums/category-group.enum'
import { throwDataInvalidError } from 'src/shared/errors/data-invalid-error'
import { ErrorCode } from 'src/shared/errors/error-codes'
import { Logger } from 'src/shared/logger/logger.service'
import { SyncLogService } from 'src/sync-log/services/sync-log.service'
import { SYNC_CONFIG } from 'src/sync/sync.config'
import type { SyncResponse, SyncSnapshot, TransactionCounts } from 'src/sync/types/sync.types'
import type { TransactionModel } from 'src/transaction/models/transaction.model'
import { TransactionService } from 'src/transaction/services/transaction.service'
import type { UserModel } from 'src/user/models/user.model'
import { UserService } from 'src/user/services/user.service'

@Injectable()
export class SyncService {
    private readonly logger: Logger = new Logger(SyncService.name)

    constructor(
        private readonly bankingApiClient: BankingApiClient,
        private readonly userService: UserService,
        private readonly merchantService: MerchantService,
        private readonly accountService: AccountService,
        private readonly transactionService: TransactionService,
        private readonly syncLogService: SyncLogService,
        private readonly dateTimeService: DateTimeService
    ) {}

    async syncUser(userId: string): Promise<SyncResponse> {
        const historyStart: CalendarDate = parseCalendarDate(SYNC_CONFIG.historyStart) as CalendarDate
        const syncRange: DateWindow = { start: historyStart, end: toUtcCalendarDate(this.dateTimeService.now()) }

        const categories: MerchantCategory[] = await this.bankingApiClient.fetchCategories()
        const accounts: Account[] = await this.bankingApiClient.fetchAccounts(userId)

        if (accounts.length === 0) {
            this.throwUserNotFoundError(userId)
        }

        const fetchedTransactions: Transaction[] = await this.fetchTransactionsOfAllAccounts(accounts, syncRange)

        this.assertUniqueTransactionIds(fetchedTransactions)

        this.warnOnMissingEssentialCategory(userId, categories)

        const transactions: Transaction[] = this.dropUnknownCategoryTransactions(
            userId,
            fetchedTransactions,
            categories
        )

        const snapshot: SyncSnapshot = { providerUserId: userId, syncRange, categories, accounts, transactions }

        const counts: TransactionCounts = await this.saveSnapshot(snapshot)

        this.logger.log('Sync completed', {
            userId,
            accounts: accounts.length,
            fetched: fetchedTransactions.length,
            skipped: fetchedTransactions.length - transactions.length,
            new: counts.newTransactionCount,
            duplicates: counts.duplicateTransactionCount,
            from: syncRange.start,
            to: syncRange.end
        })

        return {
            user_id: userId,
            synced_accounts: accounts.length,
            new_transactions: counts.newTransactionCount,
            duplicate_transactions: counts.duplicateTransactionCount,
            synced_from: syncRange.start,
            synced_to: syncRange.end
        }
    }

    private async fetchTransactionsOfAllAccounts(accounts: Account[], syncRange: DateWindow): Promise<Transaction[]> {
        const transactionsPerAccount: Transaction[][] = await mapWithConcurrency(
            accounts,
            SYNC_CONFIG.maxParallelAccounts,
            (account: Account): Promise<Transaction[]> =>
                this.bankingApiClient.fetchTransactions(account.providerId, syncRange)
        )

        return transactionsPerAccount.flat()
    }

    private warnOnMissingEssentialCategory(userId: string, categories: MerchantCategory[]): void {
        const hasEssentialCategory: boolean = categories.some(
            (category: MerchantCategory): boolean => category.group === CategoryGroup.ESSENTIAL
        )

        if (!hasEssentialCategory) {
            this.logger.warn(
                'The category dictionary has no essential category; scores cannot measure essential payments',
                {
                    userId,
                    rule: 'no_essential_category'
                }
            )
        }
    }

    private dropUnknownCategoryTransactions(
        userId: string,
        transactions: Transaction[],
        categories: MerchantCategory[]
    ): Transaction[] {
        const knownCodes: Set<string> = new Set(categories.map((category: MerchantCategory): string => category.code))

        const knownTransactions: Transaction[] = transactions.filter((transaction: Transaction): boolean =>
            knownCodes.has(transaction.merchantCategoryCode)
        )

        const skippedTransactions: Transaction[] = transactions.filter(
            (transaction: Transaction): boolean => !knownCodes.has(transaction.merchantCategoryCode)
        )

        if (skippedTransactions.length > 0) {
            const transactionIds: string[] = skippedTransactions.map(
                (transaction: Transaction): string => transaction.providerId
            )

            const unknownCodes: Set<string> = new Set(
                skippedTransactions.map((transaction: Transaction): string => transaction.merchantCategoryCode)
            )

            this.logger.warn('Skipped transactions whose category code is not in the dictionary; they are not scored', {
                userId,
                rule: 'unknown_category_code',
                transactionIds,
                categoryCodes: Array.from(unknownCodes)
            })
        }

        return knownTransactions
    }

    // Started only after every fetch, so no database transaction stays open while we wait on the Banking API.
    private async saveSnapshot(snapshot: SyncSnapshot): Promise<TransactionCounts> {
        const trx: DatabaseTransaction = await BaseModel.startTransaction()

        try {
            const user: UserModel = await this.userService.upsert(snapshot.providerUserId, trx)

            const categoryIdsByCode: Map<string, string> = await this.saveCategories(snapshot.categories, trx)

            const accountIdsByProviderId: Map<string, string> = await this.saveAccounts(snapshot.accounts, user.id, trx)

            const counts: TransactionCounts = await this.saveTransactions(
                snapshot.transactions,
                accountIdsByProviderId,
                categoryIdsByCode,
                trx
            )

            await this.syncLogService.insert(
                {
                    userId: user.id,
                    fromDate: snapshot.syncRange.start,
                    toDate: snapshot.syncRange.end,
                    accountCount: snapshot.accounts.length,
                    newTransactionCount: counts.newTransactionCount,
                    duplicateTransactionCount: counts.duplicateTransactionCount
                },
                trx
            )

            await trx.commit()

            return counts
        } catch (error) {
            await trx.rollback()

            this.logger.warn('Saving the sync failed; every write was rolled back', {
                userId: snapshot.providerUserId
            })

            throw error
        }
    }

    private async saveCategories(
        categories: MerchantCategory[],
        trx: DatabaseTransaction
    ): Promise<Map<string, string>> {
        const storedCategories: MerchantCategoryModel[] = await this.merchantService.upsertCategories(
            categories.map((category: MerchantCategory): Partial<MerchantCategoryModel> => ({
                code: category.code,
                name: category.name,
                categoryGroup: category.group
            })),
            trx
        )

        return new Map(
            storedCategories.map((category: MerchantCategoryModel): [string, string] => [category.code, category.id])
        )
    }

    private async saveAccounts(
        accounts: Account[],
        userId: string,
        trx: DatabaseTransaction
    ): Promise<Map<string, string>> {
        const storedAccounts: AccountModel[] = await this.accountService.upsertMany(
            accounts.map((account: Account): Partial<AccountModel> => ({
                providerId: account.providerId,
                userId,
                type: account.type,
                currency: account.currency
            })),
            trx
        )

        return new Map(
            storedAccounts.map((account: AccountModel): [string, string] => [account.providerId, account.id])
        )
    }

    private async saveTransactions(
        transactions: Transaction[],
        accountIdsByProviderId: Map<string, string>,
        categoryIdsByCode: Map<string, string>,
        trx: DatabaseTransaction
    ): Promise<TransactionCounts> {
        const storedTransactions: TransactionModel[] = await this.transactionService.findByProviderIds(
            transactions.map((transaction: Transaction): string => transaction.providerId),
            trx
        )

        const storedIds: Set<string> = new Set(
            storedTransactions.map((transaction: TransactionModel): string => transaction.providerId)
        )

        const newTransactions: Transaction[] = transactions.filter(
            (transaction: Transaction): boolean => !storedIds.has(transaction.providerId)
        )

        await this.transactionService.insertMany(
            newTransactions.map((transaction: Transaction): Partial<TransactionModel> => ({
                providerId: transaction.providerId,
                accountId: accountIdsByProviderId.get(transaction.providerAccountId),
                merchantCategoryId: categoryIdsByCode.get(transaction.merchantCategoryCode),
                transactionDate: transaction.date,
                amountCents: transaction.amountCents,
                currency: transaction.currency,
                merchantName: transaction.merchantName,
                description: transaction.description
            })),
            trx
        )

        return {
            newTransactionCount: newTransactions.length,
            duplicateTransactionCount: storedTransactions.length
        }
    }

    // Paging is by offset: an ID seen twice means the list moved while we paged, so a row may be missing.
    private assertUniqueTransactionIds(transactions: Transaction[]): void {
        const seenTransactionIds: Set<string> = new Set<string>()

        for (const transaction of transactions) {
            if (seenTransactionIds.has(transaction.providerId)) {
                throwDataInvalidError('duplicate_id_in_sync', transaction.providerId)
            }

            seenTransactionIds.add(transaction.providerId)
        }
    }

    private throwUserNotFoundError(userId: string): never {
        this.logger.warn('The Banking API has no accounts for this user', { userId })

        throw new NotFoundException({
            code: ErrorCode.USER_NOT_FOUND,
            message: 'The Banking API does not know this user',
            details: { user_id: userId }
        })
    }
}
