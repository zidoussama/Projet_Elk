import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Monitor, Smartphone, Tablet } from 'lucide-react'
import {
  activeSessionsQuery,
  currentAuthSessionQuery,
  formatAccountRole,
  revokeAccountSession,
  revokeOtherAccountSessions,
} from '../../../api/account'
import type { AuthSession } from '../../../api/account'
import AppBar from '../../components/appbar'
import Footer from '../../components/footer'
import SettingsSidebar from '../../components/SidBare'
import type { SettingsSection } from '../../components/SidBare'
import '../PersonalInfo/PIpage.css'
import './SessionPage.css'

const disabledSections: SettingsSection[] = ['notifications']

type DeviceInfo = {
  label: string
  details: string
  icon: typeof Monitor
}

function getDeviceInfo(userAgent?: string | null): DeviceInfo {
  const agent = userAgent ?? ''
  const browser = agent.match(/Edg\/([\d.]+)/)
    ? `Edge ${agent.match(/Edg\/([\d.]+)/)?.[1]}`
    : agent.match(/Firefox\/([\d.]+)/)
      ? `Firefox ${agent.match(/Firefox\/([\d.]+)/)?.[1]}`
      : agent.match(/Chrome\/([\d.]+)/)
        ? `Chrome ${agent.match(/Chrome\/([\d.]+)/)?.[1]}`
        : agent.match(/Version\/([\d.]+).*Safari/)
          ? `Safari ${agent.match(/Version\/([\d.]+).*Safari/)?.[1]}`
          : agent
            ? 'Unknown browser'
            : 'Browser unavailable'

  const operatingSystem = /iPhone|iPad|iPod/i.test(agent)
    ? 'iOS'
    : /Android/i.test(agent)
      ? 'Android'
      : /Windows/i.test(agent)
        ? 'Windows'
        : /Mac OS X|macOS/i.test(agent)
          ? 'macOS'
          : /Linux/i.test(agent)
            ? 'Linux'
            : agent
              ? 'Unknown OS'
              : 'OS unavailable'

  const isTablet = /iPad|Tablet/i.test(agent)
  const isMobile = !isTablet && /Mobi|iPhone|Android/i.test(agent)
  const icon = isTablet ? Tablet : isMobile ? Smartphone : Monitor

  return {
    label: isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'Desktop',
    details: `${browser} · ${operatingSystem}`,
    icon,
  }
}

