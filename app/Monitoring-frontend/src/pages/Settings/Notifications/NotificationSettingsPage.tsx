import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  getNotificationSettings,
  updateNotificationSettings,
} from '../../../api/notifications'
import type { NotificationSettings } from '../../../api/notifications'
import { currentAccountQuery, formatAccountRole } from '../../../api/account'
import AppBar from '../../components/appbar'
import Footer from '../../components/footer'
import SettingsSidebar from '../../components/SidBare'
import type { SettingsSection } from '../../components/SidBare'
import '../PersonalInfo/PIpage.css'
import './NotificationSettingsPage.css'

const preferenceOptions: Array<{
  key: keyof NotificationSettings
  title: string
  description: string
  recommended?: boolean
}> = [
  {
    key: 'criticalServiceAlerts',
    title: 'Critical service alerts',
    description: 'Receive immediate alerts for critical logs and service outages.',
    recommended: true,
  },
  {
    key: 'weeklyActivityDigest',
    title: 'Weekly activity digest',
    description: 'A weekly summary of log volume, errors, and uploads.',
  },
  {
    key: 'securityActivity',
    title: 'Security activity',
    description: 'Alerts for password changes, two-factor authentication, and security events.',
    recommended: true,
  },
]

export default function NotificationSettingsPage() {
  const accountQuery = useQuery(currentAccountQuery)
  const settingsQuery = useQuery({
    queryKey: ['notification-settings'],
    queryFn: getNotificationSettings,
    retry: false,
  })
  const [draft, setDraft] = useState<NotificationSettings>()
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string }>()
  const account = accountQuery.data

  function navigateToSection(section: SettingsSection) {
    if (section === 'personal-information') window.location.hash = '#settings'
    if (section === 'password-security') window.location.hash = '#password-security'
    if (section === 'active-sessions') window.location.hash = '#sessions'
  }

  async function savePreferences() {
    const preferences = draft ?? settingsQuery.data
    if (!preferences || isSaving) return

    setIsSaving(true)
    setFeedback(undefined)
    try {
      const saved = await updateNotificationSettings(preferences)
      setDraft(saved)
      setFeedback({ kind: 'success', message: 'Your notification preferences were saved.' })
    } catch {
      setFeedback({ kind: 'error', message: 'Unable to save your preferences. Please try again.' })
    } finally {
      setIsSaving(false)
    }
  }

  const isLoading = accountQuery.isPending || settingsQuery.isPending
  const hasError = accountQuery.isError || settingsQuery.isError
  const currentSettings = draft ?? settingsQuery.data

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
            activeSection="notifications"
            onSectionChange={navigateToSection}
          />

          <section className="account-settings-panel" aria-labelledby="notification-settings-heading">
            <header className="account-settings-panel-header">
              <div>
                <h2 id="notification-settings-heading">Notification preferences</h2>
                <p>
                  Choose which in-app alerts you receive in real time. Disabled alerts remain in your
                  history; turning a category back on applies to new notifications only.
                </p>
              </div>
            </header>

            {isLoading ? (
              <p className="notification-settings-message" role="status">Loading your preferences…</p>
            ) : hasError || !currentSettings ? (
              <div className="notification-settings-message">
                <p role="alert">Unable to load your notification preferences.</p>
                <button
                  type="button"
                  className="account-settings-button"
                  onClick={() => {
                    void accountQuery.refetch()
                    void settingsQuery.refetch()
                  }}
                >
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div className="notification-settings-options">
                  {preferenceOptions.map(({ key, title, description, recommended }) => {
                    const descriptionId = `notification-setting-${key}-description`
                    return (
                      <div className="notification-settings-row" key={key}>
                        <div className="notification-settings-copy">
                          <h3>{title}</h3>
                          <p id={descriptionId}>{description}</p>
                          {recommended && <span>Recommended</span>}
                        </div>
                        <button
                          className="notification-settings-switch"
                          type="button"
                          role="switch"
                          aria-checked={currentSettings[key]}
                          aria-label={title}
                          aria-describedby={descriptionId}
                          disabled={isSaving}
                          onClick={() => {
                            setDraft((current) => {
                              const values = current ?? currentSettings
                              return { ...values, [key]: !values[key] }
                            })
                            setFeedback(undefined)
                          }}
                        >
                          <span />
                        </button>
                      </div>
                    )
                  })}
                </div>
                <p className="notification-settings-note">
                  Weekly digests are not generated yet. This preference will be applied when digest delivery is added.
                </p>

                <div className="account-settings-actions">
                  {feedback && (
                    <p
                      className={feedback.kind === 'error' ? 'account-settings-error' : 'account-settings-success'}
                      role={feedback.kind === 'error' ? 'alert' : 'status'}
                    >
                      {feedback.message}
                    </p>
                  )}
                  <button
                    className="account-settings-button account-settings-save"
                    type="button"
                    disabled={isSaving}
                    onClick={() => void savePreferences()}
                  >
                    {isSaving ? 'Saving preferences…' : 'Save preferences'}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
