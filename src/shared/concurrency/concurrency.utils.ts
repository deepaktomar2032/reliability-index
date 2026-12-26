export async function mapWithConcurrency<TItem, TResult>(
    items: TItem[],
    limit: number,
    mapItem: (item: TItem) => Promise<TResult>
): Promise<TResult[]> {
    const results: TResult[] = []
    const queue: IterableIterator<[number, TItem]> = items.entries()
    let hasFailed: boolean = false

    async function worker(): Promise<void> {
        for (const [index, item] of queue) {
            if (hasFailed) {
                return
            }

            try {
                results[index] = await mapItem(item)
            } catch (error) {
                hasFailed = true

                throw error
            }
        }
    }

    const workerCount: number = Math.max(1, Math.min(limit, items.length))
    const workers: Promise<void>[] = []

    for (let workerNumber: number = 1; workerNumber <= workerCount; workerNumber++) {
        workers.push(worker())
    }

    await Promise.all(workers)

    return results
}
