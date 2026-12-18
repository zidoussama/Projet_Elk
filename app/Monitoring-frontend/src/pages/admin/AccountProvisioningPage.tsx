import { useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { Copy, ShieldPlus, UserPlus } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import {
  currentAccountQuery,
  getAssignableAccountRoles,
  provisionAccount,
  reissueTemporaryPassword,
} from '../../api/account'
import type { AssignableUserRole, TemporaryCredentialResponse } from '../../api/account'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import '../Settings/PersonalInfo/PIpage.css'
import './AccountProvisioningPage.css'

type Feedback = { kind: 'success' | 'error'; message: string }

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data.message ?? 'The account request could not be completed.'
  }
  return error instanceof Error ? error.message : 'The account request could not be completed.'
}

export default function AccountProvisioningPage() {
  const accountQuery = useQuery(currentAccountQuery)
  const rolesQuery = useQuery({
    queryKey: ['assignable-account-roles'],
    queryFn: getAssignableAccountRoles,
    retry: false,
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AssignableUserRole>('analyst')
  const [resetEmail, setResetEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [credential, setCredential] = useState<TemporaryCredentialResponse>()
  const [feedback, setFeedback] = useState<Feedback>()
  const [copied, setCopied] = useState(false)

  const allowedRoles = rolesQuery.data?.roles ?? []
  const isAdministrator = accountQuery.data?.role === 'admin' || accountQuery.data?.role === 'superadmin'
  const selectedRole = allowedRoles.includes(role) ? role : allowedRoles[0] ?? 'analyst'

  function showCredential(result: TemporaryCredentialResponse, message: string) {
    setCredential(result)
    setCopied(false)
    setFeedback({ kind: 'success', message })
  }

  async function handleCreateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setFeedback(undefined)
    setCredential(undefined)
    setIsSubmitting(true)
    try {
      const result = await provisionAccount({ email, role: selectedRole })
      showCredential(result, 'Account created. Deliver the temporary credential through an approved secure channel.')
      setEmail('')
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleReissue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    setFeedback(undefined)
    setCredential(undefined)
    setIsSubmitting(true)
    try {
      const result = await reissueTemporaryPassword(resetEmail)
      showCredential(result, 'Temporary password reissued. Deliver it through an approved secure channel.')
      setResetEmail('')
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function copyCredential() {
    if (!credential) return
    try {
      await navigator.clipboard.writeText(credential.temporaryPassword)
      setCopied(true)
    } catch {
      setFeedback({ kind: 'error', message: 'Clipboard access failed. Select and copy the displayed credential manually.' })
    }
  }

  function dismissCredential() {
    setCredential(undefined)
    setCopied(false)
  }

  return (
    <div className="account-settings-page">
      <AppBar activeItem="Users" />
      <main className="account-settings-main account-provisioning-main">
        <header className="account-settings-heading">
          <h1>Account access</h1>
          <p>Create accounts with one-time temporary passwords and manage expired credentials.</p>
        </header>

        {accountQuery.isPending || rolesQuery.isPending ? (
          <p role="status">Checking administrator access…</p>
        ) : !isAdministrator || rolesQuery.isError ? (
          <section className="account-settings-panel account-provisioning-denied" role="alert">
            <h2>Administrator access required</h2>
            <p>You do not have permission to manage accounts.</p>
          </section>
        ) : (
          <div className="account-provisioning-grid">
            <section className="account-settings-panel" aria-labelledby="create-user-heading">
              <header className="account-settings-panel-header">
                <div>
                  <h2 id="create-user-heading"><UserPlus size={18} aria-hidden="true" /> Create account</h2>
                  <p>The user must change this password at first sign-in.</p>
                </div>
              </header>
              <form className="account-provisioning-form" onSubmit={handleCreateAccount}>
                <label>
                  Work email
                  <input
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </label>
                <label>
                  Role
                  <select value={selectedRole} onChange={(event) => setRole(event.target.value as AssignableUserRole)} disabled={isSubmitting}>
                    {allowedRoles.map((allowedRole) => (
                      <option key={allowedRole} value={allowedRole}>{allowedRole === 'admin' ? 'Admin' : 'Analyst'}</option>
                    ))}
                  </select>
                </label>
                <button className="account-settings-button account-settings-save" type="submit" disabled={isSubmitting || allowedRoles.length === 0}>
                  {isSubmitting ? 'Creating account…' : 'Create account'}
                </button>
              </form>
            </section>

            {rolesQuery.data?.canReissueTemporaryPassword && (
              <section className="account-settings-panel" aria-labelledby="reissue-password-heading">
                <header className="account-settings-panel-header">
                  <div>
                    <h2 id="reissue-password-heading"><ShieldPlus size={18} aria-hidden="true" /> Reissue temporary password</h2>
                    <p>Use this for an expired or lost temporary credential. Existing sessions are revoked.</p>
                  </div>
                </header>
                <form className="account-provisioning-form" onSubmit={handleReissue}>
                  <label>
                    Account email
                    <input
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      required
                      disabled={isSubmitting}
                    />
                  </label>
                  <button className="account-settings-button account-settings-save" type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Reissuing…' : 'Reissue credential'}
                  </button>
                </form>
              </section>
            )}
          </div>
        )}

        {feedback && (
          <p className={`account-provisioning-feedback is-${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>
            {feedback.message}
          </p>
        )}

        {credential && (
          <section className="account-settings-panel account-provisioning-secret" aria-labelledby="temporary-credential-heading">
            <header className="account-settings-panel-header">
              <div>
                <h2 id="temporary-credential-heading">Temporary credential — shown once</h2>
                <p>
                  For {credential.user.email}. Expires {new Date(credential.user.temporaryPasswordExpiresAt).toLocaleString()}.
                  Deliver it securely; do not save it in account notes or chat.
                </p>
              </div>
              <button type="button" className="account-settings-button" onClick={dismissCredential}>Dismiss</button>
            </header>
            <div className="account-provisioning-secret-value">
              <code>{credential.temporaryPassword}</code>
              <button type="button" className="account-settings-button" onClick={copyCredential} aria-label="Copy temporary password">
                <Copy size={15} aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  )
}
