import { Module } from '@nestjs/common'

import { TransactionRepository } from './repositories/transaction.repository'
import { TransactionService } from './services/transaction.service'

@Module({
    providers: [TransactionService, TransactionRepository],
    exports: [TransactionService]
})
export class TransactionModule {}
