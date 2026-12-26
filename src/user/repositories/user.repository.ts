import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import { UserModel } from 'src/user/models/user.model'

@Injectable()
export class UserRepository {
    constructor(@Inject(UserModel.name) private readonly userModel: ModelClass<UserModel>) {}

    async upsert(providerId: string, trx: Transaction): Promise<UserModel> {
        return this.userModel.query(trx).insert({ providerId }).onConflict('providerId').merge(['updatedAt'])
    }
}
