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
