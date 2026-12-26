import type { BankingApiPaths } from './types/banking-api.endpoints.types'

export const BANKING_API_PATHS: Readonly<BankingApiPaths> = {
    categories: '/dictionaries/merchant-categories',
    accounts: (userId: string): string => `/users/${userId}/accounts`,
    transactions: (accountId: string): string => `/accounts/${accountId}/transactions`
}
