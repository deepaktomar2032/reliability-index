import type { Account, MerchantCategory, Transaction } from 'src/banking-api/types/banking-api.types'
import type { DateWindow } from 'src/shared/date-time/calendar-date.types'

export type SyncSnapshot = {
    providerUserId: string
    syncRange: DateWindow
    categories: MerchantCategory[]
    accounts: Account[]
    transactions: Transaction[]
}

export type TransactionCounts = {
    newTransactionCount: number
    duplicateTransactionCount: number
}

export type SyncResponse = {
    user_id: string
    synced_accounts: number
    new_transactions: number
    duplicate_transactions: number
    synced_from: string
    synced_to: string
}
