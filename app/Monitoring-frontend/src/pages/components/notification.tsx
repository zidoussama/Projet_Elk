import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Bell, Check, CheckCheck, Inbox, Trash2 } from 'lucide-react'
import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications'
import type { NotificationItem } from '../../api/notifications'
import { createNotificationSocket } from '../../api/notificationSocket'
import './notification.css'

const PAGE_SIZE = 10

function formatNotificationTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getSafeInternalLink(link: string | null) {
  if (!link) return null
  if (link.startsWith('#')) return link
  if (link.startsWith('/') && !link.startsWith('//') && !link.startsWith('/\\')) return link
  return null
}

export default function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [activeAction, setActiveAction] = useState('')
  const [error, setError] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const itemsRef = useRef<NotificationItem[]>([])

  const updateItems = useCallback((updater: (current: NotificationItem[]) => NotificationItem[]) => {
    const updatedItems = updater(itemsRef.current)
    itemsRef.current = updatedItems
    setItems(updatedItems)
  }, [])

  const refreshUnreadCount = useCallback(async () => {
    const count = await getUnreadNotificationCount()
    setUnreadCount(count)
  }, [])

  const loadNotifications = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const [page, count] = await Promise.all([
        getNotifications(1, PAGE_SIZE),
        getUnreadNotificationCount(),
      ])
      updateItems(() => page.items)
      setUnreadCount(count)
    } catch {
      setError('Unable to load notifications. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }, [updateItems])

  useEffect(() => {
    let active = true
    const socket = createNotificationSocket()

    socket.on('connect', () => {
      void refreshUnreadCount().catch(() => {
        if (active) setError('Unable to refresh the unread notification count.')
      })
    })
    socket.on('notification:new', (notification: NotificationItem) => {
      if (!active) return
      setUnreadCount((count) => count + (notification.isRead ? 0 : 1))
      updateItems((current) => [
        notification,
        ...current.filter((item) => item._id !== notification._id),
      ].slice(0, PAGE_SIZE))
    })
    socket.on('notification:updated', (notification: NotificationItem) => {
      if (!active) return
      const previous = itemsRef.current.find((item) => item._id === notification._id)
      updateItems((current) => current.map(
        (item) => item._id === notification._id ? notification : item,
      ))
      if (previous && !previous.isRead && notification.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1))
      }
    })
    socket.on('notifications:read-all', () => {
      if (!active) return
      setUnreadCount(0)
      updateItems((current) => current.map((item) => ({ ...item, isRead: true })))
    })
    socket.on('notification:deleted', ({ id }: { id: string }) => {
      if (!active) return
      const removed = itemsRef.current.find((item) => item._id === id)
      updateItems((current) => current.filter((item) => item._id !== id))
      if (removed && !removed.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1))
      } else {
        void refreshUnreadCount().catch(() => {
          if (active) setError('Unable to refresh the unread notification count.')
        })
      }
    })
    socket.connect()

    return () => {
      active = false
      socket.disconnect()
    }
  }, [refreshUnreadCount, updateItems])

  useEffect(() => {
    function closeOnOutsideClick(event: globalThis.MouseEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false)
      }
    }

    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  async function handleMarkRead(id: string) {
    setActiveAction(id)
    setError('')
    try {
      const updated = await markNotificationRead(id)
      const previous = itemsRef.current.find((item) => item._id === id)
      updateItems((current) => current.map((item) => item._id === id ? updated : item))
      if (previous && !previous.isRead && updated.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1))
      }
    } catch {
      setError('Unable to mark this notification as read.')
    } finally {
      setActiveAction('')
    }
  }

  async function handleMarkAllRead() {
    setActiveAction('all')
    setError('')
    try {
      await markAllNotificationsRead()
      setUnreadCount(0)
      updateItems((current) => current.map((item) => ({ ...item, isRead: true })))
    } catch {
      setError('Unable to mark notifications as read.')
    } finally {
      setActiveAction('')
    }
  }

  async function handleDelete(id: string) {
    setActiveAction(id)
    setError('')
    try {
      await deleteNotification(id)
      const removed = itemsRef.current.find((item) => item._id === id)
      updateItems((current) => current.filter((item) => item._id !== id))
      if (removed && !removed.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1))
      }
    } catch {
      setError('Unable to delete this notification.')
    } finally {
      setActiveAction('')
    }
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') setIsOpen(false)
  }

  function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) void handleMarkRead(item._id)
    setIsOpen(false)
  }

  return (
    <div className="notification-center" ref={rootRef}>
      <button
        className="dashboard-help-button notification-bell"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls="notification-popover"
        onClick={() => {
          const opening = !isOpen
          setIsOpen(opening)
          if (opening) void loadNotifications()
        }}
      >
        <Bell size={17} strokeWidth={1.8} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="notification-count" aria-hidden="true">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          className="notification-popover"
          id="notification-popover"
          role="dialog"
          aria-label="Notifications"
          onKeyDown={handlePanelKeyDown}
        >
          <header className="notification-popover-header">
            <div>
              <h2>Notifications</h2>
              <p>{unreadCount} unread</p>
            </div>
            <button
              type="button"
              className="notification-mark-all"
              onClick={() => void handleMarkAllRead()}
              disabled={unreadCount === 0 || activeAction !== ''}
              aria-label="Mark all notifications as read"
            >
              <CheckCheck size={15} aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          </header>

          {error && (
            <div className="notification-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => void loadNotifications()}>Retry</button>
            </div>
          )}

          {isLoading ? (
            <p className="notification-state" role="status">Loading notifications…</p>
          ) : items.length === 0 ? (
            <div className="notification-empty">
              <Inbox size={25} aria-hidden="true" />
              <strong>You’re all caught up</strong>
              <span>New alerts will appear here.</span>
            </div>
          ) : (
            <ul className="notification-list">
              {items.map((item) => {
                const link = getSafeInternalLink(item.link)
                return (
                  <li
                    className={`notification-item${item.isRead ? '' : ' is-unread'} severity-${item.severity}`}
                    key={item._id}
                  >
                    {link ? (
                      <a
                        className="notification-item-content"
                        href={link}
                        onClick={() => handleNotificationClick(item)}
                      >
                        <span className="notification-item-heading">
                          <strong>{item.title}</strong>
                          {!item.isRead && <i aria-label="Unread" />}
                        </span>
                        <span className="notification-item-message">{item.message}</span>
                        <time dateTime={item.createdAt}>{formatNotificationTime(item.createdAt)}</time>
                      </a>
                    ) : (
                      <div className="notification-item-content">
                        <span className="notification-item-heading">
                          <strong>{item.title}</strong>
                          {!item.isRead && <i aria-label="Unread" />}
                        </span>
                        <span className="notification-item-message">{item.message}</span>
                        <time dateTime={item.createdAt}>{formatNotificationTime(item.createdAt)}</time>
                      </div>
                    )}
                    <div className="notification-item-actions">
                      {!item.isRead && (
                        <button
                          type="button"
                          aria-label={`Mark ${item.title} as read`}
                          title="Mark as read"
                          disabled={activeAction !== ''}
                          onClick={() => void handleMarkRead(item._id)}
                        >
                          <Check size={15} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        title="Delete notification"
                        disabled={activeAction !== ''}
                        onClick={() => void handleDelete(item._id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}