import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  LoaderCircle,
  RotateCw,
} from 'lucide-react'
import { useState } from 'react'
import {
  getSearchHistory,
  rerunSearchHistory,
} from '../../api/api'
import type {
  SearchHistoryItem,
  SearchHistoryQuery,
  SearchHistoryRerunHandoff,
} from '../SearchLogs/types'
import { SEARCH_HISTORY_RERUN_KEY } from '../SearchLogs/types'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import './SearchHistoryPage.css'

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'An unexpected error occurred. Please try again.'
}

function formatSearchTitle(query: SearchHistoryQuery): string {
  if (query.text.trim()) return query.text.trim()

  const terms = [
    query.level && query.level.toLowerCase() !== 'all' ? `level:${query.level}` : '',
    query.service && query.service.toLowerCase() !== 'all' ? `service:${query.service}` : '',
  ].filter(Boolean)

  return terms.join(' · ') || 'All logs'
}

function formatSearchFilters(query: SearchHistoryQuery): string {
  const level = query.level && query.level.toLowerCase() !== 'all'
    ? query.level.toUpperCase()
    : 'All levels'
  const service = query.service && query.service.toLowerCase() !== 'all'
    ? query.service
    : 'All services'
  let timeRange = 'Any time'

  if (query.from && query.to) {
    timeRange = `${formatFilterDate(query.from)} – ${formatFilterDate(query.to)}`
  } else if (query.from) {
    timeRange = `Since ${formatFilterDate(query.from)}`
  } else if (query.to) {
    timeRange = `Until ${formatFilterDate(query.to)}`
  }

  return `${level} · ${service} · ${timeRange}`
}

function formatFilterDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatSearchedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown time'

  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  const time = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)

  if (sameDay) return `Today, ${time}`
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function SearchHistoryPage() {
  const [page, setPage] = useState(1)
  const [actionError, setActionError] = useState('')
  const historyQuery = useQuery({
    queryKey: ['search-history', page],
    queryFn: () => getSearchHistory(page),
  })



  const rerunMutation = useMutation({
    mutationFn: rerunSearchHistory,
    onSuccess: (results, id) => {
      const item = historyQuery.data?.items.find((entry) => entry._id === id)
      if (!item) {
        setActionError('The search was rerun, but its saved criteria could not be found.')
        return
      }

      const handoff: SearchHistoryRerunHandoff = {
        query: item.query,
        results,
      }
      window.sessionStorage.setItem(SEARCH_HISTORY_RERUN_KEY, JSON.stringify(handoff))
      window.location.hash = '#search'
    },
    onError: (error: unknown) => setActionError(getErrorMessage(error)),
  })

  const items = historyQuery.data?.items ?? []
  const loading = historyQuery.isPending
  const error = historyQuery.error
  const currentPage = historyQuery.data?.page ?? page
  const totalPages = historyQuery.data?.totalPages ?? 0
  const firstResult = historyQuery.data && historyQuery.data.total > 0
    ? (currentPage - 1) * historyQuery.data.limit + 1
    : 0
  const lastResult = historyQuery.data
    ? Math.min(currentPage * historyQuery.data.limit, historyQuery.data.total)
    : 0



  function handleRerun(item: SearchHistoryItem) {
    setActionError('')
    rerunMutation.mutate(item._id)
  }

  return (
    <div className="search-history-page">
      <AppBar activeItem='History'/>
      <main className="search-history-main">
        <div className="search-history-breadcrumb">
          <span>LogSight</span>
          <span className="search-history-breadcrumb-separator">/</span>
          <span>History</span>
        </div>

        <section className="search-history-content" aria-labelledby="search-history-heading">
          <header className="search-history-header">
            <div>
              <h1 id="search-history-heading">Search history</h1>
              <p>Review and rerun your recent log searches.</p>
            </div>
          </header>

          {actionError && (
            <div className="search-history-error" role="alert">
              <AlertCircle size={17} />
              <span>{actionError}</span>
            </div>
          )}

          {loading && (
            <div className="search-history-state" role="status">
              <LoaderCircle size={24} className="search-history-spinner" />
              <span>Loading your search history…</span>
            </div>
          )}

          {!loading && error && (
            <div className="search-history-state search-history-state-error">
              <AlertCircle size={24} />
              <p>We couldn’t load your search history.</p>
              <button type="button" onClick={() => void historyQuery.refetch()}>
                Try again
              </button>
            </div>
          )}

          {!loading && !error && items.length === 0 && (
            <div className="search-history-state search-history-empty">
              <div className="search-history-empty-icon"><History size={24} /></div>
              <h2>No searches yet</h2>
              <p>Your completed searches will appear here so you can run them again.</p>
              <a href="#search">Go to search</a>
            </div>
          )}

          {!loading && !error && items.length > 0 && (
            <div className="search-history-list" aria-label="Saved searches">
              {items.map((item) => {
                const isRerunning = rerunMutation.isPending
                  && rerunMutation.variables === item._id

                return (
                  <article className="search-history-row" key={item._id}>
                    <div className="search-history-row-icon" aria-hidden="true">
                      <History size={19} />
                    </div>
                    <div className="search-history-query">
                      <h2 title={formatSearchTitle(item.query)}>{formatSearchTitle(item.query)}</h2>
                      <p title={formatSearchFilters(item.query)}>
                        {formatSearchFilters(item.query)}
                      </p>
                    </div>
                    <div className="search-history-count">
                      <strong>{item.totalResults.toLocaleString()}</strong>
                      <span>results</span>
                    </div>
                    <div className="search-history-time">
                      <Clock3 size={15} aria-hidden="true" />
                      <time dateTime={item.lastSearchedAt}>
                        {formatSearchedAt(item.lastSearchedAt)}
                      </time>
                    </div>
                    <button
                      className="search-history-run-button"
                      type="button"
                      onClick={() => handleRerun(item)}
                      disabled={rerunMutation.isPending}
                      aria-label={`Run search again: ${formatSearchTitle(item.query)}`}
                    >
                      {isRerunning
                        ? <LoaderCircle size={16} className="search-history-spinner" />
                        : <RotateCw size={16} />}
                      Run again
                    </button>
                  </article>
                )
              })}
            </div>
          )}

          {!loading && !error && historyQuery.data && totalPages > 1 && (
            <nav className="search-history-pagination" aria-label="Search history pages">
              <span>
                Showing {firstResult}–{lastResult} of {historyQuery.data.total}
              </span>
              <div className="search-history-pagination-controls">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Previous
                </button>
                <span>Page {currentPage} of {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                >
                  Next
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default SearchHistoryPage
