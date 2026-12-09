import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileText,
  Folder,
  LoaderCircle,
  UploadCloud,
  X,
} from 'lucide-react'
import { getUploadedFiles, previewLogFile, uploadLogFile } from '../../api/api'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import type { UploadedFile } from '../files/types'
import type { UploadPreviewResponse } from './types'
import './fileuploadpage.css'
import csvLogTemplate from '../../../../../docker/elk/scripts/mock-logs/log-template.csv?raw'
import jsonlLogTemplate from '../../../../../docker/elk/scripts/mock-logs/log-template.jsonl?raw'

const MAX_FILE_SIZE_MB = 100
const FILES_QUERY_KEY = ['uploaded-files']
type LogExampleValue = string | number | null | string[]

const expectedLogRecord = JSON.parse(jsonlLogTemplate.trim()) as Record<string, LogExampleValue>
const csvTemplateFields = csvLogTemplate.trim().split(/\r?\n/, 1)[0]?.split(',') ?? []

function isSupportedLogFileFormat(format: string | undefined): boolean {
  return format === 'csv' || format === 'json' || format === 'jsonl' || format === 'txt'
}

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
  const megabytes = bytes / (1024 * 1024)
  if (megabytes >= 1) return `${megabytes.toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function formatUploadDate(value: string): string {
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

function formatExampleValue(value: LogExampleValue | undefined, format: 'jsonl' | 'csv'): string {
  if (value === null || value === undefined) return format === 'csv' ? '(empty)' : 'null'
  if (Array.isArray(value)) return format === 'csv' ? value.join('|') : JSON.stringify(value)
  return String(value)
}

function getExampleType(value: LogExampleValue | undefined): string {
  if (value === null || value === undefined) return 'Optional text'
  if (Array.isArray(value)) return 'Array of text'
  if (typeof value === 'number') return Number.isInteger(value) ? 'Integer' : 'Number'
  return 'Text'
}

function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<UploadPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [uploadMessage, setUploadMessage] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [expectedLogOpen, setExpectedLogOpen] = useState(false)
  const [expectedLogFormat, setExpectedLogFormat] = useState<'jsonl' | 'csv'>('jsonl')

  useEffect(() => {
    if (!expectedLogOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setExpectedLogOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [expectedLogOpen])

  const filesQuery = useQuery({
    queryKey: FILES_QUERY_KEY,
    queryFn: () => getUploadedFiles(),
    refetchInterval: (query) => query.state.data?.files.some(
      (file) => file.status === 'ingesting',
    ) ? 3000 : false,
  })

  const previewMutation = useMutation({
    mutationFn: previewLogFile,
    onSuccess: (data) => {
      setPreview(data)
      setPreviewError('')
    },
    onError: (error) => {
      setPreview(null)
      setPreviewError(getErrorMessage(error))
    },
  })

  const uploadMutation = useMutation({
    mutationFn: uploadLogFile,
    onSuccess: async (data) => {
      setUploadMessage(data.message || 'File uploaded successfully.')
      setSelectedFile(null)
      setPreview(null)
      setPreviewError('')
      if (inputRef.current) inputRef.current.value = ''
      await queryClient.invalidateQueries({ queryKey: FILES_QUERY_KEY })
    },
  })

  function chooseFile(file: File | undefined) {
    setUploadMessage('')
    setPreviewError('')
    setPreview(null)
    uploadMutation.reset()

    if (!file) return

    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!isSupportedLogFileFormat(extension)) {
      setSelectedFile(null)
      setPreviewError('Choose a CSV, JSON, JSONL, or TXT log file.')
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setSelectedFile(null)
      setPreviewError(`File is too large. Maximum allowed size is ${MAX_FILE_SIZE_MB} MB.`)
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setSelectedFile(file)
    previewMutation.mutate(file)
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setIsDragging(false)
    chooseFile(event.dataTransfer.files?.[0])
  }

  const files: UploadedFile[] = filesQuery.data?.files ?? []

  return (
    <div className="upload-page">
      <AppBar activeItem="Upload" />

      <main className="upload-main">
        <div className="upload-breadcrumbs">
          <a href="#dashboard">LogSight</a>
          <ChevronRight size={12} />
          <strong>Upload</strong>
        </div>

        <section className="upload-heading">
          <h1>Upload logs</h1>
          <p>Import log files for validation and indexing.</p>
        </section>

        <section className="upload-card" aria-labelledby="upload-step-title">
          <div className="upload-step-heading">
            <span className="upload-step-number">1</span>
            <div>
              <h2 id="upload-step-title">Select a log file</h2>
              <p>Add a supported file to begin. Its format is detected automatically.</p>
            </div>
          </div>

          <div className="upload-options">
            <div className="upload-format-info">
              <span>File type</span>
              <strong>Auto-detected</strong>
              <div className="upload-format-list" aria-label="Accepted file types">
                <span>CSV</span>
                <span>JSON</span>
                <span>JSONL</span>
                <span>TXT</span>
              </div>
            </div>
            <div className="upload-template-actions">
              <button
                type="button"
                className="upload-template-button"
                onClick={() => setExpectedLogOpen(true)}
              >
                <BookOpen size={13} />
                View expected log
              </button>
              <span className="upload-size-limit">Maximum file size: {MAX_FILE_SIZE_MB} MB</span>
            </div>
          </div>

          <input
            ref={inputRef}
            className="upload-file-input"
            type="file"
            accept=".csv,.json,.jsonl,.txt"
            aria-label="Choose a CSV, JSON, JSONL, or TXT log file"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />

          <button
            type="button"
            className={`upload-dropzone${isDragging ? ' is-dragging' : ''}${selectedFile ? ' has-file' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            {selectedFile ? (
              <>
                <span className="upload-drop-icon"><FileText size={20} /></span>
                <strong className="upload-drop-title">{selectedFile.name}</strong>
                <span className="upload-drop-copy">
                  {preview?.type.toUpperCase() ?? 'Detecting format'} · {formatFileSize(selectedFile.size)} · click to replace
                </span>
              </>
            ) : (
              <>
                <span className="upload-drop-icon"><UploadCloud size={19} /></span>
                <strong className="upload-drop-title">Drag and drop your file here</strong>
                <span className="upload-drop-copy">
                  or <span className="upload-browse-link">browse from your computer</span>
                </span>
                <span className="upload-supported">Supported formats: .csv, .json, .jsonl, .txt</span>
              </>
            )}
          </button>

          {previewMutation.isPending && selectedFile && (
            <div className="upload-feedback is-pending" role="status">
              <LoaderCircle size={15} className="upload-spinner" />
              Validating {selectedFile.name}…
            </div>
          )}
          {preview && selectedFile && (
            <div className="upload-feedback is-success" role="status">
              <CheckCircle2 size={15} />
              File validated · {preview.lineCount.toLocaleString()} lines detected
            </div>
          )}
          {previewError && (
            <div className="upload-feedback is-error" role="alert">
              <AlertCircle size={15} />
              <span>{previewError}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setPreviewError('')}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {uploadMutation.isError && (
            <div className="upload-feedback is-error" role="alert">
              <AlertCircle size={15} />
              <span>{getErrorMessage(uploadMutation.error)}</span>
            </div>
          )}
          {uploadMessage && (
            <div className="upload-feedback is-success" role="status">
              <CheckCircle2 size={15} />
              {uploadMessage}
            </div>
          )}

          {selectedFile && (
            <div className="upload-actions">
              <button
                type="button"
                className="upload-submit-button"
                disabled={!preview || uploadMutation.isPending}
                onClick={() => uploadMutation.mutate(selectedFile)}
              >
                {uploadMutation.isPending ? (
                  <><LoaderCircle size={14} className="upload-spinner" /> Uploading…</>
                ) : (
                  <><UploadCloud size={14} /> Upload and index</>
                )}
              </button>
            </div>
          )}
        </section>

        <section className="recent-uploads-card" aria-labelledby="recent-uploads-title">
          <div className="recent-uploads-heading">
            <div>
              <h2 id="recent-uploads-title">Recent uploads</h2>
              <p>Your latest imported log files</p>
            </div>
            <a href="#files" className="view-all-files">View all files <ChevronRight size={13} /></a>
          </div>

          {filesQuery.isError ? (
            <div className="uploads-table-message is-error" role="alert">
              Could not load uploaded files: {getErrorMessage(filesQuery.error)}
              <button type="button" onClick={() => filesQuery.refetch()}>Retry</button>
            </div>
          ) : (
            <div className="uploads-table-scroll">
              <table className="uploads-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Uploaded</th>
                    <th>Size</th>
                    <th>Status</th>
                    <th>Log count</th>
                  </tr>
                </thead>
                <tbody>
                  {filesQuery.isLoading ? (
                    <tr><td className="uploads-table-message" colSpan={5}>Loading recent uploads…</td></tr>
                  ) : files.length === 0 ? (
                    <tr><td className="uploads-table-message" colSpan={5}>No files have been uploaded yet.</td></tr>
                  ) : files.slice(0, 5).map((file) => (
                    <tr key={file._id}>
                      <td>
                        <span className="upload-file-name">
                          <Folder size={13} />
                          <span title={file.filename}>{file.filename}</span>
                        </span>
                      </td>
                      <td>{formatUploadDate(file.uploadDate)}</td>
                      <td>{formatFileSize(file.size)}</td>
                      <td><span className={`upload-status status-${file.status}`}>{file.status}</span></td>
                      <td>{(file.logCount ?? 0) > 0 ? file.logCount?.toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <Footer />
      {expectedLogOpen && (
        <div
          className="upload-template-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setExpectedLogOpen(false)
          }}
        >
          <section
            className="upload-template-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-template-title"
          >
            <header className="upload-template-header">
              <div>
                <h2 id="upload-template-title">Expected log format</h2>
                <p>Use one of these structures for your log file.</p>
              </div>
              <button
                type="button"
                className="upload-template-close"
                aria-label="Close expected log"
                onClick={() => setExpectedLogOpen(false)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="upload-template-tabs" role="tablist" aria-label="Log template format">
              <button
                type="button"
                id="upload-template-tab-jsonl"
                role="tab"
                aria-selected={expectedLogFormat === 'jsonl'}
                aria-controls="upload-template-panel"
                className={expectedLogFormat === 'jsonl' ? 'is-active' : ''}
                onClick={() => setExpectedLogFormat('jsonl')}
              >
                JSONL
              </button>
              <button
                type="button"
                id="upload-template-tab-csv"
                role="tab"
                aria-selected={expectedLogFormat === 'csv'}
                aria-controls="upload-template-panel"
                className={expectedLogFormat === 'csv' ? 'is-active' : ''}
                onClick={() => setExpectedLogFormat('csv')}
              >
                CSV
              </button>
            </div>

            <div
              id="upload-template-panel"
              className="upload-template-content"
              role="tabpanel"
              aria-labelledby={`upload-template-tab-${expectedLogFormat}`}
            >
              <p>
                {expectedLogFormat === 'jsonl'
                  ? 'Each line is one complete JSON object. This table shows the field names, example values, and data types.'
                  : 'Keep this header and column order. Separate multiple tags with |.'}
              </p>
              <div className="upload-template-table-wrap">
                <table className="upload-template-table">
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Example value</th>
                      <th scope="col">Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(expectedLogFormat === 'jsonl'
                      ? Object.keys(expectedLogRecord)
                      : csvTemplateFields).map((field) => {
                      const value = expectedLogRecord[field]
                      return (
                        <tr key={field}>
                          <th scope="row"><code>{field}</code></th>
                          <td><code>{formatExampleValue(value, expectedLogFormat)}</code></td>
                          <td>{getExampleType(value)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <footer className="upload-template-footer">
              <span>Use valid ISO 8601 timestamps and numeric values for quantity, amount, and coordinates.</span>
              <button type="button" onClick={() => setExpectedLogOpen(false)}>Close</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  )
}

export default UploadPage