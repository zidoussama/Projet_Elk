import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ShieldCheck } from 'lucide-react'
import { changeAccountPassword, currentAccountQuery, formatAccountRole } from '../../../api/account'
import AppBar from '../../components/appbar'
import Footer from '../../components/footer'
import SettingsSidebar from '../../components/SidBare'
import type { SettingsSection } from '../../components/SidBare'
import TwoFactorDialog from './2fa'
import '../PersonalInfo/PIpage.css'
import './PasPage.css'

const disabledSections: SettingsSection[] = ['notifications']

type Feedback = { kind: 'success' | 'error'; message: string }

export default function PasswordSecurityPage() {
  const accountQuery = useQuery(currentAccountQuery)
  const queryClient = useQueryClient()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>()
  const [twoFactorDialog, setTwoFactorDialog] = useState<'setup' | 'disable'>()

  const requirements = [
    { label: '12+ characters', valid: newPassword.length >= 12 },
    { label: 'One letter', valid: /[a-z]/i.test(newPassword) },
    { label: 'One number', valid: /\d/.test(newPassword) },
    { label: 'One special character', valid: /[^a-z\d]/i.test(newPassword) },
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return

    if (!currentPassword) {
      setFeedback({ kind: 'error', message: 'Enter your current password.' })
      return
    }

    if (requirements.some(({ valid }) => !valid)) {
      setFeedback({ kind: 'error', message: 'Use at least 12 characters with letters, numbers and a special character.' })
      return
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', message: 'The new passwords do not match.' })
      return
    }

    if (newPassword === currentPassword) {
      setFeedback({ kind: 'error', message: 'Choose a password different from your current password.' })
      return
    }

    setFeedback(undefined)
    setIsSaving(true)

    try {
      await changeAccountPassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setFeedback({ kind: 'success', message: 'Your password was updated.' })
    } catch {
      setFeedback({ kind: 'error', message: 'Unable to update your password. Check your current password and try again.' })
    } finally {
      setIsSaving(false)
    }
  }

  const account = accountQuery.data
  const twoFactorStatus = accountQuery.isPending
    ? 'Checking status…'
    : accountQuery.isError
      ? 'Status unavailable'
      : account?.twoFactorEnabled
        ? 'ENABLED'
        : 'NOT ENABLED'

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
            activeSection="password-security"
            disabledSections={disabledSections}
            onSectionChange={(section) => {
              if (section === 'personal-information') window.location.hash = '#settings'
              if (section === 'active-sessions') window.location.hash = '#sessions'
            }}
          />

          <div className="password-security-content">
            <section className="account-settings-panel" aria-labelledby="change-password-heading">
              <header className="account-settings-panel-header">
                <div>
                  <h2 id="change-password-heading">Change password</h2>
                  <p>Use at least 12 characters with a mix of letters, numbers and symbols.</p>
                </div>
              </header>

              <form onSubmit={handleSubmit}>
                <div className="password-security-body">
                  <div className="password-security-fields">
                    <label>
                      Current password
                      <input
                        type="password"
                        name="currentPassword"
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        onChange={(event) => setCurrentPassword(event.target.value)}
                      />
                    </label>
                    <label>
                      New password
                      <input
                        type="password"
                        name="newPassword"
                        autoComplete="new-password"
                        required
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                      />
                    </label>
                    <label>
                      Confirm new password
                      <input
                        type="password"
                        name="confirmPassword"
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                    </label>

                    <ul className="password-security-requirements" aria-label="Password requirements">
                      {requirements.map(({ label, valid }) => (
                        <li className={valid ? 'is-valid' : ''} key={label}>
                          <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                          <span>{label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="account-settings-actions">
                  {feedback && (
                    <p
                      className={feedback.kind === 'error' ? 'account-settings-error' : 'account-settings-success'}
                      role={feedback.kind === 'error' ? 'alert' : 'status'}
                    >
                      {feedback.message}
                    </p>
                  )}
                  <button className="account-settings-button account-settings-save" type="submit" disabled={isSaving}>
                    {isSaving ? 'Updating password…' : 'Update password'}
                  </button>
                </div>
              </form>
            </section>

            <section className="two-factor-card" aria-labelledby="two-factor-heading">
              <div className="two-factor-icon" aria-hidden="true">
                <ShieldCheck size={22} strokeWidth={1.9} />
              </div>
              <div className="two-factor-copy">
                <h2 id="two-factor-heading">Two-factor authentication</h2>
                <p>Add an extra layer of security using an authenticator application.</p>
                <span className={`two-factor-status${account?.twoFactorEnabled ? ' is-enabled' : ''}`}>
                  {twoFactorStatus}
                </span>
              </div>
              <button
                className={`account-settings-button account-settings-save two-factor-action${account?.twoFactorEnabled ? ' is-danger' : ''}`}
                type="button"
                disabled={!account || accountQuery.isPending || accountQuery.isError}
                onClick={() => setTwoFactorDialog(account?.twoFactorEnabled ? 'disable' : 'setup')}
              >
                {account?.twoFactorEnabled ? 'Disable 2FA' : 'Set up 2FA'}
              </button>
            </section>
          </div>
        </div>
      </main>
      <Footer />
      {twoFactorDialog && (
        <TwoFactorDialog
          mode={twoFactorDialog}
          onClose={() => setTwoFactorDialog(undefined)}
          onEnabled={() => {
            queryClient.setQueryData(currentAccountQuery.queryKey, (currentAccount) =>
              currentAccount ? { ...currentAccount, twoFactorEnabled: true } : currentAccount,
            )
            setTwoFactorDialog(undefined)
          }}
          onDisabled={() => {
            queryClient.setQueryData(currentAccountQuery.queryKey, (currentAccount) =>
              currentAccount ? { ...currentAccount, twoFactorEnabled: false } : currentAccount,
            )
            setTwoFactorDialog(undefined)
          }}
        />
      )}
    </div>
  )
}