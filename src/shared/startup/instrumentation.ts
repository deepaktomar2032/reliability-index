import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { startNodeSdk } from '@opentelemetry/sdk-node'

import { env } from 'src/shared/env'

export const telemetrySdk: ReturnType<typeof startNodeSdk> | undefined = env.OTEL_EXPORTER_OTLP_ENDPOINT
    ? startNodeSdk({
          resourceAttributes: { 'service.name': env.OTEL_SERVICE_NAME },
          instrumentations: getNodeAutoInstrumentations({ '@opentelemetry/instrumentation-fs': { enabled: false } }),
          logLevel: 'warn'
      })
    : undefined
