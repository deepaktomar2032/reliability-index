import { BaseModel } from 'src/database/models/base.model'
import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'

export class TransactionModel extends BaseModel {
    static readonly tableName: string = 'transactions'

    declare providerId: string
    declare accountId: string
    declare merchantCategoryId: string
    declare transactionDate: CalendarDate
    declare amountCents: number
    declare currency: string
    declare merchantName: string | null
    declare description: string | null
}
