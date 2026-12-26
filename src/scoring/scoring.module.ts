import { Module } from '@nestjs/common'

import { EssentialConsistencyService } from './services/essential-consistency.service'
import { IncomeCoverageService } from './services/income-coverage.service'
import { IncomeRegularityService } from './services/income-regularity.service'
import { ReliabilityScoringService } from './services/reliability-scoring.service'
import { ResilienceService } from './services/resilience.service'
import { ScoringLedgerService } from './services/scoring-ledger.service'

@Module({
    providers: [
        ScoringLedgerService,
        IncomeRegularityService,
        IncomeCoverageService,
        EssentialConsistencyService,
        ResilienceService,
        ReliabilityScoringService
    ],
    exports: [ReliabilityScoringService]
})
export class ScoringModule {}
