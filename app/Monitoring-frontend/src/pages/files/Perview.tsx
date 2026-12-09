import { isAxiosError } from 'axios'
import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, Eye, File, X } from 'lucide-react'
import { getStoredFilePreview } from '../../api/api'
import type { UploadedFile } from './types'
import './Perview.css'

interface PerviewProps {
  file: UploadedFile
  onClose: () => void
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ error?: string; details?: string }>(error)) {
    return error.response?.data?.error
      || error.response?.data?.details
      || error.message
  }
  return error instanceof Error ? error.message : 'Could not load the file preview.'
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

function formatTimestamp(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
    hour12: false,
  }).format(date)
}

function getLevelClass(level: string | null): string {
  const normalized = (level || 'unknown').toLowerCase().replace(/[^a-z0-9-]/g, '')
  return `file-preview-level-${normalized}`
}

function Perview({ file, onClose }: PerviewProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previewQuery = useQuery({
    queryKey: ['uploaded-file-preview', file._id],
    queryFn: () => getStoredFilePreview(file._id),
    enabled: file.status === 'indexed',
    staleTime: 30_000,
  })

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const preview = previewQuery.data
  const displayFile = preview?.file
  const filename = displayFile?.filename ?? file.filename
  const total = preview?.total ?? file.logCount ?? file.indexedCount ?? 0

  return (
    <div
      className="file-preview-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="file-preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="file-preview-title"
      >
        <header className="file-preview-header">
          <span className="file-preview-file-icon" aria-hidden="true">
            <File size={18} />
          </span>
          <div className="file-preview-heading">
            <h2 id="file-preview-title" title={filename}>{filename}</h2>
            <p>
              {file.status !== 'indexed'
                ? 'Preview available after indexing'
                : previewQuery.isPending
                ? 'Loading indexed log entries…'
                : `First ${preview?.preview.length ?? 0} of ${total.toLocaleString()} indexed log entries`}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            className="file-preview-close"
            type="button"
            aria-label="Close preview"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className="file-preview-metadata" aria-label="File details">
          <div><span>Uploaded</span><strong>{formatDate(displayFile?.uploadDate ?? file.uploadDate)}</strong></div>
          <div><span>File size</span><strong>{formatFileSize(displayFile?.size ?? file.size)}</strong></div>
          <div>
            <span>Status</span>
            <strong className={`file-preview-status status-${displayFile?.status ?? file.status}`}>
              {displayFile?.status ?? file.status}
            </strong>
          </div>
          <div><span>Format</span><strong>{(displayFile?.type ?? file.type).toUpperCase()}</strong></div>
        </div>

        {file.status !== 'indexed' ? (
          <div className="file-preview-state">
            <AlertCircle size={20} />
            <p>Preview is available after this file has been indexed.</p>
          </div>
        ) : previewQuery.isPending ? (
          <div className="file-preview-state" role="status">
            <span className="file-preview-spinner" aria-hidden="true" />
            <p>Loading preview…</p>
          </div>
        ) : previewQuery.isError ? (
          <div className="file-preview-state file-preview-state-error" role="alert">
            <AlertCircle size={20} />
            <p>{getErrorMessage(previewQuery.error)}</p>
            <button type="button" onClick={() => void previewQuery.refetch()}>Try again</button>
          </div>
        ) : !preview || preview.preview.length === 0 ? (
          <div className="file-preview-state">
            <Eye size={20} />
            <p>No indexed log entries were found for this file.</p>
          </div>
        ) : (
          <div className="file-preview-table-wrap">
            <table className="file-preview-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Level</th>
                  <th scope="col">Service</th>
                  <th scope="col">Message</th>
                  <th scope="col">Code</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((entry, index) => (
                  <tr key={entry.id}>
                    <td>{index + 1}</td>
                    <td><time dateTime={entry.timestamp ?? undefined}>{formatTimestamp(entry.timestamp)}</time></td>
                    <td>
                      <span className={`file-preview-level ${getLevelClass(entry.level)}`}>
                        {entry.level ?? 'UNKNOWN'}
                      </span>
                    </td>
                    <td><span className="file-preview-service">{entry.service ?? '—'}</span></td>
                    <td className="file-preview-message" title={entry.message ?? undefined}>
                      {entry.message ?? '—'}
                    </td>
                    <td>
                      {entry.code === null
                        ? '—'
                        : <span className={`file-preview-code${Number(entry.code) >= 400 ? ' is-error' : ''}`}>
                          {entry.code}
                        </span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="file-preview-footer">
          <span>
            <Eye size={14} aria-hidden="true" />
            Read-only preview · Showing rows 1–{preview?.preview.length ?? 0}
          </span>
          <button type="button" onClick={onClose}>Close preview</button>
        </footer>
      </section>
    </div>
  )
}

export default Perview