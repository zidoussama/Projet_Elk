export interface SearchLogRecord {
  id?: string
  index?: string
  level?: string
  service?: string
  message?: string
  timestamp?: string
  '@timestamp'?: string
}

export interface SearchLogsResponse {
  page: number
  size: number
  total: number
  results: SearchLogRecord[]
  services?: string[]
}

export interface LogSearchQuery {
  text?: string
  level?: string
  service?: string
  from?: string
  to?: string
  page?: number
  sort?: 'asc' | 'desc'
}
