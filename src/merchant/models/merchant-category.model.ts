import { BaseModel } from 'src/database/models/base.model'
import type { CategoryGroup } from 'src/shared/enums/category-group.enum'

export class MerchantCategoryModel extends BaseModel {
    static readonly tableName: string = 'merchant_categories'

    declare code: string
    declare name: string
    declare categoryGroup: CategoryGroup
}
