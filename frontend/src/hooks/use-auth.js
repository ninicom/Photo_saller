import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useAuthStore = create()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: 'auth-storage',
    }
  )
)

export const useAuth = () => {
  const auth = useAuthStore()
  return {
    user: auth.user,
    token: auth.token,
    isAuthenticated: !!auth.token,
    setAuth: auth.setAuth,
    logout: auth.logout,
  }
}
