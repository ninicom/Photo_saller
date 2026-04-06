import { useEffect, useCallback } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './use-auth'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost'

let socket = null

export const useSocket = () => {
  const { user, isAuthenticated } = useAuth()

  useEffect(() => {
    if (isAuthenticated && !socket) {
      socket = io(SOCKET_URL)
      
      socket.on('connect', () => {
        console.log('Socket connected:', socket.id)
        if (user?.id) {
          socket.emit('join', user.id)
        }
      })

      socket.on('disconnect', () => {
        console.log('Socket disconnected')
      })
    }

    return () => {
      if (socket) {
        socket.disconnect()
        socket = null
      }
    }
  }, [isAuthenticated, user?.id])

  const subscribe = useCallback((event, callback) => {
    if (socket) {
      socket.on(event, callback)
    }
    return () => {
      if (socket) {
        socket.off(event, callback)
      }
    }
  }, [])

  return { subscribe, socket }
}
