import { Injectable } from '@nestjs/common'
import type { Transaction } from 'objection'

import type { DateWindow } from 'src/shared/date-time/calendar-date.types'
import type { SyncLogModel } from 'src/sync-log/models/sync-log.model'
import { SyncLogRepository } from 'src/sync-log/repositories/sync-log.repository'

@Injectable()
export class SyncLogService {
    constructor(private readonly syncLogRepository: SyncLogRepository) {}

    async insert(syncLog: Partial<SyncLogModel>, trx: Transaction): Promise<SyncLogModel> {
        return this.syncLogRepository.insert(syncLog, trx)
    }

    async findLatestByProviderUserId(providerUserId: string): Promise<SyncLogModel | undefined> {
        return this.syncLogRepository.findLatestByProviderUserId(providerUserId)
    }

    async isWindowCovered(providerUserId: string, window: DateWindow): Promise<boolean> {
        return this.syncLogRepository.isWindowCovered(providerUserId, window)
    }
}
