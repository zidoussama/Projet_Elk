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

export interface UploadPreviewResponse {
  filename: string
  type: LogFileFormat
  size: number
  lineCount: number
  preview: string[]
  validation: {
    valid: boolean
    message: string
  }
}

export interface UploadResponse {
  message: string
  file: UploadedFile
}
