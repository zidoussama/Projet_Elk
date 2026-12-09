import { isAxiosError } from 'axios'
import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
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

const MAX_FILE_SIZE_MB = 100
const FILES_QUERY_KEY = ['uploaded-files']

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

function UploadPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<UploadPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [uploadMessage, setUploadMessage] = useState('')
  const [isDragging, setIsDragging] = useState(false)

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
            <span className="upload-size-limit">Maximum file size: {MAX_FILE_SIZE_MB} MB</span>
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
    </div>
  )
}

export default UploadPage