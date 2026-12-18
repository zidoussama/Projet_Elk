export type AppNavItem =
  | 'Dashboard'
  | 'Upload'
  | 'Files'
  | 'Search'
  | 'History'
  | 'Kibana'
  | 'metrics'
  | 'Users'
  | 'Settings'

export interface AppBarProps {
  activeItem?: AppNavItem
  userName?: string
  userRole?: string
  userImage?: string | null
}
