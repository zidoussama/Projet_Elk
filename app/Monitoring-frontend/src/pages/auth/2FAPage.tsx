import { useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import axios from 'axios'
import { ShieldCheck, X } from 'lucide-react'
import { verifyTwoFactorCode } from '../../api/account'
import './2FAPage.css'

type Props = {
  onCancel: () => void
  onVerified: () => void
}

function getVerificationError(error: unknown) {
  if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
    return error.response?.data.message
      ?? error.response?.data.error
      ?? 'That code could not be verified. Check your authenticator app and try again.'
  }

  return error instanceof Error
    ? error.message
    : 'That code could not be verified. Check your authenticator app and try again.'
}

export default function TwoFactorVerificationDialog({ onCancel, onVerified }: Props) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget && !isSubmitting) {
      onCancel()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.')
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      await verifyTwoFactorCode(code)
      onVerified()
    } catch (verificationError) {
      setError(getVerificationError(verificationError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="login-2fa-backdrop"
      onMouseDown={handleBackdropClick}
    >
      <section
        className="login-2fa-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-2fa-title"
        aria-describedby="login-2fa-description"
      >
        <button
          className="login-2fa-close"
          type="button"
          aria-label="Back to sign in"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          <X size={18} />
        </button>

        <div className="login-2fa-icon" aria-hidden="true">
          <ShieldCheck size={23} />
        </div>
        <h2 id="login-2fa-title">Verify it’s you</h2>
        <p id="login-2fa-description">
          Enter the 6-digit code from your authenticator app to finish signing in.
        </p>

        <form className="login-2fa-form" onSubmit={handleSubmit}>
          <label htmlFor="login-2fa-code">Authenticator code</label>
          <input
            ref={inputRef}
            id="login-2fa-code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              setError('')
            }}
            disabled={isSubmitting}
            required
          />

          {error && <p className="login-2fa-error" role="alert">{error}</p>}

          <button
            className="login-2fa-submit"
            type="submit"
            disabled={isSubmitting || code.length !== 6}
          >
            {isSubmitting ? 'Verifying…' : 'Verify and sign in'}
          </button>
        </form>

        <button
          className="login-2fa-cancel"
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Back to sign in
        </button>
      </section>
    </div>
  )
}