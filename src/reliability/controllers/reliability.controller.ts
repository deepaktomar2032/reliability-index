import { Controller, Get, Param, Query } from '@nestjs/common'

import { ReliabilityService } from 'src/reliability/services/reliability.service'
import type { ReliabilityResponse } from 'src/reliability/types/reliability.types'
import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'
import { ParseCalendarDatePipe } from 'src/shared/pipes/parse-calendar-date.pipe'
import { ValidateUserIdPipe } from 'src/shared/pipes/validate-user-id.pipe'

@Controller('users')
export class ReliabilityController {
    constructor(private readonly reliabilityService: ReliabilityService) {}

    @Get(':userId/reliability')
    getReliabilityIndex(
        @Param('userId', ValidateUserIdPipe) userId: string,
        @Query('as_of', ParseCalendarDatePipe) asOf: CalendarDate
    ): Promise<ReliabilityResponse> {
        return this.reliabilityService.calculateReliabilityIndex(userId, asOf)
    }
}
