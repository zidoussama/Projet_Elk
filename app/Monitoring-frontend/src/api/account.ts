import { queryOptions } from '@tanstack/react-query'
import api from './axios'

export type AccountProfile = {
  firstName: string
  lastName: string
}

export type Account = Partial<{ [Field in keyof AccountProfile]: string | null }> & {
  id: string
  name: string
  email: string
  emailVerified: boolean
  image?: string | null
  role?: string | null
  twoFactorEnabled?: boolean
  mustChangePassword?: boolean
  temporaryPasswordExpiresAt?: string | null
}

export type AssignableUserRole = 'analyst' | 'admin'

export type TemporaryCredentialResponse = {
  user: {
    id: string
    email: string
    name: string
    role: AssignableUserRole
    mustChangePassword: true
    temporaryPasswordExpiresAt: string
  }
  temporaryPassword: string
}

export type AuthSession = {
  id: string
  createdAt: string
  updatedAt: string
  userId: string
  expiresAt: string
  token: string
  ipAddress?: string | null
  userAgent?: string | null
}

export type CurrentAuthSession = {
  session: AuthSession
  user: Account
}

export function formatAccountRole(role?: string | null) {
  if (role === 'analyst') return 'Analyst'
  if (role === 'admin') return 'Admin'
  if (role === 'superadmin') return 'Super Admin'
  return role ?? ''
}

async function getCurrentAccount(signal: AbortSignal): Promise<Account | null> {
  const { data } = await api.get<{ user: Account } | null>('/auth/get-session', { signal })
  return data?.user ?? null
}

export const currentAccountQuery = queryOptions({
  queryKey: ['current-account'],
  queryFn: ({ signal }) => getCurrentAccount(signal),
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
})

export const currentAuthSessionQuery = queryOptions({
  queryKey: ['current-auth-session'],
  queryFn: async ({ signal }): Promise<CurrentAuthSession | null> => {
    const { data } = await api.get<CurrentAuthSession | null>('/auth/get-session', { signal })
    return data
  },
  gcTime: 0,
  retry: false,
})

export const activeSessionsQuery = queryOptions({
  queryKey: ['active-sessions'],
  queryFn: async ({ signal }): Promise<AuthSession[]> => {
    const { data } = await api.get<AuthSession[]>('/auth/list-sessions', { signal })
    return data
  },
  retry: false,
})

export async function updateAccountProfile(profile: AccountProfile & { name: string; image?: string }) {
  await api.post('/auth/update-user', profile)
}

export async function changeAccountPassword(currentPassword: string, newPassword: string) {
  await api.post('/auth/change-password', {
    currentPassword,
    newPassword,
    revokeOtherSessions: true,
  })
}

export async function getAssignableAccountRoles(): Promise<{
  roles: AssignableUserRole[]
  canReissueTemporaryPassword: boolean
}> {
  const { data } = await api.get('/admin/users/roles')
  return data
}

export async function provisionAccount(input: {
  email: string
  role: AssignableUserRole
}): Promise<TemporaryCredentialResponse> {
  const { data } = await api.post<TemporaryCredentialResponse>('/admin/users', input)
  return data
}

export async function reissueTemporaryPassword(email: string): Promise<TemporaryCredentialResponse> {
  const { data } = await api.post<TemporaryCredentialResponse>('/admin/users/temporary-password', { email })
  return data
}

export type TwoFactorSetup = {
  method: 'totp'
  totpURI: string
  backupCodes: string[]
}

export async function beginTwoFactorSetup(password: string): Promise<TwoFactorSetup> {
  const { data } = await api.post<TwoFactorSetup>('/auth/two-factor/enable', {
    password,
    method: 'totp',
    issuer: 'LogSight',
  })
  return data
}

export async function verifyTwoFactorCode(code: string) {
  await api.post('/auth/two-factor/verify-totp', { code })
}

export async function disableTwoFactor(password: string) {
  await api.post('/auth/two-factor/disable', { password })
}

export async function revokeAccountSession(token: string) {
  await api.post('/auth/revoke-session', { token })
}

export async function revokeOtherAccountSessions() {
  await api.post('/auth/revoke-other-sessions')
}

export async function signOutAccount() {
  await api.post('/auth/sign-out')
}
