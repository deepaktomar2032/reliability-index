import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common'

import { ValidateUserIdPipe } from 'src/shared/pipes/validate-user-id.pipe'
import { SyncService } from 'src/sync/services/sync.service'
import type { SyncResponse } from 'src/sync/types/sync.types'

@Controller('users')
export class SyncController {
    constructor(private readonly syncService: SyncService) {}

    @Post(':userId/sync')
    @HttpCode(HttpStatus.OK)
    syncUser(@Param('userId', ValidateUserIdPipe) userId: string): Promise<SyncResponse> {
        return this.syncService.syncUser(userId)
    }
}
