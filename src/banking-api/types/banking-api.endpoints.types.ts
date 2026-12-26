export type BankingApiPaths = {
    categories: string
    accounts: (userId: string) => string
    transactions: (accountId: string) => string
}
