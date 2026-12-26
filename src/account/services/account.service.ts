import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { AccountModel } from 'src/account/models/account.model'
import { AccountRepository } from 'src/account/repositories/account.repository'

@Injectable()
export class AccountService {
    constructor(private readonly accountRepository: AccountRepository) {}

    async upsertMany(accounts: Partial<AccountModel>[], trx: Transaction): Promise<AccountModel[]> {
        return this.accountRepository.upsertMany(accounts, trx)
    }
}
