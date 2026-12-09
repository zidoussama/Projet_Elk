import api from './axios'

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'error'

export type NotificationSettings = {
  criticalServiceAlerts: boolean
  weeklyActivityDigest: boolean
  securityActivity: boolean
}

export type NotificationItem = {
  _id: string
  title: string
  message: string
  type: string
  severity: NotificationSeverity
  isRead: boolean
  link: string | null
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export type NotificationPage = {
  items: NotificationItem[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export async function getNotificationSettings(): Promise<NotificationSettings> {
  const { data } = await api.get<{ settings: NotificationSettings }>('/notifications/settings')
  return data.settings
}

export async function updateNotificationSettings(
  settings: Partial<NotificationSettings>,
): Promise<NotificationSettings> {
  const { data } = await api.patch<{ settings: NotificationSettings }>('/notifications/settings', settings)
  return data.settings
}

export async function getNotifications(page = 1, limit = 10): Promise<NotificationPage> {
  const { data } = await api.get<NotificationPage>('/notifications', {
    params: { page, limit },
  })
  return data
}

export async function getUnreadNotificationCount(): Promise<number> {
  const { data } = await api.get<{ unreadCount: number }>('/notifications/unread-count')
  return data.unreadCount
}

export async function markNotificationRead(id: string): Promise<NotificationItem> {
  const { data } = await api.patch<{ item: NotificationItem }>(`/notifications/${id}/read`)
  return data.item
}

export async function markAllNotificationsRead(): Promise<number> {
  const { data } = await api.patch<{ modifiedCount: number }>('/notifications/read-all')
  return data.modifiedCount
}

export async function deleteNotification(id: string): Promise<void> {
  await api.delete(`/notifications/${id}`)
}
