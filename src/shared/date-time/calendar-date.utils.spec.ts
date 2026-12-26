import { describe, expect, it } from 'vitest'

import { parseCalendarDate, toUtcCalendarDate } from './calendar-date.utils'

it.runIf(process.env.EXPECTED_TZ_OFFSET !== undefined)('runs in the timezone the test script asked for', (): void => {
    expect(new Date('2026-01-15T00:00:00Z').getTimezoneOffset()).toBe(Number(process.env.EXPECTED_TZ_OFFSET))
})

describe('parseCalendarDate', (): void => {
    it.each(['2026-02-20', '2028-02-29'])('accepts %s', (value: string): void => {
        expect(parseCalendarDate(value)).toBe(value)
    })

    it.each(['2026-02-29', '2026-04-31', '2026-2-1', '2026-02-20T00:00Z', '0001-03-15'])(
        'rejects %s',
        (value: string): void => {
            expect(parseCalendarDate(value)).toBeNull()
        }
    )

    it('rejects anything that is not a single string', (): void => {
        expect(parseCalendarDate(undefined)).toBeNull()
        expect(parseCalendarDate(['2026-02-20', '2026-02-21'])).toBeNull()
    })
})

describe('toUtcCalendarDate', (): void => {
    it('uses the UTC date of the instant, not the machine date', (): void => {
        expect(toUtcCalendarDate(new Date('2026-12-19T23:30:00Z'))).toBe('2026-12-19')
    })
})
