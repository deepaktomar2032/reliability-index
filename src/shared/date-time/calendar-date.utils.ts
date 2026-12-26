import moment from 'moment-timezone'

import type { CalendarDate, DateWindow } from './calendar-date.types'

const DATE_FORMAT: string = 'YYYY-MM-DD'
const MONTH_FORMAT: string = 'YYYY-MM'
const MIN_YEAR: number = 1900
const MAX_YEAR: number = 9999

function toCalendarDate(value: moment.Moment): CalendarDate {
    return value.format(DATE_FORMAT) as CalendarDate
}

function fromCalendarDate(date: CalendarDate): moment.Moment {
    return moment.utc(date, DATE_FORMAT, true)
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

export function getCalendarMonthsWindow(endDate: CalendarDate, monthCount: number): DateWindow {
    const start: moment.Moment = fromCalendarDate(endDate)
        .startOf('month')
        .subtract(monthCount - 1, 'months')

    return { start: toCalendarDate(start), end: endDate }
}

export function getMonthKey(date: CalendarDate): string {
    return date.slice(0, 7)
}

export function listMonthKeys(window: DateWindow): string[] {
    const keys: string[] = []
    const cursor: moment.Moment = fromCalendarDate(window.start).startOf('month')
    const lastMonth: string = getMonthKey(window.end)

    while (cursor.format(MONTH_FORMAT) <= lastMonth) {
        keys.push(cursor.format(MONTH_FORMAT))
        cursor.add(1, 'month')
    }

    return keys
}

export function listDaysInWindow(window: DateWindow): CalendarDate[] {
    const days: CalendarDate[] = []
    const cursor: moment.Moment = fromCalendarDate(window.start)
    const end: moment.Moment = fromCalendarDate(window.end)

    while (!cursor.isAfter(end, 'day')) {
        days.push(toCalendarDate(cursor))
        cursor.add(1, 'day')
    }

    return days
}
