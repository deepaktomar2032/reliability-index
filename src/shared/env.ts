import type { Env } from './env.types'

function optional(key: string, defaultValue: string): string {
    return process.env[key] || defaultValue
}

export const env: Env = {
    get PORT(): number {
        return Number(optional('PORT', '3000'))
    },
    get NODE_ENV(): string {
        return optional('NODE_ENV', 'development')
    },
    get LOG_LEVEL(): string {
        return optional('LOG_LEVEL', 'info')
    },
    get OTEL_SERVICE_NAME(): string {
        return optional('OTEL_SERVICE_NAME', 'reliability-index')
    },
    get OTEL_EXPORTER_OTLP_ENDPOINT(): string {
        return optional('OTEL_EXPORTER_OTLP_ENDPOINT', '')
    }
}
