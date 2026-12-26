const TWO_DECIMALS: RegExp = /^-?\d+(\.\d{1,2})?$/

// -4.85 * 100 is -484.99999999999994, so the decimals are checked on the text before rounding.
export function convertEurosToCents(amount: number): number | null {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || !TWO_DECIMALS.test(String(amount))) {
        return null
    }

    const cents: number = Math.round(amount * 100)

    return Number.isSafeInteger(cents) ? cents : null
}
