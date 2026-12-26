import { BaseModel } from 'src/database/models/base.model'

export class UserModel extends BaseModel {
    static readonly tableName: string = 'users'

    declare providerId: string
}
