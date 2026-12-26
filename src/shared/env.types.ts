export type Env = {
    readonly PORT: number
    readonly NODE_ENV: string
    readonly LOG_LEVEL: string
    readonly BANKING_API_BASE_URL: string
    readonly BANKING_API_KEY: string
    readonly OTEL_SERVICE_NAME: string
    readonly OTEL_EXPORTER_OTLP_ENDPOINT: string
}
