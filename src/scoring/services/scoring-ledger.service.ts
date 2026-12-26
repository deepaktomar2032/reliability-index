import { Injectable } from '@nestjs/common'

import type { ReliabilityScoringData, ScoringTransaction } from 'src/scoring/types/reliability-scoring.service.types'
import type { MonthlyTotals, ScoringLedger } from 'src/scoring/types/scoring-ledger.service.types'
import { getMonthKey, listDaysInWindow, listMonthKeys } from 'src/shared/date-time/calendar-date.utils'
import { AccountType } from 'src/shared/enums/account-type.enum'
import { CategoryGroup } from 'src/shared/enums/category-group.enum'

@Injectable()
export class ScoringLedgerService {
    buildLedger(scoringData: ReliabilityScoringData): ScoringLedger {
        const monthsByKey: Map<string, MonthlyTotals> = new Map(
            listMonthKeys(scoringData.scoringWindow).map((monthKey: string): [string, MonthlyTotals] => [
                monthKey,
                this.createEmptyMonthlyTotals(monthKey)
            ])
        )

        const ledger: ScoringLedger = {
            months: [...monthsByKey.values()],
            days: listDaysInWindow(scoringData.scoringWindow),
            netCentsByDay: new Map(),
            creditCents: 0,
            essentialNetCents: 0,
            outflowCents: 0,
            highRiskCents: 0,
            feeEventCount: 0,
            transactionCount: 0
        }

        for (const transaction of scoringData.transactions) {
            const month: MonthlyTotals | undefined = monthsByKey.get(getMonthKey(transaction.date))

            const isInsideWindow: boolean =
                transaction.date >= scoringData.scoringWindow.start && transaction.date <= scoringData.scoringWindow.end

            if (!month || !isInsideWindow) {
                continue
            }

            this.addTransactionToLedger(ledger, month, transaction)
        }

        return ledger
    }

    isMoneyMovedIntoSavings(transaction: ScoringTransaction): boolean {
        const isDebitOnChecking: boolean =
            transaction.accountType === AccountType.CHECKING && transaction.amountCents < 0

        const isCreditOnSavings: boolean =
            transaction.accountType === AccountType.SAVINGS && transaction.amountCents > 0

        return isDebitOnChecking || isCreditOnSavings
    }

    private addTransactionToLedger(ledger: ScoringLedger, month: MonthlyTotals, transaction: ScoringTransaction): void {
        ledger.transactionCount++
        month.transactionCount++

        const netCentsSoFar: number = ledger.netCentsByDay.get(transaction.date) ?? 0

        ledger.netCentsByDay.set(transaction.date, netCentsSoFar + transaction.amountCents)

        if (transaction.amountCents > 0) {
            ledger.creditCents += transaction.amountCents
            month.creditCents += transaction.amountCents
        }

        if (transaction.amountCents < 0 && transaction.group !== CategoryGroup.SAVINGS) {
            ledger.outflowCents -= transaction.amountCents
        }

        switch (transaction.group) {
            case CategoryGroup.ESSENTIAL:
                ledger.essentialNetCents -= transaction.amountCents
                month.essentialNetCents -= transaction.amountCents
                month.essentialCategoryCodes.add(transaction.categoryCode)
                break
            case CategoryGroup.SAVINGS:
                month.netSavingsCents += this.isMoneyMovedIntoSavings(transaction)
                    ? Math.abs(transaction.amountCents)
                    : -Math.abs(transaction.amountCents)

                break
            case CategoryGroup.HIGH_RISK:
                if (transaction.amountCents < 0) {
                    ledger.highRiskCents -= transaction.amountCents
                }

                break
            case CategoryGroup.FEES:
                ledger.feeEventCount++
                break
        }
    }

    private createEmptyMonthlyTotals(monthKey: string): MonthlyTotals {
        return {
            monthKey,
            creditCents: 0,
            essentialNetCents: 0,
            essentialCategoryCodes: new Set<string>(),
            netSavingsCents: 0,
            transactionCount: 0
        }
    }
}
