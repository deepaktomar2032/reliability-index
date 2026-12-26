import { Logger as NestLogger } from '@nestjs/common'

import type { LogData } from './logger.types'

// Message first, data second: pino takes the reverse order and drops data passed after the message.
export class Logger {
    private readonly nestLogger: NestLogger

    constructor(context: string) {
        this.nestLogger = new NestLogger(context)
    }

    log(message: string, data: LogData = {}): void {
        this.nestLogger.log(data, message)
    }

    warn(message: string, data: LogData = {}): void {
        this.nestLogger.warn(data, message)
    }

    error(message: string, data: LogData = {}): void {
        this.nestLogger.error(data, message)
    }
}
