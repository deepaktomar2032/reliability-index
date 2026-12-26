import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { MerchantCategoryModel } from 'src/merchant/models/merchant-category.model'
import { MerchantCategoryRepository } from 'src/merchant/repositories/merchant-category.repository'

@Injectable()
export class MerchantService {
    constructor(private readonly merchantCategoryRepository: MerchantCategoryRepository) {}

    async upsertCategories(
        categories: Partial<MerchantCategoryModel>[],
        trx: Transaction
    ): Promise<MerchantCategoryModel[]> {
        return this.merchantCategoryRepository.upsertMany(categories, trx)
    }
}
