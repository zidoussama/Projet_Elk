import { isAxiosError } from 'axios'
import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  History,
  Search,
} from 'lucide-react'
import { recordSearchHistory, searchLogs } from '../../api/api'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import {
  SEARCH_HISTORY_RERUN_KEY,
  type LogSearchQuery,
  type SearchHistoryQuery,
  type SearchHistoryRerunHandoff,
  type SearchLogRecord,
  type SearchLogsResponse,
} from './types'
import './SearchLog.css'

const RECENT_SEARCHES_KEY = 'logsight.recent-searches'
const RECENT_SEARCH_LIMIT = 5

type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL'

interface SearchFilters {
  text: string
  level: LogLevel | 'all'
  service: string
  from: string
  to: string
}

interface RecentSearch extends SearchFilters {
  total: number
  searchedAt: number
}

const recentSearchLevels = new Set(['all', 'DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'])

interface SearchRequest {
  query: LogSearchQuery
  filters: SearchFilters
  recordHistory: boolean
}

const emptyFilters: SearchFilters = {
  text: '',
  level: 'all',
  service: 'all',
  from: '',
  to: '',
}

function isRecentSearch(value: unknown): value is RecentSearch {
  if (!value || typeof value !== 'object') return false
  const search = value as Partial<RecentSearch>
  return typeof search.text === 'string'
    && typeof search.level === 'string'
    && recentSearchLevels.has(search.level)
    && typeof search.service === 'string'
    && typeof search.from === 'string'
    && typeof search.to === 'string'
    && typeof search.total === 'number'
    && Number.isFinite(search.total)
    && search.total >= 0
    && typeof search.searchedAt === 'number'
    && Number.isFinite(search.searchedAt)
}

function readRecentSearches(): RecentSearch[] {
  try {
    const stored = window.localStorage.getItem(RECENT_SEARCHES_KEY)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed)
      ? parsed.filter(isRecentSearch).slice(0, RECENT_SEARCH_LIMIT)
      : []
  } catch (error) {
    console.warn('Could not read recent log searches from local storage.', error)
    return []
  }
}

