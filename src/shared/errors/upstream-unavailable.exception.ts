import { BadGatewayException } from '@nestjs/common'

import { ErrorCode } from './error-codes'

export class UpstreamUnavailableException extends BadGatewayException {
    constructor(
        path: string,
        readonly upstreamStatus: number | null
    ) {
        super({
            code: ErrorCode.UPSTREAM_UNAVAILABLE,
            message: 'The upstream API request failed',
            details: { path, status: upstreamStatus }
        })
    }
}
