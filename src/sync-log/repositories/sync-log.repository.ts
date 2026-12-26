import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import { SyncLogModel } from 'src/sync-log/models/sync-log.model'

@Injectable()
export class SyncLogRepository {
    constructor(@Inject(SyncLogModel.name) private readonly syncLogModel: ModelClass<SyncLogModel>) {}

    async insert(syncLog: Partial<SyncLogModel>, trx: Transaction): Promise<SyncLogModel> {
        return this.syncLogModel.query(trx).insert(syncLog)
    }
}
