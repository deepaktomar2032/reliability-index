import { Global, Module, type Provider } from '@nestjs/common'
import type { Knex } from 'knex'

import { AccountModel } from 'src/account/models/account.model'
import { MerchantCategoryModel } from 'src/merchant/models/merchant-category.model'
import { SyncLogModel } from 'src/sync-log/models/sync-log.model'
import { TransactionModel } from 'src/transaction/models/transaction.model'
import { UserModel } from 'src/user/models/user.model'

import { DatabaseConnection } from './database-connection'
import type { BaseModel } from './models/base.model'

export const KNEX_CONNECTION: string = 'KnexConnection'

const MODELS: (typeof BaseModel)[] = [UserModel, AccountModel, MerchantCategoryModel, TransactionModel, SyncLogModel]

const MODEL_PROVIDERS: Provider[] = MODELS.map((model: typeof BaseModel): Provider => ({
    provide: model.name,
    useValue: model
}))

const PROVIDERS: Provider[] = [
    ...MODEL_PROVIDERS,
    {
        provide: KNEX_CONNECTION,
        useFactory: (databaseConnection: DatabaseConnection): Promise<Knex> => databaseConnection.connect(),
        inject: [DatabaseConnection]
    }
]

@Global()
@Module({
    providers: [...PROVIDERS, DatabaseConnection],
    exports: [...PROVIDERS]
})
export class DatabaseModule {}
