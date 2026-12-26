import type { Env } from './env.types'

function required(key: string): string {
    const value: string | undefined = process.env[key]

    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`)
    }

    return value
}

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
    get BANKING_API_BASE_URL(): string {
        return required('BANKING_API_BASE_URL')
    },
    get BANKING_API_KEY(): string {
        return required('BANKING_API_KEY')
    },
    get OTEL_SERVICE_NAME(): string {
        return optional('OTEL_SERVICE_NAME', 'reliability-index')
    },
    get OTEL_EXPORTER_OTLP_ENDPOINT(): string {
        return optional('OTEL_EXPORTER_OTLP_ENDPOINT', '')
    }
}
