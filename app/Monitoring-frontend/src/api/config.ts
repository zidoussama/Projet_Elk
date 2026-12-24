import { queryOptions } from '@tanstack/react-query'
import api from './axios'

export type PublicConfig = {
  kibanaUrl: string
  grafanaUrl: string
}

async function getPublicConfig(signal: AbortSignal): Promise<PublicConfig> {
  const { data } = await api.get<PublicConfig>('/config', { signal })
  return data
}

export const kibanaConfigQuery = queryOptions({
  queryKey: ['public-config'],
  queryFn: ({ signal }) => getPublicConfig(signal),
  retry: false,
  staleTime: 5 * 60 * 1000,
})

export const grafanaConfigQuery = kibanaConfigQuery
