import type { LogFileFormat, UploadedFile } from '../files/types'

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
