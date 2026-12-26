import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { TransactionModel } from 'src/transaction/models/transaction.model'
import { TransactionRepository } from 'src/transaction/repositories/transaction.repository'

@Injectable()
export class TransactionService {
    constructor(private readonly transactionRepository: TransactionRepository) {}

    async findByProviderIds(providerIds: string[], trx: Transaction): Promise<TransactionModel[]> {
        return this.transactionRepository.findByProviderIds(providerIds, trx)
    }

    async insertMany(transactions: Partial<TransactionModel>[], trx: Transaction): Promise<void> {
        await this.transactionRepository.insertMany(transactions, trx)
    }
}
