import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common'

import type { MerchantCategoryModel } from 'src/merchant/models/merchant-category.model'
import { MerchantService } from 'src/merchant/services/merchant.service'
import type { ReliabilityResponse } from 'src/reliability/types/reliability.types'
import { ReliabilityScoringService } from 'src/scoring/services/reliability-scoring.service'
import type { ReliabilityScore, ScoringTransaction } from 'src/scoring/types/reliability-scoring.service.types'
import type { CalendarDate, DateWindow } from 'src/shared/date-time/calendar-date.types'
import { CategoryGroup } from 'src/shared/enums/category-group.enum'
import { ErrorCode } from 'src/shared/errors/error-codes'
import { Logger } from 'src/shared/logger/logger.service'
import type { SyncLogModel } from 'src/sync-log/models/sync-log.model'
import { SyncLogService } from 'src/sync-log/services/sync-log.service'
import { TransactionService } from 'src/transaction/services/transaction.service'
import type { WindowTransactionRecord } from 'src/transaction/types/transaction.repository.types'

@Injectable()
export class ReliabilityService {
    private readonly logger: Logger = new Logger(ReliabilityService.name)

    constructor(
        private readonly syncLogService: SyncLogService,
        private readonly transactionService: TransactionService,
        private readonly merchantService: MerchantService,
        private readonly reliabilityScoringService: ReliabilityScoringService
    ) {}

    async calculateReliabilityIndex(userId: string, asOf: CalendarDate): Promise<ReliabilityResponse> {
        const scoringWindow: DateWindow = this.reliabilityScoringService.getScoringWindow(asOf)

        const latestSync: SyncLogModel = await this.findLatestSyncOrFail(userId)

        await this.ensureWindowIsCovered(userId, scoringWindow, latestSync)

        const windowTransactions: WindowTransactionRecord[] = await this.transactionService.findInWindow(
            userId,
            scoringWindow
        )

        if (windowTransactions.length === 0) {
            this.logger.warn('The scoring window contains no transactions', { userId, window: scoringWindow })

            throw new UnprocessableEntityException({
                code: ErrorCode.INSUFFICIENT_DATA,
                message: 'The scoring window contains no transactions',
                details: { window: scoringWindow, transactions_in_window: 0 }
            })
        }

        const transactions: ScoringTransaction[] = windowTransactions.map(
            (windowTransaction: WindowTransactionRecord): ScoringTransaction => ({
                date: windowTransaction.transactionDate,
                amountCents: windowTransaction.amountCents,
                group: windowTransaction.categoryGroup,
                categoryCode: windowTransaction.categoryCode,
                accountType: windowTransaction.accountType
            })
        )

        const essentialCategories: MerchantCategoryModel[] = await this.merchantService.findCategoriesByGroup(
            CategoryGroup.ESSENTIAL
        )

        const essentialCategoryCodes: string[] = essentialCategories.map(
            (category: MerchantCategoryModel): string => category.code
        )

        const reliabilityScore: ReliabilityScore = this.reliabilityScoringService.calculateReliabilityScore({
            scoringWindow,
            transactions,
            essentialCategoryCodes
        })

        return {
            user_id: userId,
            from: asOf,
            currency: 'EUR',
            reliability_index: reliabilityScore.reliabilityIndex,
            score_band: reliabilityScore.band,
            metrics: reliabilityScore.metrics,
            drivers: reliabilityScore.drivers,
            window: scoringWindow,
            model_version: reliabilityScore.modelVersion,
            points: reliabilityScore.points,
            data_quality: reliabilityScore.dataQuality,
            data_as_of: latestSync.createdAt.toISOString()
        }
    }

    private async findLatestSyncOrFail(userId: string): Promise<SyncLogModel> {
        const latestSync: SyncLogModel | undefined = await this.syncLogService.findLatestByProviderUserId(userId)

        if (!latestSync) {
            this.logger.warn('The user has no completed sync', { userId })

            throw new NotFoundException({
                code: ErrorCode.USER_NOT_SYNCED,
                message: 'The user has no completed sync; call POST /api/users/{userId}/sync first',
                details: { user_id: userId }
            })
        }

        return latestSync
    }

    private async ensureWindowIsCovered(
        userId: string,
        scoringWindow: DateWindow,
        latestSync: SyncLogModel
    ): Promise<void> {
        const isWindowCovered: boolean = await this.syncLogService.isWindowCovered(userId, scoringWindow)

        if (!isWindowCovered) {
            this.logger.warn('No completed sync covers the scoring window', {
                userId,
                window: scoringWindow,
                latestSync: { from: latestSync.fromDate, to: latestSync.toDate }
            })

            throw new ConflictException({
                code: ErrorCode.SYNC_COVERAGE_INCOMPLETE,
                message: `No completed sync covers ${scoringWindow.start} to ${scoringWindow.end}`,
                details: { window: scoringWindow, latest_sync: { from: latestSync.fromDate, to: latestSync.toDate } }
            })
        }
    }
}
