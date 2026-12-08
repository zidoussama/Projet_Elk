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

export interface SearchHistoryQuery {
  text: string
  level: string
  service: string
  from?: string
  to?: string
}

export interface SearchHistoryItem {
  _id: string
  query: SearchHistoryQuery
  totalResults: number
  lastSearchedAt: string
  createdAt: string
  updatedAt: string
}

export interface SearchHistoryResponse {
  items: SearchHistoryItem[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface SearchHistoryRerunHandoff {
  query: SearchHistoryQuery
  results: SearchLogsResponse
}

export const SEARCH_HISTORY_RERUN_KEY = 'logsight.search-history.rerun'
