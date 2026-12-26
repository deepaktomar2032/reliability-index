import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common'
import type { Request, Response } from 'express'

import { Logger } from 'src/shared/logger/logger.service'

import { ErrorCode } from './error-codes'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger: Logger = new Logger(AllExceptionsFilter.name)

    catch(exception: unknown, host: ArgumentsHost): void {
        const request: Request = host.switchToHttp().getRequest<Request>()
        const response: Response = host.switchToHttp().getResponse<Response>()

        if (exception instanceof HttpException) {
            response.status(exception.getStatus()).json(this.toErrorBody(exception))

            return
        }

        this.logger.error('Unexpected error', {
            path: request.path,
            stack: exception instanceof Error ? exception.stack : String(exception)
        })

        response
            .status(HttpStatus.INTERNAL_SERVER_ERROR)
            .json({ code: ErrorCode.INTERNAL, message: 'Internal server error' })
    }

    private toErrorBody(exception: HttpException): object {
        const body: string | object = exception.getResponse()

        if (typeof body === 'object' && 'code' in body) {
            return body
        }

        if (exception.getStatus() === HttpStatus.NOT_FOUND) {
            return { code: ErrorCode.NOT_FOUND, message: 'Route not found' }
        }

        return { code: ErrorCode.BAD_REQUEST, message: exception.message }
    }
}