function saveRecentSearches(searches: RecentSearch[]) {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches))
  } catch (error) {
    console.warn('Could not save recent log searches to local storage.', error)
  }
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ error?: string; details?: string }>(error)) {
    return error.response?.data?.error
      || error.response?.data?.details
      || error.message
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function buildQuery(filters: SearchFilters, page = 1): LogSearchQuery {
  const from = filters.from ? new Date(filters.from) : undefined
  const to = filters.to ? new Date(filters.to) : undefined

  return {
    text: filters.text.trim() || undefined,
    level: filters.level === 'all' ? undefined : filters.level,
    service: filters.service === 'all' ? undefined : filters.service,
    from: from?.toISOString(),
    to: to?.toISOString(),
    page,
    sort: 'desc',
  }
}

function formatTimestamp(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

function formatRelativeTime(value: number): string {
  const minutes = Math.max(0, Math.floor((Date.now() - value) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function getSearchLabel(search: SearchFilters): string {
  if (search.text.trim()) return search.text.trim()
  const filters = [
    search.level !== 'all' ? `level:${search.level}` : '',
    search.service !== 'all' ? `service:${search.service}` : '',
  ].filter(Boolean)
  return filters.join(' ') || 'All logs'
}

function getSearchKey(search: SearchFilters): string {
  return [search.text.trim(), search.level, search.service, search.from, search.to].join('|')
}

function getLevelClass(level?: string): string {
  const normalized = (level || 'unknown').toLowerCase().replace(/[^a-z0-9-]/g, '')
  return `log-search-level-${normalized}`
}

function getVisiblePages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  const pages = [...new Set([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ].filter((page) => page >= 1 && page <= totalPages))].sort((a, b) => a - b)

  return pages.flatMap((page, index) => {
    const previousPage = pages[index - 1]
    return index > 0 && previousPage !== undefined && page - previousPage > 1
      ? ['ellipsis', page] as const
      : [page] as const
  })
}

function isHistoryRerunHandoff(value: unknown): value is SearchHistoryRerunHandoff {
  if (!value || typeof value !== 'object') return false
  const handoff = value as Partial<SearchHistoryRerunHandoff>
  return Boolean(
    handoff.query
    && typeof handoff.query.text === 'string'
    && typeof handoff.query.level === 'string'
    && typeof handoff.query.service === 'string'
    && handoff.results
    && typeof handoff.results.page === 'number'
    && typeof handoff.results.size === 'number'
    && typeof handoff.results.total === 'number'
    && Array.isArray(handoff.results.results),
  )
}

function toDateTimeInput(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function readSearchHistoryHandoff(): SearchHistoryRerunHandoff | null {
  const storedHandoff = window.sessionStorage.getItem(SEARCH_HISTORY_RERUN_KEY)
  if (!storedHandoff) return null

  try {
    const parsed: unknown = JSON.parse(storedHandoff)
    if (!isHistoryRerunHandoff(parsed)) {
      throw new Error('The saved search result could not be restored.')
    }
    return parsed
  } catch (error) {
    console.warn('Could not restore a rerun search from history.', error)
    return null
  }
}

function getFiltersFromHistoryHandoff(handoff: SearchHistoryRerunHandoff): SearchFilters {
  return {
    text: handoff.query.text,
    level: recentSearchLevels.has(handoff.query.level)
      ? handoff.query.level as SearchFilters['level']
      : 'all',
    service: handoff.query.service,
    from: toDateTimeInput(handoff.query.from),
    to: toDateTimeInput(handoff.query.to),
  }
}

function SearchLog() {
  const [historyHandoff] = useState(readSearchHistoryHandoff)
  const [filters, setFilters] = useState<SearchFilters>(() => (
    historyHandoff ? getFiltersFromHistoryHandoff(historyHandoff) : emptyFilters
  ))
  const [activeFilters, setActiveFilters] = useState<SearchFilters | null>(() => (
    historyHandoff ? getFiltersFromHistoryHandoff(historyHandoff) : null
  ))
  const [activeQuery, setActiveQuery] = useState<LogSearchQuery | null>(() => (
    historyHandoff ? buildQuery(getFiltersFromHistoryHandoff(historyHandoff)) : null
  ))
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(readRecentSearches)
  const [rerunResults, setRerunResults] = useState<SearchLogsResponse | null>(
    () => historyHandoff?.results ?? null,
  )
  const [historySaveError, setHistorySaveError] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    window.sessionStorage.removeItem(SEARCH_HISTORY_RERUN_KEY)
  }, [])

  const servicesQuery = useQuery({
    queryKey: ['log-search-services'],
    queryFn: () => searchLogs({ page: 1, sort: 'desc' }),
  })

  const searchMutation = useMutation({
    mutationFn: ({ query }: SearchRequest) => searchLogs(query),
    onSuccess: (result, request) => {
      if (!request.recordHistory) return

      const recent: RecentSearch = {
        ...request.filters,
        total: result.total,
        searchedAt: Date.now(),
      }
      setRecentSearches((current) => {
        const next = [
          recent,
          ...current.filter((entry) => getSearchKey(entry) !== getSearchKey(recent)),
        ].slice(0, RECENT_SEARCH_LIMIT)
        saveRecentSearches(next)
        return next
      })

      const historyQuery: SearchHistoryQuery = {
        text: request.filters.text.trim(),
        level: request.filters.level,
        service: request.filters.service,
        from: request.query.from,
        to: request.query.to,
      }
      void recordSearchHistory(historyQuery, result.total).then(() => {
        setHistorySaveError('')
      }).catch((error: unknown) => {
        setHistorySaveError(`Search succeeded, but its history could not be saved: ${getErrorMessage(error)}`)
      })
    },
  })

  const results = rerunResults ?? searchMutation.data
  const services = [...new Set([
    ...(servicesQuery.data?.services ?? []),
    ...(results?.services ?? []),
    ...(results?.results.map((log) => log.service).filter((service): service is string => Boolean(service)) ?? []),
  ])].sort((a, b) => a.localeCompare(b))
  const availableServices = activeFilters?.service && activeFilters.service !== 'all'
    && !services.includes(activeFilters.service)
    ? [...services, activeFilters.service].sort((a, b) => a.localeCompare(b))
    : services
  const currentPage = results?.page ?? activeQuery?.page ?? 1
  const totalPages = Math.max(1, Math.ceil((results?.total ?? 0) / (results?.size ?? 20)))

  function updateFilter<K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function runSearch(searchFilters: SearchFilters, page = 1, recordHistory = true) {
    const query = buildQuery(searchFilters, page)
    setActiveFilters(searchFilters)
    setActiveQuery(query)
    setHistorySaveError('')
    setRerunResults(null)
    searchMutation.reset()
    searchMutation.mutate({ query, filters: searchFilters, recordHistory })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')

    if (filters.from && filters.to && new Date(filters.from) > new Date(filters.to)) {
      setFormError('The start date must be earlier than or equal to the end date.')
      return
    }

    runSearch(filters)
  }

  function resetSearch() {
    setFilters(emptyFilters)
    setActiveFilters(null)
    setActiveQuery(null)
    setRerunResults(null)
    setHistorySaveError('')
    setFormError('')
    searchMutation.reset()
  }

  function runRecentSearch(search: RecentSearch) {
    const searchFilters: SearchFilters = {
      text: search.text,
      level: search.level,
      service: search.service,
      from: search.from,
      to: search.to,
    }
    setFilters(searchFilters)
    setFormError('')
    runSearch(searchFilters)
  }

  function changePage(page: number) {
    if (!activeFilters || page < 1 || page > totalPages) return
    const query = buildQuery(activeFilters, page)
    setActiveQuery(query)
    setRerunResults(null)
    searchMutation.reset()
    searchMutation.mutate({ query, filters: activeFilters, recordHistory: false })
  }

  const serviceError = servicesQuery.isError
    ? `Service options could not be loaded: ${getErrorMessage(servicesQuery.error)}`
    : ''
  const searchError = searchMutation.isError
    ? `Search failed: ${getErrorMessage(searchMutation.error)}`
    : ''

  return (
    <div className="log-search-page">
      <AppBar activeItem="Search" />

      <main className="log-search-main">
        <header className="log-search-heading">
          <div>
            <h1>Search logs</h1>
            <p>Query indexed logs across all services and environments.</p>
          </div>
        </header>

        <section className="log-search-layout" aria-label="Log search controls">
          <form className="log-search-form-card" onSubmit={handleSubmit}>
            <label className="log-search-query-label" htmlFor="log-search-query">
              <span>Search query</span>
              <small>Supports keywords, phrases and field:value syntax</small>
            </label>
            <div className="log-search-query-input">
              <Search size={18} aria-hidden="true" />
              <input
                id="log-search-query"
                type="search"
                value={filters.text}
                onChange={(event) => updateFilter('text', event.currentTarget.value)}
                placeholder={'"gateway timeout" OR status_code:504'}
                autoComplete="off"
              />
            </div>

            <div className="log-search-filter-row">
              <label className="log-search-field">
                <span>Log level</span>
                <select
                  value={filters.level}
                  onChange={(event) => updateFilter('level', event.currentTarget.value as SearchFilters['level'])}
                >
                  <option value="all">All levels</option>
                  <option value="DEBUG">Debug</option>
                  <option value="INFO">Info</option>
                  <option value="WARNING">Warning</option>
                  <option value="ERROR">Error</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </label>

              <label className="log-search-field">
                <span>Service</span>
                <select
                  value={filters.service}
                  onChange={(event) => updateFilter('service', event.currentTarget.value)}
                >
                  <option value="all">All services</option>
                  {availableServices.map((service) => (
                    <option value={service} key={service}>{service}</option>
                  ))}
                </select>
                {serviceError && <small className="log-search-field-error">{serviceError}</small>}
              </label>

              <fieldset className="log-search-date-range">
                <legend>Date range</legend>
                <div className="log-search-date-inputs">
                  <label>
                    <CalendarDays size={16} aria-hidden="true" />
                    <span className="log-search-visually-hidden">From date and time</span>
                    <input
                      type="datetime-local"
                      value={filters.from}
                      max={filters.to || undefined}
                      onChange={(event) => updateFilter('from', event.currentTarget.value)}
                    />
                  </label>
                  <span className="log-search-date-separator">to</span>
                  <label>
                    <CalendarDays size={16} aria-hidden="true" />
                    <span className="log-search-visually-hidden">To date and time</span>
                    <input
                      type="datetime-local"
                      value={filters.to}
                      min={filters.from || undefined}
                      onChange={(event) => updateFilter('to', event.currentTarget.value)}
                    />
                  </label>
                </div>
              </fieldset>
            </div>

            {formError && <p className="log-search-error" role="alert">{formError}</p>}

            <div className="log-search-form-actions">
              <button className="log-search-reset-button" type="button" onClick={resetSearch}>
                Reset
              </button>
              <button className="log-search-submit-button" type="submit" disabled={searchMutation.isPending}>
                <Search size={15} />
                {searchMutation.isPending ? 'Searching…' : 'Search logs'}
              </button>
            </div>
          </form>

          <aside className="log-search-recent-card" aria-labelledby="recent-searches-title">
            <div className="log-search-recent-heading">
              <div>
                <h2 id="recent-searches-title">Recent searches</h2>
                <p>Quickly run a previous query</p>
              </div>
              <a className="log-search-history-link" href="#history">
                View history
                <ChevronRight size={14} aria-hidden="true" />
              </a>
            </div>
            {recentSearches.length === 0 ? (
              <div className="log-search-recent-empty">
                Your recent queries will appear here.
              </div>
            ) : (
              <ul className="log-search-recent-list">
                {recentSearches.map((search, index) => (
                  <li key={`${getSearchLabel(search)}-${search.searchedAt}-${index}`}>
                    <button
                      type="button"
                      className="log-search-recent-item"
                      onClick={() => runRecentSearch(search)}
                      title={`Run ${getSearchLabel(search)}`}
                    >
                      <span className="log-search-recent-icon"><History size={15} /></span>
                      <span className="log-search-recent-copy">
                        <strong>{getSearchLabel(search)}</strong>
                        <small>{search.total.toLocaleString()} results · {formatRelativeTime(search.searchedAt)}</small>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </section>

        

        {searchError && (
          <div className="log-search-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{searchError}</span>
            <button type="button" onClick={() => {
              if (activeFilters) runSearch(activeFilters, activeQuery?.page ?? 1, false)
            }}>
              Retry
            </button>
          </div>
        )}

        {historySaveError && (
          <div className="log-search-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{historySaveError}</span>
          </div>
        )}

        {activeQuery && (
          <section className="log-search-results-card" aria-labelledby="log-search-results-title">
            <div className="log-search-results-heading">
              <div>
                <h2 id="log-search-results-title">Search results</h2>
                <p>
                  {searchMutation.isPending
                    ? 'Searching indexed logs…'
                    : `${(results?.total ?? 0).toLocaleString()} matching logs`}
                </p>
              </div>
              {results && !searchMutation.isPending && (
                <span className="log-search-page-count">
                  Page {currentPage} of {totalPages}
                </span>
              )}
            </div>

            <div className="log-search-results-scroll">
              <table className="log-search-results-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Level</th>
                    <th>Service</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {searchMutation.isPending ? (
                    <tr><td className="log-search-table-message" colSpan={4}>Loading matching logs…</td></tr>
                  ) : results?.results.length ? (
                    results.results.map((log: SearchLogRecord, index) => (
                      <tr key={log.id || `${log['@timestamp'] || log.timestamp || 'log'}-${index}`}>
                        <td>{formatTimestamp(log['@timestamp'] || log.timestamp)}</td>
                        <td><span className={`log-search-level ${getLevelClass(log.level)}`}>{log.level || 'UNKNOWN'}</span></td>
                        <td>{log.service || '—'}</td>
                        <td className="log-search-message-cell">{log.message || '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td className="log-search-table-message" colSpan={4}>No logs match this query and filter set.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {results && results.total > results.size && (
              <nav className="log-search-pagination" aria-label="Search result pages">
                <span>
                  Showing {((currentPage - 1) * results.size + 1).toLocaleString()}–{Math.min(currentPage * results.size, results.total).toLocaleString()} of {results.total.toLocaleString()}
                </span>
                <div>
                  <button
                    type="button"
                    aria-label="Previous results page"
                    disabled={currentPage <= 1 || searchMutation.isPending}
                    onClick={() => changePage(currentPage - 1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {getVisiblePages(currentPage, totalPages).map((page, index) => (
                    page === 'ellipsis' ? (
                      <span className="log-search-page-ellipsis" key={`ellipsis-${index}`} aria-hidden="true">…</span>
                    ) : (
                      <button
                        type="button"
                        key={page}
                        aria-label={`Page ${page}`}
                        aria-current={currentPage === page ? 'page' : undefined}
                        className={currentPage === page ? 'is-current' : ''}
                        disabled={currentPage === page || searchMutation.isPending}
                        onClick={() => changePage(page)}
                      >
                        {page}
                      </button>
                    )
                  ))}
                  <button
                    type="button"
                    aria-label="Next results page"
                    disabled={currentPage >= totalPages || searchMutation.isPending}
                    onClick={() => changePage(currentPage + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </nav>
            )}
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}

export default SearchLog