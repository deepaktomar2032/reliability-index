import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { UserModel } from 'src/user/models/user.model'
import { UserRepository } from 'src/user/repositories/user.repository'

@Injectable()
export class UserService {
    constructor(private readonly userRepository: UserRepository) {}

    async upsert(providerId: string, trx: Transaction): Promise<UserModel> {
        return this.userRepository.upsert(providerId, trx)
    }
}
