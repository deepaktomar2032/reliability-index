export type UpstreamRow = Record<string, unknown>

export type MockAccount = {
    id: string
    type: string
}

export type UpstreamCategory = {
    code: string
    name: string
    group: string
}

export type RecordedPage = {
    query: Record<string, string>
    body: Record<string, unknown>
}

export type RecordedPages = Record<string, RecordedPage[]>
