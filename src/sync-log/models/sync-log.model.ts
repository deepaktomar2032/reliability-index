import { BaseModel } from 'src/database/models/base.model'
import type { CalendarDate } from 'src/shared/date-time/calendar-date.types'

export class SyncLogModel extends BaseModel {
    static readonly tableName: string = 'sync_logs'

    declare userId: string
    declare fromDate: CalendarDate
    declare toDate: CalendarDate
    declare accountCount: number
    declare newTransactionCount: number
    declare duplicateTransactionCount: number
}
