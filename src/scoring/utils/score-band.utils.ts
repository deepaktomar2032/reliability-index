import { ScoreBand } from 'src/scoring/enums/score-band.enum'
import { SCORING_CONFIG } from 'src/scoring/scoring.config'

export function getScoreBand(reliabilityIndex: number): ScoreBand {
    if (reliabilityIndex >= SCORING_CONFIG.bands.highMin) {
        return ScoreBand.HIGH
    }

    if (reliabilityIndex >= SCORING_CONFIG.bands.mediumMin) {
        return ScoreBand.MEDIUM
    }

    return ScoreBand.LOW
}
