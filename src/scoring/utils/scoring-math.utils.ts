// Not Math.round: Math.round(-2.5) is -2. The epsilon absorbs float noise: 0.58 * 25 is 14.499999999999998.
export function roundHalfUp(value: number): number {
    return Math.sign(value) * Math.floor(Math.abs(value) + 0.5 + 1e-9)
}

export function roundToTwoDecimals(value: number): number {
    return roundHalfUp(value * 100) / 100
}

export function clampToRange(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value))
}

export function formatPoints(points: number): string {
    if (points > 0) {
        return `(+${points})`
    }

    if (points < 0) {
        return `(${points})`
    }

    return '(0)'
}
