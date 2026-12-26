import { Module } from '@nestjs/common'
import { LoggerModule } from 'nestjs-pino'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { DatabaseModule } from './database/database.module'
import { env } from './shared/env'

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
        DatabaseModule
    ]
})
export class AppModule {}
