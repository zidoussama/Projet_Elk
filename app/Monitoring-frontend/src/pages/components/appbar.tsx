import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, KeyboardEvent } from 'react'
import {
  BarChart3,
  ChevronsRight,
  Clock3,
  Folder,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  Upload,
  Users,
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Cookies from 'js-cookie'
import { currentAccountQuery, formatAccountRole, signOutAccount } from '../../api/account'
import type { AppBarProps, AppNavItem } from './types'
import NotificationCenter from './notification'
import './shell.css'

const navigation: { label: AppNavItem; href: string; icon: typeof LayoutDashboard }[] = [
  { label: 'Dashboard', href: '#dashboard', icon: LayoutDashboard },
  { label: 'Upload', href: '#upload', icon: Upload },
  { label: 'Files', href: '#files', icon: Folder },
  { label: 'Search', href: '#search', icon: Search },
  { label: 'History', href: '#history', icon: Clock3 },
  { label: 'Kibana', href: '#kibana', icon: ChevronsRight },
  { label: 'Metrics', href: '#metrics', icon: BarChart3 },
]

function AppBar({
  activeItem = 'Dashboard',
  userName,
  userRole,
  userImage,
}: AppBarProps) {
  const { data: account } = useQuery(currentAccountQuery)
  const queryClient = useQueryClient()
  const accountActionsRef = useRef<HTMLDivElement>(null)
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const name = userName ?? account?.name
  const role = userRole ?? formatAccountRole(account?.role)
  const image = userImage === undefined ? account?.image : userImage
  const isPasswordChangeRequired = account?.mustChangePassword === true
  const visibleNavigation = isPasswordChangeRequired
    ? []
    : account?.role === 'admin' || account?.role === 'superadmin'
      ? [...navigation, { label: 'Users' as const, href: '#admin-users', icon: Users }]
      : navigation
  const initials = name?.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toUpperCase()

  useEffect(() => {
    function closeOnOutsideClick(event: globalThis.MouseEvent) {
      if (event.target instanceof Node && !accountActionsRef.current?.contains(event.target)) {
        setIsProfileMenuOpen(false)
        setSignOutError('')
      }
    }

    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false)
        setSignOutError('')
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  function closeMenu() {
    setIsProfileMenuOpen(false)
    setSignOutError('')
  }

  async function handleSignOut(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation()
    setIsSigningOut(true)
    setSignOutError('')

    try {
      await signOutAccount()
      Cookies.remove('sessionActive')
      queryClient.clear()
      window.location.hash = '#login'
    } catch (error) {
      setSignOutError(
        error instanceof Error ? `Unable to sign out: ${error.message}` : 'Unable to sign out. Please try again.',
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  function handleProfileMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      setIsProfileMenuOpen(false)
      setSignOutError('')
    }
  }

  return (
    <header className="dashboard-appbar">
      <a className="dashboard-brand" href="#dashboard" aria-label="LogSight dashboard">
        <span className="dashboard-brand-mark"><BarChart3 size={17} strokeWidth={2.6} /></span>
        <span>LogSight</span>
      </a>

      <nav className="dashboard-nav" aria-label="Main navigation">
        {visibleNavigation.map(({ label, href, icon: Icon }) => (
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

      <div className="dashboard-account-actions" ref={accountActionsRef} onKeyDown={handleProfileMenuKeyDown}>
        {!isPasswordChangeRequired && <NotificationCenter />}
        <button
          className="dashboard-account"
          type="button"
          aria-label={name ? `Open profile menu for ${name}` : 'Open profile menu'}
          aria-expanded={isProfileMenuOpen}
          aria-haspopup="menu"
          aria-controls="dashboard-profile-menu"
          onClick={() => {
            setIsProfileMenuOpen((open) => !open)
            setSignOutError('')
          }}
        >
          <div className="dashboard-avatar" aria-hidden="true">
            {image ? <img src={image} alt="" /> : initials || 'A'}
          </div>
          <div className="dashboard-account-copy">
            <span>{name || 'Account'}</span>
            {role && <small>{role}</small>}
          </div>
        </button>
        {isProfileMenuOpen && (
          <div className="dashboard-profile-menu" id="dashboard-profile-menu" role="menu" aria-label="Profile menu">
            <div className="dashboard-profile-summary">
              <div className="dashboard-avatar dashboard-profile-avatar" aria-hidden="true">
                {image ? <img src={image} alt="" /> : initials || 'A'}
              </div>
              <div className="dashboard-profile-identity">
                <strong>{name || 'Account'}</strong>
                {account?.email && <span>{account.email}</span>}
              </div>
            </div>
            <div className="dashboard-profile-actions">
              {!isPasswordChangeRequired && (
                <a className="dashboard-profile-menu-item" href="#settings" role="menuitem" onClick={closeMenu}>
                  <Settings size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span className="dashboard-profile-menu-copy">
                    <strong>Account settings</strong>
                    <small>Profile, security and preferences</small>
                  </span>
                  <ChevronsRight className="dashboard-profile-menu-chevron" size={16} aria-hidden="true" />
                </a>
              )}
              <button
                className="dashboard-profile-menu-item dashboard-signout-item"
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                disabled={isSigningOut}
              >
                <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
                <span className="dashboard-profile-menu-copy">
                  <strong>{isSigningOut ? 'Signing out…' : 'Sign out'}</strong>
                  <small>End your current session</small>
                </span>
              </button>
              {signOutError && <p className="dashboard-profile-error" role="alert">{signOutError}</p>}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

export default AppBar
