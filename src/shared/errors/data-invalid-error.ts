import { BadGatewayException } from '@nestjs/common'
import type { ZodError } from 'zod'

import { Logger } from 'src/shared/logger/logger.service'

import { ErrorCode } from './error-codes'

const logger: Logger = new Logger('UpstreamDataValidation')

export function throwDataInvalidError(rule: string, entityId?: string, path?: string): never {
    const details: Record<string, string | undefined> = { rule, entity_id: entityId, path }

    logger.error('Upstream data failed validation', details)

    throw new BadGatewayException({
        code: ErrorCode.UPSTREAM_DATA_INVALID,
        message: 'The upstream API returned data that failed validation',
        details
    })
}

export function throwDataInvalidErrorFromZod(error: ZodError): never {
    const issue: ZodError['issues'][number] = error.issues[0]
    const rule: string = issue.code === 'custom' ? issue.message : issue.code

    throwDataInvalidError(rule, undefined, issue.path.join('.'))
}
