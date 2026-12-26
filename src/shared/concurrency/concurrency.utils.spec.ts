import { setTimeout as sleep } from 'node:timers/promises'
import { describe, expect, it } from 'vitest'

import { mapWithConcurrency } from './concurrency.utils'

describe('mapWithConcurrency', (): void => {
    it('never runs more than `limit` items at the same time', async (): Promise<void> => {
        let running: number = 0
        let mostRunning: number = 0

        await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (): Promise<void> => {
            running++
            mostRunning = Math.max(mostRunning, running)
            await sleep(10)
            running--
        })

        expect(mostRunning).toBe(3)
    })

    it('rejects with the first failure and starts no new item after it', async (): Promise<void> => {
        const started: number[] = []

        const run: Promise<number[]> = mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (item: number) => {
            started.push(item)

            if (item === 2) {
                throw new Error('item 2 failed')
            }

            await sleep(20)

            return item
        })

        await expect(run).rejects.toThrow('item 2 failed')
        await sleep(40)

        expect(started).toEqual([1, 2])
    })
})
