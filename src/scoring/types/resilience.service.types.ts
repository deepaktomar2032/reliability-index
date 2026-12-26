import type { SignalScore } from './scoring-signal.types'

export type ResilienceSignalScore = Omit<SignalScore<never>, 'metric'>

export type NegativeBalanceScore = ResilienceSignalScore & {
    negativeDays: number
}

export type ResilienceScore = {
    points: number
    negativeBalanceDays: number
    lateFeeEvents: number
    drivers: string[]
}
