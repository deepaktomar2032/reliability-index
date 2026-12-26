import { describe, expect, it } from 'vitest'

import { convertEurosToCents } from './currency.utils'

describe('convertEurosToCents', (): void => {
    it.each([
        [-4.85, -485],
        [19.99, 1999]
    ])('converts %s euros to exactly %s cents, without float error', (amount: number, cents: number): void => {
        expect(convertEurosToCents(amount)).toBe(cents)
    })

    it('rejects an amount with more than two decimals', (): void => {
        expect(convertEurosToCents(1.005)).toBeNull()
    })
})
