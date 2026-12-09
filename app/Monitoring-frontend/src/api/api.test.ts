// Runtime validation coverage for Search History API requests.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axios'
import {
  clearSearchHistory,
  getStoredFilePreview,
  getSearchHistory,
  recordSearchHistory,
  rerunSearchHistory,
} from './api'
import type { SearchHistoryItem, SearchHistoryQuery } from '../pages/SearchLogs/types'

vi.mock('./axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

const query: SearchHistoryQuery = {
  text: 'gateway timeout',
  level: 'ERROR',
  service: 'payments',
  from: '2025-01-01T00:00:00.000Z',
  to: '2025-01-02T00:00:00.000Z',
}

const item: SearchHistoryItem = {
  _id: 'history-id',
  query,
  totalResults: 4,
  lastSearchedAt: '2025-01-02T00:00:00.000Z',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-02T00:00:00.000Z',
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Search History API', () => {
  it('records a completed search with its criteria and result count', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { item } } as never)

    await expect(recordSearchHistory(query, 4)).resolves.toEqual(item)
    expect(api.post).toHaveBeenCalledWith('/logs/search-history', {
      query,
      totalResults: 4,
    })
  })

  it('loads a page of signed-in user history', async () => {
    const response = { items: [item], page: 2, limit: 5, total: 12, totalPages: 3 }
    vi.mocked(api.get).mockResolvedValueOnce({ data: response } as never)

    await expect(getSearchHistory(2)).resolves.toEqual(response)
    expect(api.get).toHaveBeenCalledWith('/logs/search-history', {
      params: { page: 2 },
    })
  })

  it('loads the indexed preview for a selected uploaded file', async () => {
    const preview = {
      file: {
        id: 'file-id',
        filename: 'checkout.csv',
        type: 'csv',
        size: 2048,
        status: 'indexed',
        uploadDate: '2025-01-02T00:00:00.000Z',
      },
      total: 1,
      preview: [{
        id: 'log-id',
        timestamp: '2025-01-02T00:00:00.000Z',
        level: 'ERROR',
        service: 'payments',
        message: 'Gateway timeout',
        code: 504,
      }],
    }
    vi.mocked(api.get).mockResolvedValueOnce({ data: preview } as never)

    await expect(getStoredFilePreview('file-id')).resolves.toEqual(preview)
    expect(api.get).toHaveBeenCalledWith('/logs/file-id/preview')
  })

  it('clears the signed-in user history', async () => {
    vi.mocked(api.delete).mockResolvedValueOnce({} as never)

    await expect(clearSearchHistory()).resolves.toBeUndefined()
    expect(api.delete).toHaveBeenCalledWith('/logs/search-history')
  })

  it('reruns one saved search and returns its log results', async () => {
    const results = { page: 1, size: 20, total: 4, results: [] }
    vi.mocked(api.post).mockResolvedValueOnce({ data: results } as never)

    await expect(rerunSearchHistory('history-id')).resolves.toEqual(results)
    expect(api.post).toHaveBeenCalledWith('/logs/search-history/history-id/run')
  })
})
