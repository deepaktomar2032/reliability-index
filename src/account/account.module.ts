import { Module } from '@nestjs/common'

import { AccountRepository } from './repositories/account.repository'
import { AccountService } from './services/account.service'

@Module({
    providers: [AccountService, AccountRepository],
    exports: [AccountService]
})
export class AccountModule {}
