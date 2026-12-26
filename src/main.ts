// Order matters: UTC first, then .env, then OpenTelemetry before Nest loads.
import './shared/startup/timezone.setup'
import './shared/startup/environment.setup'
import './shared/startup/instrumentation'

import type { INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Logger } from 'nestjs-pino'

import { AppModule } from './app.module'
import { env } from './shared/env'
import { telemetrySdk } from './shared/startup/instrumentation'

async function stopTelemetry(): Promise<void> {
    await telemetrySdk?.shutdown()
}

async function bootstrap(): Promise<void> {
    const app: INestApplication = await NestFactory.create(AppModule, { bufferLogs: true })

    app.useLogger(app.get(Logger))

    app.setGlobalPrefix('api')

    app.enableShutdownHooks()

    await app.listen(env.PORT)

    process.once('SIGTERM', stopTelemetry)
    process.once('SIGINT', stopTelemetry)
}

void bootstrap()
