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
  files: UploadedFile[]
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
