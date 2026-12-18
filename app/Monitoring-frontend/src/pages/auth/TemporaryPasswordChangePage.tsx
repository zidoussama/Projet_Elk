import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import Cookies from 'js-cookie'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { changeAccountPassword, currentAccountQuery, signOutAccount } from '../../api/account'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import './TemporaryPasswordChangePage.css'

type Feedback = { kind: 'success' | 'error'; message: string }

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string; code?: string }>(error)) {
    if (error.response?.data.code === 'PASSWORD_POLICY_VIOLATION') {
      return 'Use at least 12 characters with a letter, a number, and a special character.'
    }
    return error.response?.data.message ?? 'Unable to update your password. Check your temporary password and try again.'
  }

  return error instanceof Error ? error.message : 'Unable to update your password. Please try again.'
}

export default function TemporaryPasswordChangePage() {
  const accountQuery = useQuery(currentAccountQuery)
  const queryClient = useQueryClient()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [feedback, setFeedback] = useState<Feedback>()
  const [isSaving, setIsSaving] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [expiredTimestamp, setExpiredTimestamp] = useState<number>()

  const expiresAt = accountQuery.data?.temporaryPasswordExpiresAt
    ? new Date(accountQuery.data.temporaryPasswordExpiresAt)
    : null
  const expirationTimestamp = expiresAt?.getTime()
  const isExpired = expirationTimestamp !== undefined && expiredTimestamp === expirationTimestamp

  useEffect(() => {
    if (expirationTimestamp === undefined) return

    const remainingTime = Math.max(0, expirationTimestamp - Date.now())
    const timeout = window.setTimeout(() => setExpiredTimestamp(expirationTimestamp), remainingTime)
    return () => window.clearTimeout(timeout)
  }, [expirationTimestamp])

  const requirements = [
    { label: '12+ characters', valid: newPassword.length >= 12 },
    { label: 'One letter', valid: /[a-z]/i.test(newPassword) },
    { label: 'One number', valid: /\d/.test(newPassword) },
    { label: 'One special character', valid: /[^a-z\d]/i.test(newPassword) },
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || isExpired) return

    if (requirements.some(({ valid }) => !valid)) {
      setFeedback({ kind: 'error', message: 'Use at least 12 characters with letters, numbers and a special character.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', message: 'The new passwords do not match.' })
      return
    }
    if (newPassword === currentPassword) {
      setFeedback({ kind: 'error', message: 'Choose a password different from your temporary password.' })
      return
    }

    setFeedback(undefined)
    setIsSaving(true)
    try {
      await changeAccountPassword(currentPassword, newPassword)
      await queryClient.invalidateQueries({ queryKey: currentAccountQuery.queryKey })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      window.location.hash = '#dashboard'
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true)
    try {
      await signOutAccount()
      Cookies.remove('sessionActive')
      queryClient.clear()
      window.location.hash = '#login'
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) })
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="temporary-password-page">
      <AppBar />
      <main className="temporary-password-main">
        <section className="temporary-password-card" aria-labelledby="temporary-password-title">
          <div className="temporary-password-eyebrow">ACCOUNT SECURITY</div>
          <h1 id="temporary-password-title">Choose your password</h1>
          <p>
            This account was created with a temporary password. Set a new password before continuing to LogSight.
          </p>

          {accountQuery.isPending && <p role="status">Checking your account…</p>}
          {accountQuery.isError && <p className="temporary-password-error" role="alert">Unable to verify your account. Try again shortly.</p>}

          {isExpired ? (
            <div className="temporary-password-expired" role="alert">
              <strong>Your temporary password has expired.</strong>
              <p>Sign out, then use “Forgot password?” on the sign-in page to request a secure reset link.</p>
            </div>
          ) : !accountQuery.isPending && !accountQuery.isError && (
            <form className="temporary-password-form" onSubmit={handleSubmit}>
              <label>
                Temporary password
                <input
                  type="password"
                  name="currentPassword"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </label>
              <ul className="temporary-password-requirements" aria-label="Password requirements">
                {requirements.map(({ label, valid }) => (
                  <li className={valid ? 'is-valid' : ''} key={label}>{label}</li>
                ))}
              </ul>
              {feedback && (
                <p className={`temporary-password-feedback is-${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>
                  {feedback.message}
                </p>
              )}
              <button type="submit" disabled={isSaving}>
                {isSaving ? 'Updating password…' : 'Set password and continue'}
              </button>
            </form>
          )}

          {isExpired && feedback && <p className="temporary-password-error" role="alert">{feedback.message}</p>}
          <button className="temporary-password-signout" type="button" onClick={handleSignOut} disabled={isSigningOut}>
            {isSigningOut ? 'Signing out…' : 'Sign out'}
          </button>
        </section>
      </main>
      <Footer />
    </div>
  )
}
