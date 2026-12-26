import type { ScoreBand } from 'src/scoring/enums/score-band.enum'
import type { DataQuality, ScoreMetrics, ScorePoints } from 'src/scoring/types/reliability-scoring.service.types'
import type { DateWindow } from 'src/shared/date-time/calendar-date.types'

export type ReliabilityResponse = {
    user_id: string
    from: string
    currency: 'EUR'
    reliability_index: number
    score_band: ScoreBand
    metrics: ScoreMetrics
    drivers: string[]
    window: DateWindow
    model_version: string
    points: ScorePoints
    data_quality: DataQuality
    data_as_of: string
}
