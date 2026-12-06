import {
  BarChart3,
  ChevronRight,
  ChevronsRight,
  Clock3,
  Folder,
  LayoutDashboard,
  Search,
  Upload,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { currentAccountQuery, formatAccountRole } from '../../api/account'
import type { DashboardAppBarProps, DashboardNavItem } from '../../types/dashboard'
import './shell.css'

const navigation: { label: DashboardNavItem; href: string; icon: typeof LayoutDashboard }[] = [
  { label: 'Dashboard', href: '#dashboard', icon: LayoutDashboard },
  { label: 'Upload', href: '#upload', icon: Upload },
  { label: 'Files', href: '#files', icon: Folder },
  { label: 'Search', href: '#search', icon: Search },
  { label: 'History', href: '#history', icon: Clock3 },
  { label: 'Kibana', href: '#kibana', icon: ChevronsRight },
  { label: 'metrics', href: '#metrics', icon: BarChart3 },
]

function AppBar({
  activeItem = 'Dashboard',
  userName,
  userRole,
  userImage,
}: DashboardAppBarProps) {
  const { data: account } = useQuery(currentAccountQuery)
  const name = userName ?? account?.name
  const role = userRole ?? formatAccountRole(account?.role)
  const image = userImage === undefined ? account?.image : userImage
  const initials = name?.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toUpperCase()

  return (
    <header className="dashboard-appbar">
      <a className="dashboard-brand" href="#dashboard" aria-label="LogSight dashboard">
        <span className="dashboard-brand-mark"><BarChart3 size={17} strokeWidth={2.6} /></span>
        <span>LogSight</span>
      </a>

      <nav className="dashboard-nav" aria-label="Main navigation">
        {navigation.map(({ label, href, icon: Icon }) => (
          <a
            className={`dashboard-nav-link${label === activeItem ? ' is-active' : ''}`}
            href={href}
            key={label}
            aria-current={label === activeItem ? 'page' : undefined}
          >
            <Icon size={14} strokeWidth={1.8} />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <a
        className="dashboard-account"
        href="#settings"
        aria-label={name ? `Account settings for ${name}` : 'Account settings'}
        aria-current={activeItem === 'Settings' ? 'page' : undefined}
      >
        <div className="dashboard-avatar" aria-hidden="true">
          {image ? <img src={image} alt="" /> : initials || 'A'}
        </div>
        <div className="dashboard-account-copy">
          <span>{name || 'Account'}</span>
          {role && <small>{role}</small>}
        </div>
        <ChevronRight className="dashboard-account-chevron" size={14} aria-hidden="true" />
      </a>
    </header>
  )
}

export default AppBar
