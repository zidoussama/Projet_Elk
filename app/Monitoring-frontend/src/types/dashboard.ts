export type DashboardNavItem = 'Dashboard' | 'Upload' | 'Files' | 'Search' | 'History' | 'Kibana' | 'metrics' | 'Settings'

export interface DashboardAppBarProps {
  activeItem?: DashboardNavItem
  userName?: string
  userRole?: string
  userImage?: string | null
}

export interface DashboardMetric {
  label: string
  value: string
  detail: string
  icon: 'grid' | 'activity' | 'warning' | 'folder'
  tone: 'blue' | 'teal' | 'red' | 'gold'
}

export interface DashboardStatsResponse {
  totalLogs: number
  logsToday: number
  errorLogs: number
  criticalLogs: number
  errorCriticalLogs: number
  importedFiles: number
  hourlyEvolution: Array<{ hour: string | null; count: number }>
  levelDistribution: Array<{ level: string; count: number }>
}

export type DashboardEvolutionInterval = 'hour' | 'month' | 'year'

export interface DashboardLevelSummary {
  level: string
  percent: number
  count: number
  color: string
}

export interface DashboardLogRecord {
  timestamp: string
  level: string
  service: string
  message: string
}

export interface DashboardSearchLog {
  id?: string
  index?: string
  level?: string
  service?: string
  message?: string
  timestamp?: string
  '@timestamp'?: string
}

export interface DashboardLogSearchResponse {
  page: number
  size: number
  total: number
  results: DashboardSearchLog[]
  services?: string[]
}

export interface LogSearchQuery {
  text?: string
  level?: string
  service?: string
  from?: string
  to?: string
  page?: number
  sort?: 'asc' | 'desc'
}
