import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import { AccountModel } from 'src/account/models/account.model'

@Injectable()
export class AccountRepository {
    constructor(@Inject(AccountModel.name) private readonly accountModel: ModelClass<AccountModel>) {}

    async upsertMany(accounts: Partial<AccountModel>[], trx: Transaction): Promise<AccountModel[]> {
        return this.accountModel
            .query(trx)
            .insert(accounts)
            .onConflict('providerId')
            .merge(['userId', 'type', 'currency', 'updatedAt'])
            .returning('*')
    }
}
