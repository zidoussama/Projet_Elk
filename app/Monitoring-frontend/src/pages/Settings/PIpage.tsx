import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Cookies from 'js-cookie'
import { currentAccountQuery, updateAccountProfile } from '../../api/account'
import type { Account, AccountProfile } from '../../api/account'
import AppBar from '../components/appbar'
import Footer from '../components/footer'
import SettingsSidebar from '../components/SidBare'
import type { SettingsSection } from '../components/SidBare'
import './PIpage.css'

const unavailableSections: SettingsSection[] = ['password-security', 'notifications', 'active-sessions']
const maxPhotoSize = 2 * 1024 * 1024

const preferences = [
  {
    name: 'team',
    label: 'Team',
    options: [
      ['', 'Select a team'],
      ['Platform Engineering', 'Platform Engineering'],
      ['Engineering', 'Engineering'],
      ['Operations', 'Operations'],
      ['Security', 'Security'],
    ],
  },
  
] as const

function fullName(firstName: string, lastName: string) {
  return [firstName, lastName].filter(Boolean).join(' ')
}

function getInitialProfile(account: Account): AccountProfile {
  const [firstName = '', ...lastNameParts] = account.name.trim().split(/\s+/)
  const savedFirstName = account.firstName ?? ''
  const savedLastName = account.lastName ?? ''
  const matchesSavedName = fullName(savedFirstName, savedLastName) === account.name

  return {
    firstName: matchesSavedName ? savedFirstName : firstName,
    lastName: matchesSavedName ? savedLastName : lastNameParts.join(' '),
    jobTitle: account.jobTitle ?? '',
    team: account.team ?? '',
  }
}

async function preparePhoto(file: File) {
  const photo = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 192
    canvas.height = 192
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Photo processing is unavailable.')

    const side = Math.min(photo.width, photo.height)
    context.fillStyle = '#d9e6f5'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(
      photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side,
      0, 0, canvas.width, canvas.height,
    )
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    photo.close()
  }
}

