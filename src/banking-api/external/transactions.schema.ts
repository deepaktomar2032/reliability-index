import { z } from 'zod'

import { convertEurosToCents } from 'src/shared/currency/currency.utils'
import { parseCalendarDate } from 'src/shared/date-time/calendar-date.utils'

import { GetAccountsAccountIdTransactionsResponse } from './banking-api.zod'
import type { TransactionRow } from './responses.types'

export const TransactionRowSchema = GetAccountsAccountIdTransactionsResponse.shape.transactions
    .unwrap()
    .element.required({
        id: true,
        account_id: true,
        amount: true,
        currency: true,
        date: true,
        merchant_category_code: true,
        type: true
    })
    .extend({
        id: z.string().min(1),
        account_id: z.string().min(1),
        merchant_category_code: z.string().min(1),
        currency: z.literal('EUR')
    })

export const TransactionPageResponseSchema = z.object({
    transactions: z
        .array(TransactionRowSchema)
        .superRefine((transactions: TransactionRow[], context: z.RefinementCtx): void => {
            transactions.forEach((transaction: TransactionRow, index: number): void => {
                if (parseCalendarDate(transaction.date) === null) {
                    context.addIssue({ code: 'custom', message: 'invalid_date', path: [index, 'date'] })
                }

                const amountCents: number | null = convertEurosToCents(transaction.amount)

                if (amountCents === null) {
                    context.addIssue({ code: 'custom', message: 'invalid_amount', path: [index, 'amount'] })
                } else if (amountCents !== 0 && amountCents > 0 !== (transaction.type === 'credit')) {
                    context.addIssue({ code: 'custom', message: 'sign_type_mismatch', path: [index, 'amount'] })
                }
            })
        }),
    next_cursor: z.string().nullable() // the key must be present: a missing cursor must not end paging quietly
})
