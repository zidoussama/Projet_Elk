import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axios'
import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications'
import { io } from 'socket.io-client'
import { createNotificationSocket } from './notificationSocket'

vi.mock('./axios', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('socket.io-client', () => ({
  io: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('notification API', () => {
  it('fetches a page of notifications and the unread count', async () => {
    const page = { items: [], page: 1, limit: 10, total: 0, totalPages: 0 }
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: page } as never)
      .mockResolvedValueOnce({ data: { unreadCount: 4 } } as never)

    await expect(getNotifications()).resolves.toEqual(page)
    await expect(getUnreadNotificationCount()).resolves.toBe(4)
    expect(api.get).toHaveBeenNthCalledWith(1, '/notifications', {
      params: { page: 1, limit: 10 },
    })
    expect(api.get).toHaveBeenNthCalledWith(2, '/notifications/unread-count')
  })

  it('marks one or all notifications read and deletes a notification', async () => {
    const item = { _id: 'notification-id', isRead: true }
    vi.mocked(api.patch)
      .mockResolvedValueOnce({ data: { item } } as never)
      .mockResolvedValueOnce({ data: { modifiedCount: 3 } } as never)
    vi.mocked(api.delete).mockResolvedValueOnce({} as never)

    await expect(markNotificationRead('notification-id')).resolves.toEqual(item)
    await expect(markAllNotificationsRead()).resolves.toBe(3)
    await expect(deleteNotification('notification-id')).resolves.toBeUndefined()
    expect(api.patch).toHaveBeenNthCalledWith(
      1,
      '/notifications/notification-id/read',
    )
    expect(api.patch).toHaveBeenNthCalledWith(2, '/notifications/read-all')
    expect(api.delete).toHaveBeenCalledWith('/notifications/notification-id')
  })
})

describe('notification socket config', () => {
  it('uses the current origin and credentials for the authenticated socket', () => {
    createNotificationSocket()
    expect(io).toHaveBeenCalledWith({
      autoConnect: false,
      withCredentials: true,
    })
  })
})
