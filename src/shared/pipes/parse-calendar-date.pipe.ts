import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common'

import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'
import { parseCalendarDate } from 'src/shared/date-time/calendar-date.utils'
import { ErrorCode } from 'src/shared/errors/error-codes'
import { Logger } from 'src/shared/logger/logger.service'

@Injectable()
export class ParseCalendarDatePipe implements PipeTransform<unknown, CalendarDate> {
    private readonly logger: Logger = new Logger(ParseCalendarDatePipe.name)

    transform(value: unknown): CalendarDate {
        const asOf: CalendarDate | null = parseCalendarDate(value)

        if (!asOf) {
            this.logger.warn('Rejected an invalid as_of')

            throw new BadRequestException({
                code: ErrorCode.INVALID_AS_OF,
                message: 'as_of must be one real calendar date in the form YYYY-MM-DD (years 1900-9999)'
            })
        }

        return asOf
    }
}