function formatLastActive(session: AuthSession, isCurrent: boolean) {
  if (isCurrent) return 'Active now'

  const lastActive = new Date(session.updatedAt).getTime()
  if (!Number.isFinite(lastActive)) return 'Activity unavailable'

  const elapsed = Math.max(0, Date.now() - lastActive)
  const minutes = Math.floor(elapsed / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  if (hours < 48) return 'Yesterday'

  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(lastActive)
}

export default function SessionPage() {
  const queryClient = useQueryClient()
  const currentSessionQuery = useQuery(currentAuthSessionQuery)
  const sessionsQuery = useQuery(activeSessionsQuery)
  const [revokingToken, setRevokingToken] = useState<string>()
  const [isSigningOutOtherSessions, setIsSigningOutOtherSessions] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string }>()

  const currentSession = currentSessionQuery.data?.session
  const sessions = sessionsQuery.data ?? []
  const otherSessions = currentSession
    ? sessions.filter((session) => session.token !== currentSession.token)
    : []
  const orderedSessions = [...sessions].sort((left, right) => {
    const leftIsCurrent = left.token === currentSession?.token
    const rightIsCurrent = right.token === currentSession?.token
    if (leftIsCurrent !== rightIsCurrent) return leftIsCurrent ? -1 : 1
    return Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  })
  const isLoading = currentSessionQuery.isPending || sessionsQuery.isPending
  const hasError = currentSessionQuery.isError || sessionsQuery.isError

  async function handleRevokeSession(session: AuthSession) {
    setFeedback(undefined)
    setRevokingToken(session.token)

    try {
      await revokeAccountSession(session.token)
      await queryClient.invalidateQueries({ queryKey: activeSessionsQuery.queryKey })
      setFeedback({ kind: 'success', message: 'Session revoked.' })
    } catch {
      setFeedback({ kind: 'error', message: 'Unable to revoke this session. Please try again.' })
    } finally {
      setRevokingToken(undefined)
    }
  }

  async function handleRevokeOtherSessions() {
    setFeedback(undefined)
    setIsSigningOutOtherSessions(true)

    try {
      await revokeOtherAccountSessions()
      await queryClient.invalidateQueries({ queryKey: activeSessionsQuery.queryKey })
      setFeedback({ kind: 'success', message: 'You signed out of your other sessions.' })
    } catch {
      setFeedback({ kind: 'error', message: 'Unable to sign out of your other sessions. Please try again.' })
    } finally {
      setIsSigningOutOtherSessions(false)
    }
  }

  const account = currentSessionQuery.data?.user

  return (
    <div className="account-settings-page">
      <AppBar activeItem="Settings" />
      <main className="account-settings-main">
        <header className="account-settings-heading">
          <h1>Account settings</h1>
          <p>Manage your personal information, security, and LogSight preferences.</p>
        </header>

        <div className="account-settings-layout">
          <SettingsSidebar
            userName={account?.name || 'Account'}
            userRole={formatAccountRole(account?.role)}
            userImage={account?.image}
            activeSection="active-sessions"
            disabledSections={disabledSections}
            onSectionChange={(section) => {
              if (section === 'personal-information') window.location.hash = '#settings'
              if (section === 'password-security') window.location.hash = '#password-security'
            }}
          />

          <section className="account-settings-panel" aria-labelledby="active-sessions-heading">
            <header className="account-settings-panel-header active-sessions-panel-header">
              <div>
                <h2 id="active-sessions-heading">Active sessions</h2>
                <p>Review the devices currently signed into your LogSight account.</p>
              </div>
              <button
                className="account-settings-button active-sessions-revoke-all"
                type="button"
                disabled={isLoading || hasError || !currentSession || otherSessions.length === 0 || isSigningOutOtherSessions}
                onClick={() => void handleRevokeOtherSessions()}
              >
                {isSigningOutOtherSessions ? 'Signing out…' : 'Sign out other sessions'}
              </button>
            </header>

            {feedback && (
              <p
                className={`active-sessions-feedback ${feedback.kind === 'error' ? 'is-error' : ''}`}
                role={feedback.kind === 'error' ? 'alert' : 'status'}
              >
                {feedback.message}
              </p>
            )}

            {isLoading ? (
              <p className="active-sessions-message" role="status">Loading active sessions…</p>
            ) : hasError ? (
              <div className="active-sessions-message">
                <p role="alert">Unable to load sessions. You may need to sign in again to view your active sessions.</p>
                <button
                  type="button"
                  className="account-settings-button"
                  onClick={() => {
                    void currentSessionQuery.refetch()
                    void sessionsQuery.refetch()
                  }}
                >
                  Try again
                </button>
              </div>
            ) : !currentSession ? (
              <p className="active-sessions-message" role="alert">Your session has ended. Sign in again to manage active sessions.</p>
            ) : sessions.length === 0 ? (
              <p className="active-sessions-message">No active sessions found.</p>
            ) : (
              <ul className="active-sessions-list">
                {orderedSessions.map((session) => {
                  const isCurrent = session.token === currentSession.token
                  const device = getDeviceInfo(session.userAgent)
                  const DeviceIcon = device.icon

                  return (
                    <li className="active-session-row" key={session.id}>
                      <span className="active-session-icon" aria-hidden="true">
                        <DeviceIcon size={20} strokeWidth={1.8} />
                      </span>
                      <div className="active-session-details">
                        <div className="active-session-title">
                          <strong>{isCurrent ? 'Current session' : device.label}</strong>
                          {isCurrent && <span className="active-session-current-badge">This device</span>}
                        </div>
                        <p>{device.details}</p>
                        <p>{session.ipAddress ? `IP address · ${session.ipAddress}` : 'IP address unavailable'}</p>
                      </div>
                      <div className="active-session-actions">
                        <span className="active-session-time">{formatLastActive(session, isCurrent)}</span>
                        {!isCurrent && (
                          <button
                            className="active-session-revoke"
                            type="button"
                            disabled={revokingToken === session.token || isSigningOutOtherSessions}
                            onClick={() => void handleRevokeSession(session)}
                          >
                            {revokingToken === session.token ? 'Revoking…' : 'Revoke'}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}