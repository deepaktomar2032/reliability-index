import type { z } from 'zod'

import type { AccountRowSchema, AccountsResponseSchema } from './accounts.schema'
import type { CategoriesResponseSchema, CategoryRowSchema } from './categories.schema'
import type { TransactionPageResponseSchema, TransactionRowSchema } from './transactions.schema'

export type AccountRow = z.infer<typeof AccountRowSchema>
export type AccountsResponse = z.infer<typeof AccountsResponseSchema>

export type CategoryRow = z.infer<typeof CategoryRowSchema>
export type CategoriesResponse = z.infer<typeof CategoriesResponseSchema>

export type TransactionRow = z.infer<typeof TransactionRowSchema>
export type TransactionPageResponse = z.infer<typeof TransactionPageResponseSchema>
