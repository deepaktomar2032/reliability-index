export type Env = {
    readonly PORT: number
    readonly NODE_ENV: string
    readonly LOG_LEVEL: string
    readonly OTEL_SERVICE_NAME: string
    readonly OTEL_EXPORTER_OTLP_ENDPOINT: string
}
