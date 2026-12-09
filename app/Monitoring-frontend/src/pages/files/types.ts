export type LogFileFormat = 'csv' | 'json' | 'txt'

export interface UploadedFile {
  _id: string
  filename: string
  type: LogFileFormat
  size: number
  status: 'validated' | 'ingesting' | 'indexed' | 'failed'
  indexedCount?: number
  logCount?: number
  uploadDate: string
}

export interface StoredFilePreview {
  file: {
    id: string
    filename: string
    type: LogFileFormat
    size: number
    status: UploadedFile['status']
    uploadDate: string
  }
  total: number
  preview: Array<{
    id: string
    timestamp: string | null
    level: string | null
    service: string | null
    message: string | null
    code: string | number | null
  }>
}

export interface UploadedFileListResponse {
  count: number
  total: number
  totalIndexedLogs: number
  page: number
  limit: number
  pages: number
  files: UploadedFile[]
}

export interface UploadedFileListQuery {
  page?: number
  limit?: number
  search?: string
  status?: UploadedFile['status'] | 'all'
  from?: string
  to?: string
  sortBy?: 'filename' | 'uploadDate' | 'size' | 'status' | 'logCount'
  sortOrder?: 'asc' | 'desc'
}
