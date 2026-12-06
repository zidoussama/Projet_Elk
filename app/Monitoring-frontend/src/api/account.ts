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
}

export function formatAccountRole(role?: string | null) {
  if (role === 'devops') return 'DevOps'
  if (role === 'administrator') return 'Administrator'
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

export async function updateAccountProfile(profile: AccountProfile & { name: string; image?: string }) {
  await api.post('/auth/update-user', profile)
}

export async function changeAccountPassword(currentPassword: string, newPassword: string) {
  await api.post('/auth/change-password', { currentPassword, newPassword })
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
