import api from './axios'
import type {
  DashboardLogRecord,
  DashboardEvolutionInterval,
  DashboardStatsResponse,
} from '../pages/dashboard/types'
import type {
  LogSearchQuery,
  SearchHistoryItem,
  SearchHistoryQuery,
  SearchHistoryResponse,
  SearchLogsResponse,
} from '../pages/SearchLogs/types'
import type {
  StoredFilePreview,
  UploadedFileListResponse,
  UploadedFileListQuery,
} from '../pages/files/types'
import type {
  UploadPreviewResponse,
  UploadResponse,
} from '../pages/fileupload/types'

export async function previewLogFile(file: File): Promise<UploadPreviewResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const { data } = await api.post<UploadPreviewResponse>('/logs/preview', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function uploadLogFile(file: File): Promise<UploadResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const { data } = await api.post<UploadResponse>('/logs/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}

export async function getUploadedFiles(
  params: UploadedFileListQuery = {},
): Promise<UploadedFileListResponse> {
  const { data } = await api.get<UploadedFileListResponse>('/logs', { params })
  return data
}

export async function getStoredFilePreview(id: string): Promise<StoredFilePreview> {
  const { data } = await api.get<StoredFilePreview>(`/logs/${id}/preview`)
  return data
}

export async function deleteUploadedFile(id: string): Promise<void> {
  await api.delete(`/logs/${id}`)
}

export async function downloadUploadedFile(id: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`/logs/${id}/download`, {
    responseType: 'blob',
  })
  return data
}

export async function getDashboardStats(
  interval: DashboardEvolutionInterval = 'hour',
): Promise<DashboardStatsResponse> {
  const { data } = await api.get<DashboardStatsResponse>('/dashboard/stats', {
    params: { interval },
  })
  return data
}

function formatLogTimestamp(timestamp?: string): string {
  if (!timestamp) return '—'

  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp

  const hours = String(date.getUTCHours()).padStart(2, '0')
  const minutes = String(date.getUTCMinutes()).padStart(2, '0')
  const seconds = String(date.getUTCSeconds()).padStart(2, '0')
  const milliseconds = String(date.getUTCMilliseconds()).padStart(3, '0')

  return `${hours}:${minutes}:${seconds}.${milliseconds}`
}

export async function getLatestDashboardLogs(): Promise<DashboardLogRecord[]> {
  const { data } = await api.get<SearchLogsResponse>('/logs/search', {
    params: { page: 1, sort: 'desc' },
  })

  return data.results.slice(0, 6).map((log) => ({
    timestamp: formatLogTimestamp(log['@timestamp'] ?? log.timestamp),
    level: log.level || 'UNKNOWN',
    service: log.service || '—',
    message: log.message || '—',
  }))
}

export async function searchLogs(
  params: LogSearchQuery = {},
): Promise<SearchLogsResponse> {
  const { data } = await api.get<SearchLogsResponse>('/logs/search', { params })
  return data
}

export async function recordSearchHistory(
  query: SearchHistoryQuery,
  totalResults: number,
): Promise<SearchHistoryItem> {
  const { data } = await api.post<{ item: SearchHistoryItem }>('/logs/search-history', {
    query,
    totalResults,
  })
  return data.item
}

export async function getSearchHistory(page = 1): Promise<SearchHistoryResponse> {
  const { data } = await api.get<SearchHistoryResponse>('/logs/search-history', {
    params: { page },
  })
  return data
}

export async function clearSearchHistory(): Promise<void> {
  await api.delete('/logs/search-history')
}

export async function rerunSearchHistory(id: string): Promise<SearchLogsResponse> {
  const { data } = await api.post<SearchLogsResponse>(`/logs/search-history/${id}/run`)
  return data
}
