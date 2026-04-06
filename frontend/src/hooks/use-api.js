import axios from 'axios'
import { useAuth } from './use-auth'
import { useMemo } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost/api/v1'

export const useApi = () => {
  const { token, logout } = useAuth()

  const api = useMemo(() => {
    const axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    axiosInstance.interceptors.request.use((config) => {
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })

    axiosInstance.interceptors.response.use(
      (response) => response.data,
      (error) => {
        if (error.response?.status === 401) {
          logout()
        }
        return Promise.reject(error.response?.data || error.message)
      }
    )

    return axiosInstance
  }, [token, logout])

  return api
}
