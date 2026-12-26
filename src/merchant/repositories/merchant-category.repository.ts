import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import { MerchantCategoryModel } from 'src/merchant/models/merchant-category.model'
import type { CategoryGroup } from 'src/shared/enums/category-group.enum'

@Injectable()
export class MerchantCategoryRepository {
    constructor(
        @Inject(MerchantCategoryModel.name) private readonly merchantCategoryModel: ModelClass<MerchantCategoryModel>
    ) {}

    async upsertMany(categories: Partial<MerchantCategoryModel>[], trx: Transaction): Promise<MerchantCategoryModel[]> {
        return this.merchantCategoryModel
            .query(trx)
            .insert(categories)
            .onConflict('code')
            .merge(['name', 'categoryGroup', 'updatedAt'])
            .returning('*')
    }

    async findByGroup(group: CategoryGroup): Promise<MerchantCategoryModel[]> {
        return this.merchantCategoryModel.query().where('categoryGroup', group).orderBy('code')
    }
}
