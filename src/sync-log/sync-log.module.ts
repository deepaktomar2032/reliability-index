import { Module } from '@nestjs/common'

import { SyncLogRepository } from './repositories/sync-log.repository'
import { SyncLogService } from './services/sync-log.service'

@Module({
    providers: [SyncLogService, SyncLogRepository],
    exports: [SyncLogService]
})
export class SyncLogModule {}
