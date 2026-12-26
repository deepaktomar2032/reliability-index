import type { SyncConfig } from './types/sync.config.types'

export const SYNC_CONFIG: Readonly<SyncConfig> = {
    historyStart: '2025-09-01', // the Banking API's first data
    maxParallelAccounts: 3
}
