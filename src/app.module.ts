import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { LoggerModule } from 'nestjs-pino'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { DatabaseModule } from './database/database.module'
import { ReliabilityModule } from './reliability/reliability.module'
import { env } from './shared/env'
import { AllExceptionsFilter } from './shared/errors/all-exceptions.filter'
import { SyncModule } from './sync/sync.module'

@Module({
    imports: [
        LoggerModule.forRoot({
            pinoHttp: {
                level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
                redact: ['req.headers.authorization', 'req.headers.cookie'],
                genReqId: (request: IncomingMessage, response: ServerResponse): string => {
                    const requestId: string = (request.headers['x-request-id'] as string | undefined) ?? randomUUID()

                    response.setHeader('x-request-id', requestId)

                    return requestId
                }
            }
        }),
        DatabaseModule,
        SyncModule,
        ReliabilityModule
    ],
    providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }]
})
export class AppModule {}
