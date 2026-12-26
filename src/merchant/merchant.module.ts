import { Module } from '@nestjs/common'

import { MerchantCategoryRepository } from './repositories/merchant-category.repository'
import { MerchantService } from './services/merchant.service'

@Module({
    providers: [MerchantService, MerchantCategoryRepository],
    exports: [MerchantService]
})
export class MerchantModule {}
