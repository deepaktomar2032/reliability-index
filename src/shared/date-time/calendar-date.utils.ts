import moment from 'moment-timezone'

import type { CalendarDate } from './calendar-date.types'

const DATE_FORMAT: string = 'YYYY-MM-DD'
const MIN_YEAR: number = 1900
const MAX_YEAR: number = 9999

function toCalendarDate(value: moment.Moment): CalendarDate {
    return value.format(DATE_FORMAT) as CalendarDate
}

export function parseCalendarDate(value: unknown): CalendarDate | null {
    if (typeof value !== 'string') {
        return null
    }

    const parsed: moment.Moment = moment.utc(value, DATE_FORMAT, true)

    if (!parsed.isValid() || parsed.year() < MIN_YEAR || parsed.year() > MAX_YEAR) {
        return null
    }

    return toCalendarDate(parsed)
}

export function toUtcCalendarDate(now: Date): CalendarDate {
    return toCalendarDate(moment.utc(now))
}
