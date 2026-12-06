import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Copy, X } from 'lucide-react'
import QRCode from 'qrcode'
import {
  beginTwoFactorSetup,
  disableTwoFactor,
  verifyTwoFactorCode,
} from '../../../api/account'
import './2fa.css'

type Props = {
  mode: 'setup' | 'disable'
  onClose: () => void
  onEnabled: () => void
  onDisabled: () => void
}

type SetupStep = 'password' | 'scan' | 'complete'

export default function TwoFactorDialog({ mode, onClose, onEnabled, onDisabled }: Props) {
  const [step, setStep] = useState<SetupStep>('password')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [qrCode, setQrCode] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [error, setError] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const mustSaveRecoveryCodes = mode === 'setup' && step === 'complete'

  useEffect(() => {
    if (!totpURI) return

    let isActive = true
    QRCode.toDataURL(totpURI, { errorCorrectionLevel: 'M', margin: 2, width: 220 })
      .then((dataUrl) => {
        if (isActive) setQrCode(dataUrl)
      })
      .catch(() => {
        if (isActive) setError('Unable to generate the QR code. Close this window and try again.')
      })

    return () => {
      isActive = false
    }
  }, [totpURI])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting && !mustSaveRecoveryCodes) onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, mustSaveRecoveryCodes, onClose])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setError('')
    setIsSubmitting(true)

    try {
      if (mode === 'disable') {
        if (!password) {
          setError('Enter your current password.')
          return
        }

        await disableTwoFactor(password)
        onDisabled()
        return
      }

      if (step === 'password') {
        if (!password) {
          setError('Enter your current password.')
          return
        }

        const setup = await beginTwoFactorSetup(password)
        setTotpURI(setup.totpURI)
        setBackupCodes(setup.backupCodes)
        setPassword('')
        setStep('scan')
        return
      }

      if (step === 'scan') {
        if (!/^\d{6}$/.test(code)) {
          setError('Enter the 6-digit code from your authenticator app.')
          return
        }

        await verifyTwoFactorCode(code)
        setStep('complete')
      }
    } catch {
      setError(
        mode === 'disable'
          ? 'Unable to disable two-factor authentication. Check your password and try again.'
          : step === 'password'
            ? 'Unable to start setup. Check your password and try again.'
            : 'That code could not be verified. Check it in your authenticator app and try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function copyBackupCodes() {
    try {
      await navigator.clipboard.writeText(backupCodes.join('\n'))
      setCopyMessage('Recovery codes copied.')
    } catch {
      setCopyMessage('Copy failed. Save the codes manually.')
    }
  }

  const title = mode === 'disable'
    ? 'Disable two-factor authentication'
    : step === 'complete'
      ? 'Two-factor authentication enabled'
      : 'Set up two-factor authentication'

  return (
    <div
      className="two-factor-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting && !mustSaveRecoveryCodes) onClose()
      }}
    >
      <section
        className="two-factor-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="two-factor-dialog-title"
      >
        {!mustSaveRecoveryCodes && (
          <button
            className="two-factor-dialog-close"
            type="button"
            aria-label="Close dialog"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        )}

        <header className="two-factor-dialog-header">
          <span className="two-factor-dialog-icon" aria-hidden="true">
            <Check size={19} />
          </span>
          <h2 id="two-factor-dialog-title">{title}</h2>
        </header>

        {mode === 'disable' ? (
          <form onSubmit={handleSubmit}>
            <p className="two-factor-dialog-description">
              Enter your current password to turn off two-factor authentication.
            </p>
            <label className="two-factor-dialog-field">
              Current password
              <input
                type="password"
                name="disablePassword"
                autoComplete="current-password"
                required
                autoFocus
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error && <p className="two-factor-dialog-error" role="alert">{error}</p>}
            <div className="two-factor-dialog-actions">
              <button className="two-factor-dialog-secondary" type="button" disabled={isSubmitting} onClick={onClose}>
                Cancel
              </button>
              <button className="two-factor-dialog-danger" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Disabling…' : 'Disable 2FA'}
              </button>
            </div>
          </form>
        ) : step === 'complete' ? (
          <div>
            <p className="two-factor-dialog-description">
              Two-factor authentication is on. Save these recovery codes somewhere safe; each can only be used once.
            </p>
            <ul className="two-factor-backup-codes" aria-label="Recovery codes">
              {backupCodes.map((backupCode) => <li key={backupCode}>{backupCode}</li>)}
            </ul>
            <div className="two-factor-copy-row">
              <button className="two-factor-dialog-secondary" type="button" onClick={() => void copyBackupCodes()}>
                <Copy size={15} />
                Copy recovery codes
              </button>
              {copyMessage && <span role="status">{copyMessage}</span>}
            </div>
            <div className="two-factor-dialog-actions">
              <button
                className="two-factor-dialog-primary"
                type="button"
                onClick={() => {
                  onEnabled()
                }}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {step === 'password' ? (
              <>
                <p className="two-factor-dialog-description">
                  Confirm your password to generate a QR code for your authenticator app.
                </p>
                <label className="two-factor-dialog-field">
                  Current password
                  <input
                    type="password"
                    name="setupPassword"
                    autoComplete="current-password"
                    required
                    autoFocus
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                {error && <p className="two-factor-dialog-error" role="alert">{error}</p>}
                <div className="two-factor-dialog-actions">
                  <button className="two-factor-dialog-secondary" type="button" disabled={isSubmitting} onClick={onClose}>
                    Cancel
                  </button>
                  <button className="two-factor-dialog-primary" type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Preparing…' : 'Continue'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="two-factor-dialog-description">
                  Scan this QR code with your authenticator app, then enter the 6-digit code it displays.
                </p>
                <div className="two-factor-qr">
                  {qrCode
                    ? <img src={qrCode} alt="Two-factor setup QR code" />
                    : <span role="status">Preparing QR code…</span>}
                </div>
                <label className="two-factor-dialog-field">
                  Authenticator code
                  <input
                    type="text"
                    name="authenticatorCode"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </label>
                {error && <p className="two-factor-dialog-error" role="alert">{error}</p>}
                <div className="two-factor-dialog-actions">
                  <button className="two-factor-dialog-secondary" type="button" disabled={isSubmitting} onClick={onClose}>
                    Cancel
                  </button>
                  <button className="two-factor-dialog-primary" type="submit" disabled={isSubmitting || !qrCode}>
                    {isSubmitting ? 'Verifying…' : 'Confirm and enable'}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </section>
    </div>
  )
}