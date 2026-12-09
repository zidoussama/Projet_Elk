import { io } from 'socket.io-client'

export function createNotificationSocket() {
  return io({
    autoConnect: false,
    withCredentials: true,
  })
}
