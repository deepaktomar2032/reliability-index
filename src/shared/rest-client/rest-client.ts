import { HttpStatus } from '@nestjs/common'
import axios, { type AxiosInstance, type AxiosResponse } from 'axios'
import { setTimeout as sleep } from 'node:timers/promises'

import { UpstreamUnavailableException } from 'src/shared/errors/upstream-unavailable.exception'
import { Logger } from 'src/shared/logger/logger.service'

import type { QueryParams } from './rest-client.types'

const REQUEST_TIMEOUT_MS: number = 10_000
const MAX_ATTEMPTS: number = 3
const RETRY_DELAY_MS: number = 200

export class RestClient {
    private readonly httpClient: AxiosInstance
    private readonly logger: Logger = new Logger(this.constructor.name)

    constructor(baseUrl: string, headers: Record<string, string> = {}) {
        this.httpClient = axios.create({
            baseURL: baseUrl,
            timeout: REQUEST_TIMEOUT_MS,
            headers: { Accept: 'application/json', ...headers }
        })
    }

    protected async get(path: string, query: QueryParams = {}): Promise<unknown> {
        let attempt: number = 1

        while (true) {
            try {
                const response: AxiosResponse<unknown> = await this.httpClient.get(path, { params: query })

                return response.data
            } catch (error) {
                const status: number | undefined = axios.isAxiosError(error) ? error.response?.status : undefined

                if (attempt < MAX_ATTEMPTS && this.isRetryable(status)) {
                    attempt++
                    await sleep(RETRY_DELAY_MS)
                    continue
                }

                this.logFailedRequest(path, status)

                throw new UpstreamUnavailableException(path, status ?? null)
            }
        }
    }

    private logFailedRequest(path: string, status: number | undefined): void {
        const logDetails: Record<string, unknown> = { method: 'GET', status: status ?? null, path }

        if (status !== undefined && status < HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.warn('Request failed', logDetails)
        } else {
            this.logger.error('Request failed', logDetails)
        }
    }

    private isRetryable(status: number | undefined): boolean {
        if (status === undefined) {
            return true
        }

        return status >= HttpStatus.INTERNAL_SERVER_ERROR || status === HttpStatus.TOO_MANY_REQUESTS
    }
}
