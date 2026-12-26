import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import type { DateWindow } from 'src/shared/date-time/calendar-date.types'
import { TransactionModel } from 'src/transaction/models/transaction.model'
import type { WindowTransactionRecord } from 'src/transaction/types/transaction.repository.types'

@Injectable()
export class TransactionRepository {
    constructor(@Inject(TransactionModel.name) private readonly transactionModel: ModelClass<TransactionModel>) {}

    async findByProviderIds(providerIds: string[], trx: Transaction): Promise<TransactionModel[]> {
        return this.transactionModel.query(trx).whereIn('providerId', providerIds).select('providerId')
    }

    async insertMany(transactions: Partial<TransactionModel>[], trx: Transaction): Promise<void> {
        if (transactions.length === 0) {
            return
        }

        await this.transactionModel.query(trx).insert(transactions).onConflict('providerId').ignore()
    }

    async findInWindow(providerUserId: string, window: DateWindow): Promise<WindowTransactionRecord[]> {
        return this.transactionModel
            .query()
            .join('accounts', 'accounts.id', 'transactions.accountId')
            .join('users', 'users.id', 'accounts.userId')
            .join('merchant_categories', 'merchant_categories.id', 'transactions.merchantCategoryId')
            .where('users.providerId', providerUserId)
            .whereBetween('transactions.transactionDate', [window.start, window.end])
            .select(
                'transactions.transactionDate',
                'transactions.amountCents',
                'merchant_categories.categoryGroup',
                'merchant_categories.code as categoryCode',
                'accounts.type as accountType'
            )
            .orderBy([{ column: 'transactions.transactionDate' }, { column: 'transactions.providerId' }])
            .castTo<WindowTransactionRecord[]>()
    }
}