function ProfileForm({ account, onSave }: { account: Account; onSave: (account: Account) => void }) {
  const [draft, setDraft] = useState(() => getInitialProfile(account))
  const [newPhoto, setNewPhoto] = useState<string>()
  const [photoError, setPhotoError] = useState('')
  const [isReadingPhoto, setIsReadingPhoto] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string }>()
  const photoInput = useRef<HTMLInputElement>(null)
  const firstNameInput = useRef<HTMLInputElement>(null)
  const photo = newPhoto ?? account.image
  const initials = account.name.trim().split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toUpperCase()

  function updateField(field: keyof AccountProfile, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
    setFeedback(undefined)
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    setPhotoError('')
    setFeedback(undefined)
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > maxPhotoSize) {
      setPhotoError('Choose a JPG or PNG file that is 2 MB or smaller.')
      return
    }

    setIsReadingPhoto(true)
    try {
      setNewPhoto(await preparePhoto(file))
    } catch {
      setPhotoError('The photo could not be opened. Choose another image.')
    } finally {
      setIsReadingPhoto(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || isReadingPhoto) return

    const profile = {
      ...draft,
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      jobTitle: draft.jobTitle.trim(),
    }

    if (!profile.firstName) {
      setFeedback({ kind: 'error', message: 'Enter a first name.' })
      firstNameInput.current?.focus()
      return
    }

    setFeedback(undefined)
    setIsSaving(true)
    const changes = {
      ...profile,
      name: fullName(profile.firstName, profile.lastName),
      ...(newPhoto && { image: newPhoto }),
    }

    try {
      await updateAccountProfile(changes)
      onSave({ ...account, ...changes })
      setDraft(profile)
      setNewPhoto(undefined)
      setFeedback({ kind: 'success', message: 'Your changes were saved.' })
    } catch {
      setFeedback({ kind: 'error', message: 'Unable to save your changes. Please try again.' })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="account-settings-panel-body">
        <div className="account-settings-photo">
          <div className="account-settings-avatar" aria-hidden="true">
            {photo ? <img src={photo} alt="" /> : initials}
          </div>
          <div className="account-settings-photo-copy">
            <p>Profile photo</p>
            <p id="account-photo-requirements">JPG or PNG. Maximum file size 2 MB.</p>
            {photoError && <p className="account-settings-error" role="alert">{photoError}</p>}
          </div>
          <input
            ref={photoInput}
            type="file"
            accept="image/jpeg,image/png"
            onChange={handlePhotoChange}
            hidden
          />
          <button
            className="account-settings-button"
            type="button"
            aria-describedby="account-photo-requirements"
            disabled={isSaving || isReadingPhoto}
            onClick={() => photoInput.current?.click()}
          >
            {isReadingPhoto ? 'Opening photo…' : 'Change photo'}
          </button>
        </div>

        <fieldset className="account-settings-fields" aria-label="Profile details" disabled={isSaving}>
          <label>
            First name
            <input
              ref={firstNameInput}
              name="firstName"
              autoComplete="given-name"
              maxLength={80}
              required
              value={draft.firstName}
              onChange={(event) => updateField('firstName', event.target.value)}
            />
          </label>
          <label>
            Last name
            <input
              name="lastName"
              autoComplete="family-name"
              maxLength={80}
              value={draft.lastName}
              onChange={(event) => updateField('lastName', event.target.value)}
            />
          </label>
          <label className="account-settings-email">
            Work email
            <input type="email" name="email" autoComplete="email" value={account.email} readOnly />
          </label>
          <label>
            Job title
            <input
              name="jobTitle"
              autoComplete="organization-title"
              maxLength={100}
              value={draft.jobTitle}
              onChange={(event) => updateField('jobTitle', event.target.value)}
            />
          </label>
          {preferences.map(({ name, label, options }) => (
            <label key={name}>
              {label}
              <select name={name} value={draft[name]} onChange={(event) => updateField(name, event.target.value)}>
                {!options.some(([value]) => value === draft[name]) && (
                  <option value={draft[name]}>{draft[name]}</option>
                )}
                {options.map(([value, description]) => <option key={value} value={value}>{description}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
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
        <button className="account-settings-button account-settings-save" type="submit" disabled={isSaving || isReadingPhoto}>
          {isSaving ? 'Saving changes…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

export default function AccountSettingsPage() {
  const queryClient = useQueryClient()
  const accountQuery = useQuery(currentAccountQuery)
  const isLoadingAccount = accountQuery.isPending || (accountQuery.isFetching && !accountQuery.isFetchedAfterMount)
  const account = accountQuery.data
  const userName = account?.name || 'Account'
  const userRole = account?.jobTitle ?? ''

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
            userName={userName}
            userRole={userRole}
            userImage={account?.image}
            disabledSections={unavailableSections}
          />

          <section className="account-settings-panel" aria-labelledby="personal-information-heading">
            <header className="account-settings-panel-header">
              <div>
                <h2 id="personal-information-heading">Personal information</h2>
                <p>Update how your information appears across LogSight.</p>
              </div>
              {account?.emailVerified && <span className="account-settings-verified">Verified account</span>}
            </header>
            {isLoadingAccount ? (
              <p className="account-settings-panel-body" role="status">Loading your account…</p>
            ) : accountQuery.isError ? (
              <div className="account-settings-panel-body account-settings-message">
                <p role="alert">Unable to load your account.</p>
                <button type="button" className="account-settings-button" onClick={() => void accountQuery.refetch()}>
                  Try again
                </button>
              </div>
            ) : account ? (
              <ProfileForm
                key={account.id}
                account={account}
                onSave={(updatedAccount) => {
                  queryClient.setQueryData(currentAccountQuery.queryKey, (currentAccount) =>
                    currentAccount?.id === updatedAccount.id ? updatedAccount : currentAccount,
                  )
                }}
              />
            ) : (
              <div className="account-settings-panel-body account-settings-message">
                <p>Your session has ended. Sign in again to manage your account.</p>
                <a className="account-settings-button" href="#login" onClick={() => Cookies.remove('sessionActive')}>
                  Sign in
                </a>
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
