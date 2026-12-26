import { BaseModel } from 'src/database/models/base.model'
import type { AccountType } from 'src/shared/enums/account-type.enum'

export class AccountModel extends BaseModel {
    static readonly tableName: string = 'accounts'

    declare providerId: string
    declare userId: string
    declare type: AccountType
    declare currency: string
}
