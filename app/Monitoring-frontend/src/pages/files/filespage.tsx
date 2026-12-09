import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Download,
  Eye,
  Filter,
  Folder,
  MoreHorizontal,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { deleteUploadedFile, downloadUploadedFile, getUploadedFiles } from '../../api/api'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import Perview from './Perview'
import type { UploadedFile } from './types'
import './filespage.css'

const FILES_QUERY_KEY = ['uploaded-files']
const PAGE_SIZE = 5
type SortField = 'filename' | 'uploadDate' | 'size' | 'status' | 'logCount'
type SortDirection = 'asc' | 'desc'
type FileStatus = UploadedFile['status'] | 'all'

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ error?: string; details?: string }>(error)) {
    return error.response?.data?.error
      || error.response?.data?.details
      || error.message
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getFileTypeLabel(type: string): string {
  if (type === 'txt') return 'TXT file'
  return `${type.toUpperCase()} file`
}

function FilesPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState<FileStatus>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>('uploadDate')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [previewFile, setPreviewFile] = useState<UploadedFile | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [search])

  const listQuery = {
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status,
    from: fromDate || undefined,
    to: toDate || undefined,
    sortBy: sortField,
    sortOrder: sortDirection,
  }
  const filesQuery = useQuery({
    queryKey: [...FILES_QUERY_KEY, listQuery],
    queryFn: () => getUploadedFiles({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
      status,
      from: fromDate || undefined,
      to: toDate || undefined,
      sortBy: sortField,
      sortOrder: sortDirection,
    }),
    refetchInterval: (query) => query.state.data?.files.some(
      (file) => file.status === 'ingesting',
    ) ? 3000 : false,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteUploadedFile,
    onSuccess: async () => {
      setActionError('')
      setOpenMenuId(null)
      await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY })
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  })

  const downloadMutation = useMutation({
    mutationFn: async (file: UploadedFile) => ({
      file,
      blob: await downloadUploadedFile(file._id),
    }),
    onSuccess: ({ file, blob }) => {
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      setActionError('')
      setOpenMenuId(null)
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  })

  const pageFiles: UploadedFile[] = filesQuery.data?.files ?? []
  const totalFiles = filesQuery.data?.total ?? 0
  const totalIndexedLogs = filesQuery.data?.totalIndexedLogs ?? 0
  const totalPages = Math.max(1, filesQuery.data?.pages ?? 1)
  const currentPage = filesQuery.data?.page ?? page

  function changeSort(field: SortField) {
    setPage(1)
    if (sortField === field) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection(field === 'filename' || field === 'status' ? 'asc' : 'desc')
    }
  }

  function resetFilters() {
    setSearch('')
    setStatus('all')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  function handleDelete(file: UploadedFile) {
    if (window.confirm(`Delete "${file.filename}" from the uploaded files list?`)) {
      deleteMutation.mutate(file._id)
    }
  }

  function handleDownload(file: UploadedFile) {
    downloadMutation.mutate(file)
  }

  function handlePreview(file: UploadedFile) {
    setOpenMenuId(null)
    setPreviewFile(file)
  }

  const from = totalFiles === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const to = Math.min(currentPage * PAGE_SIZE, totalFiles)

  return (
    <div className="files-page">
      <AppBar activeItem="Files" />

      <main className="files-main">
        <section className="files-title-row">
          <div>
            <h1>Files</h1>
            <p>Manage uploaded log files and track ingestion status.</p>
          </div>
          <a className="files-upload-button" href="#upload">
            <Upload size={15} />
            Upload file
          </a>
        </section>

        <section className="files-filter-card" aria-label="File filters">
          <label className="files-search-field">
            <span>Search files</span>
            <span className="files-search-input-wrap">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search by file name..."
                value={search}
                onChange={(event) => {
                  setSearch(event.currentTarget.value)
                  setPage(1)
                }}
              />
            </span>
          </label>

          <label className="files-status-field">
            <span>Status</span>
            <span className="files-select-wrap">
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.currentTarget.value as FileStatus)
                  setPage(1)
                }}
              >
                <option value="all">All statuses</option>
                <option value="indexed">Indexed</option>
                <option value="ingesting">Ingesting</option>
                <option value="validated">Validated</option>
                <option value="failed">Failed</option>
              </select>
              <ChevronDown size={15} />
            </span>
          </label>

          <div className="files-date-range">
            <span>Date range</span>
            <div className="files-date-inputs">
              <label>
                <CalendarDays size={16} />
                <input
                  type="date"
                  aria-label="Uploaded from date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => {
                    setFromDate(event.currentTarget.value)
                    setPage(1)
                  }}
                />
              </label>
              <span className="files-date-separator">to</span>
              <label>
                <CalendarDays size={16} />
                <input
                  type="date"
                  aria-label="Uploaded to date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => {
                    setToDate(event.currentTarget.value)
                    setPage(1)
                  }}
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            className={`files-filter-toggle${filtersOpen ? ' is-active' : ''}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <Filter size={15} />
            Filters
          </button>
        </section>

        {filtersOpen && (
          <div className="files-filter-details">
            <span>{totalFiles.toLocaleString()} matching files</span>
            <button type="button" onClick={resetFilters}>Clear filters</button>
          </div>
        )}

        {(actionError || filesQuery.isError) && (
          <div className="files-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{actionError || `Could not load files: ${getErrorMessage(filesQuery.error)}`}</span>
            {filesQuery.isError && (
              <button type="button" onClick={() => filesQuery.refetch()}>Retry</button>
            )}
          </div>
        )}

        <section className="files-table-card" aria-labelledby="uploaded-files-title">
          <div className="files-table-heading">
            <div>
              <h2 id="uploaded-files-title">Uploaded files</h2>
              <p>{totalFiles.toLocaleString()} files · {totalIndexedLogs.toLocaleString()} indexed logs</p>
            </div>
            <button
              type="button"
              className="files-more-button"
              aria-label="Clear file filters"
              title="Clear file filters"
              onClick={resetFilters}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>

          <div className="files-table-scroll">
            <table className="files-table">
              <thead>
                <tr>
                  <th><button type="button" onClick={() => changeSort('filename')}>Name <ChevronsUpDown size={13} /></button></th>
                  <th><button type="button" onClick={() => changeSort('uploadDate')}>Upload date <ChevronsUpDown size={13} /></button></th>
                  <th><button type="button" onClick={() => changeSort('size')}>Size <ChevronsUpDown size={13} /></button></th>
                  <th><button type="button" onClick={() => changeSort('status')}>Status <ChevronsUpDown size={13} /></button></th>
                  <th><button type="button" onClick={() => changeSort('logCount')}>Log count <ChevronsUpDown size={13} /></button></th>
                  <th><span className="files-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filesQuery.isLoading ? (
                  <tr><td className="files-table-message" colSpan={6}>Loading uploaded files…</td></tr>
                ) : pageFiles.length === 0 ? (
                  <tr><td className="files-table-message" colSpan={6}>No files match your search and filters.</td></tr>
                ) : pageFiles.map((file) => (
                  <tr key={file._id}>
                    <td>
                      <div className="files-name-cell">
                        <span className="files-icon-box"><Folder size={17} /></span>
                        <span className="files-name-copy">
                          <button
                            type="button"
                            className="files-preview-trigger"
                            title={`Preview ${file.filename}`}
                            onClick={() => handlePreview(file)}
                          >
                            <Eye size={13} aria-hidden="true" />
                            {file.filename}
                          </button>
                          <small>{getFileTypeLabel(file.type)}</small>
                        </span>
                      </div>
                    </td>
                    <td>{formatDate(file.uploadDate)}</td>
                    <td>{formatFileSize(file.size)}</td>
                    <td><span className={`files-status-pill status-${file.status}`}>{file.status}</span></td>
                    <td>{(file.logCount ?? 0) > 0 ? file.logCount?.toLocaleString() : '—'}</td>
                    <td className="files-actions-cell">
                      <div className="files-row-actions">
                        <button
                          type="button"
                          className="files-more-button"
                          aria-label={`Actions for ${file.filename}`}
                          aria-expanded={openMenuId === file._id}
                          onClick={() => setOpenMenuId((openId) => openId === file._id ? null : file._id)}
                        >
                          <MoreHorizontal size={18} />
                        </button>
                        {openMenuId === file._id && (
                          <div className="files-action-menu">
                            <button
                              type="button"
                              disabled={downloadMutation.isPending}
                              onClick={() => handleDownload(file)}
                            >
                              <Download size={14} /> Download file
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              disabled={deleteMutation.isPending}
                              onClick={() => handleDelete(file)}
                            >
                              <Trash2 size={14} /> Delete file
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="files-pagination">
            <span>Showing {from}–{to} of {totalFiles.toLocaleString()} files</span>
            <nav aria-label="Files pagination">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage <= 1}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                <ChevronLeft size={15} />
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1)
                .filter((number) => number === 1 || number === totalPages || Math.abs(number - currentPage) <= 1)
                .map((number, index, visible) => (
                  <span className="files-page-number-wrap" key={number}>
                    {index > 0 && visible[index - 1] !== number - 1 && <span className="files-page-ellipsis">…</span>}
                    <button
                      type="button"
                      className={currentPage === number ? 'is-current' : ''}
                      aria-current={currentPage === number ? 'page' : undefined}
                      onClick={() => setPage(number)}
                    >
                      {number}
                    </button>
                  </span>
                ))}
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              >
                <ChevronRight size={15} />
              </button>
            </nav>
          </div>
        </section>
      </main>

      <Footer />
      {previewFile && (
        <Perview file={previewFile} onClose={() => setPreviewFile(null)} />
      )}
    </div>
  )
}

export default FilesPage