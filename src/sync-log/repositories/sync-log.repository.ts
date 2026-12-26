import { Inject, Injectable } from '@nestjs/common'
import type { ModelClass, Transaction } from 'objection'

import type { DateWindow } from 'src/shared/date-time/calendar-date.types'
import { SyncLogModel } from 'src/sync-log/models/sync-log.model'

@Injectable()
export class SyncLogRepository {
    constructor(@Inject(SyncLogModel.name) private readonly syncLogModel: ModelClass<SyncLogModel>) {}

    async insert(syncLog: Partial<SyncLogModel>, trx: Transaction): Promise<SyncLogModel> {
        return this.syncLogModel.query(trx).insert(syncLog)
    }

    async findLatestByProviderUserId(providerUserId: string): Promise<SyncLogModel | undefined> {
        return this.syncLogModel
            .query()
            .join('users', 'users.id', 'sync_logs.userId')
            .where('users.providerId', providerUserId)
            .select('sync_logs.*')
            .orderBy('sync_logs.createdAt', 'desc')
            .limit(1)
            .first()
    }

    async isWindowCovered(providerUserId: string, window: DateWindow): Promise<boolean> {
        const coveringSyncLog: SyncLogModel | undefined = await this.syncLogModel
            .query()
            .join('users', 'users.id', 'sync_logs.userId')
            .where('users.providerId', providerUserId)
            .where('sync_logs.fromDate', '<=', window.start)
            .where('sync_logs.toDate', '>=', window.end)
            .select('sync_logs.id')
            .limit(1)
            .first()

        return coveringSyncLog !== undefined
    }
}
