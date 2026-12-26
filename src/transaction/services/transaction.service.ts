import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { DateWindow } from 'src/shared/date-time/calendar-date.types'
import type { TransactionModel } from 'src/transaction/models/transaction.model'
import { TransactionRepository } from 'src/transaction/repositories/transaction.repository'
import type { WindowTransactionRecord } from 'src/transaction/types/transaction.repository.types'

@Injectable()
export class TransactionService {
    constructor(private readonly transactionRepository: TransactionRepository) {}

    async findByProviderIds(providerIds: string[], trx: Transaction): Promise<TransactionModel[]> {
        return this.transactionRepository.findByProviderIds(providerIds, trx)
    }

    async insertMany(transactions: Partial<TransactionModel>[], trx: Transaction): Promise<void> {
        await this.transactionRepository.insertMany(transactions, trx)
    }

    async findInWindow(providerUserId: string, window: DateWindow): Promise<WindowTransactionRecord[]> {
        return this.transactionRepository.findInWindow(providerUserId, window)
    }
}
