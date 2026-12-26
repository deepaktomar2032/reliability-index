import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common'

import { ErrorCode } from 'src/shared/errors/error-codes'
import { Logger } from 'src/shared/logger/logger.service'
import { URL_SAFE_ID_PATTERN } from 'src/shared/url-safe-id'

@Injectable()
export class ValidateUserIdPipe implements PipeTransform<unknown, string> {
    private readonly logger: Logger = new Logger(ValidateUserIdPipe.name)

    transform(value: unknown): string {
        if (typeof value !== 'string' || !URL_SAFE_ID_PATTERN.test(value)) {
            this.logger.warn('Rejected an invalid userId')

            throw new BadRequestException({
                code: ErrorCode.INVALID_USER_ID,
                message: 'userId must be 1-64 letters, digits, "_" or "-"'
            })
        }

        return value
    }
}
