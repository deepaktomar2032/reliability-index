import { z } from 'zod'

import { AccountType } from 'src/shared/enums/account-type.enum'
import { URL_SAFE_ID_PATTERN } from 'src/shared/url-safe-id'

import { GetUsersUserIdAccountsResponse } from './banking-api.zod'
import type { AccountRow } from './responses.types'

export const AccountRowSchema = GetUsersUserIdAccountsResponse.shape.accounts
    .unwrap()
    .element.required({ id: true, user_id: true, type: true, currency: true })
    .extend({
        id: z.string().regex(URL_SAFE_ID_PATTERN),
        user_id: z.string().min(1),
        type: z.enum(AccountType),
        currency: z.literal('EUR')
    })

export const AccountsResponseSchema = z.object({
    accounts: z.array(AccountRowSchema).superRefine((accounts: AccountRow[], context: z.RefinementCtx): void => {
        const seenAccountIds: Set<string> = new Set<string>()

        accounts.forEach((account: AccountRow, index: number): void => {
            if (seenAccountIds.has(account.id)) {
                context.addIssue({ code: 'custom', message: 'duplicate_account_id', path: [index] })
            }

            seenAccountIds.add(account.id)
        })
    })
})
