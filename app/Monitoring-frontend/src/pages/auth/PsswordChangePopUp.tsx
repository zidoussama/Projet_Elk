import { useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { changeAccountPassword } from '../../api/account'
import './PsswordChangePopUp.css'

type Props = {
  currentPassword: string
  expiresAt?: string | null
  onChanged: () => void
  onRequestPasswordRecovery: () => void
}

type PasswordRequirement = {
  label: string
  valid: boolean
}

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string; code?: string }>(error)) {
    if (error.response?.data.code === 'TEMPORARY_PASSWORD_EXPIRED') {
      return 'Your temporary password has expired. Use password recovery to continue.'
    }
    if (error.response?.data.code === 'PASSWORD_POLICY_VIOLATION') {
      return 'Use at least 12 characters with a letter, a number, and a special character.'
    }
    return error.response?.data.message ?? 'Unable to update your password. Please try again.'
  }

  return error instanceof Error ? error.message : 'Unable to update your password. Please try again.'
}

export default function PsswordChangePopUp({
  currentPassword,
  expiresAt,
  onChanged,
  onRequestPasswordRecovery,
}: Props) {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isExpired, setIsExpired] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const requirements: PasswordRequirement[] = [
    { label: 'At least 12 characters', valid: newPassword.length >= 12 },
    { label: 'At least one letter', valid: /[a-z]/i.test(newPassword) },
    { label: 'At least one number', valid: /\d/.test(newPassword) },
    { label: 'At least one special character', valid: /[^a-z\d]/i.test(newPassword) },
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      setIsExpired(true)
      setError('Your temporary password has expired. Use password recovery to continue.')
      return
    }
    if (requirements.some(({ valid }) => !valid)) {
      setError('Use at least 12 characters with a letter, a number, and a special character.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    if (!currentPassword || newPassword === currentPassword) {
      setError('Choose a new password different from your temporary password.')
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      await changeAccountPassword(currentPassword, newPassword)
      onChanged()
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      if (axios.isAxiosError<{ code?: string }>(submitError) &&
          submitError.response?.data.code === 'TEMPORARY_PASSWORD_EXPIRED') {
        setIsExpired(true)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="password-change-backdrop">
      <section
        className="password-change-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-change-title"
        aria-describedby="password-change-description"
      >
        <div className="password-change-eyebrow">FIRST SIGN-IN SECURITY</div>
        <h2 id="password-change-title">Create your password</h2>
        <p id="password-change-description">
          You signed in with a temporary password. Choose a strong password before continuing to LogSight.
        </p>

        <form className="password-change-form" onSubmit={handleSubmit}>
          <label htmlFor="first-login-new-password">New password</label>
          <input
            id="first-login-new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            minLength={12}
            required
            autoFocus
            disabled={isSubmitting || isExpired}
          />

          <label htmlFor="first-login-confirm-password">Confirm new password</label>
          <input
            id="first-login-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            minLength={12}
            required
            disabled={isSubmitting || isExpired}
          />

          <ul className="password-change-requirements" aria-label="Password requirements">
            {requirements.map(({ label, valid }) => (
              <li className={valid ? 'is-valid' : ''} key={label}>{label}</li>
            ))}
          </ul>

          {error && <p className="password-change-error" role="alert">{error}</p>}

          {!isExpired && (
            <button type="submit" disabled={isSubmitting || !currentPassword}>
              {isSubmitting ? 'Updating password…' : 'Set password and continue'}
            </button>
          )}
          {isExpired && (
            <button type="button" onClick={onRequestPasswordRecovery}>
              Use password recovery
            </button>
          )}
        </form>
      </section>
    </div>
  )
}