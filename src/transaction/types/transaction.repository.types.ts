import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'
import type { AccountType } from 'src/shared/enums/account-type.enum'
import type { CategoryGroup } from 'src/shared/enums/category-group.enum'

export type WindowTransactionRecord = {
    transactionDate: CalendarDate
    amountCents: number
    categoryGroup: CategoryGroup
    categoryCode: string
    accountType: AccountType
}
