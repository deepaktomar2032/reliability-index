import { Module } from '@nestjs/common'

import { MerchantModule } from 'src/merchant/merchant.module'
import { ScoringModule } from 'src/scoring/scoring.module'
import { SyncLogModule } from 'src/sync-log/sync-log.module'
import { TransactionModule } from 'src/transaction/transaction.module'

import { ReliabilityController } from './controllers/reliability.controller'
import { ReliabilityService } from './services/reliability.service'

@Module({
    imports: [ScoringModule, MerchantModule, TransactionModule, SyncLogModule],
    controllers: [ReliabilityController],
    providers: [ReliabilityService]
})
export class ReliabilityModule {}
