import { Module } from '@nestjs/common'

import { BankingApiClient } from './banking-api.client'

@Module({
    providers: [BankingApiClient],
    exports: [BankingApiClient]
})
export class BankingApiModule {}
