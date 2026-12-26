import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import { TransactionModel } from 'src/transaction/models/transaction.model'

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
}
