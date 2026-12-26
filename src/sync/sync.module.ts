import { Module } from '@nestjs/common'

import { AccountModule } from 'src/account/account.module'
import { BankingApiModule } from 'src/banking-api/banking-api.module'
import { MerchantModule } from 'src/merchant/merchant.module'
import { SharedModule } from 'src/shared/shared.module'
import { SyncLogModule } from 'src/sync-log/sync-log.module'
import { TransactionModule } from 'src/transaction/transaction.module'
import { UserModule } from 'src/user/user.module'

import { SyncController } from './controllers/sync.controller'
import { SyncService } from './services/sync.service'

@Module({
    imports: [
        SharedModule,
        BankingApiModule,
        UserModule,
        MerchantModule,
        AccountModule,
        TransactionModule,
        SyncLogModule
    ],
    controllers: [SyncController],
    providers: [SyncService]
})
export class SyncModule {}
