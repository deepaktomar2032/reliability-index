import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'
import type { AccountType } from 'src/shared/enums/account-type.enum'
import type { CategoryGroup } from 'src/shared/enums/category-group.enum'

export type MerchantCategory = {
    code: string
    name: string
    group: CategoryGroup
}

export type Account = {
    providerId: string
    type: AccountType
    currency: string
}

export type Transaction = {
    providerId: string
    providerAccountId: string
    date: CalendarDate
    amountCents: number
    currency: string
    merchantCategoryCode: string
    merchantName: string | null
    description: string | null
}

export type TransactionPage = {
    transactions: Transaction[]
    nextCursor: string | null
}
