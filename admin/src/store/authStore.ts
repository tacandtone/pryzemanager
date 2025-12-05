import { create } from 'zustand'

interface User {
  id: string
  email: string
  name: string
}

interface Organization {
  id: string
  name: string
  slug: string
}

interface AuthState {
  token: string | null
  user: User | null
  organization: Organization | null
  setAuth: (token: string, user: User, organization: Organization) => void
  logout: () => void
  isAuthenticated: () => boolean
}

// Simplified store without persistence - we'll handle localStorage manually
export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  organization: null,
  setAuth: (token, user, organization) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(user))
      localStorage.setItem('organization', JSON.stringify(organization))
    }
    set({ token, user, organization })
  },
  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('organization')
    }
    set({ token: null, user: null, organization: null })
  },
  isAuthenticated: () => {
    const token = get().token
    if (token) return true
    
    // Try to restore from localStorage on first check
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('token')
      if (storedToken) {
        const storedUser = localStorage.getItem('user')
        const storedOrg = localStorage.getItem('organization')
        if (storedUser && storedOrg) {
          set({
            token: storedToken,
            user: JSON.parse(storedUser),
            organization: JSON.parse(storedOrg),
          })
          return true
        }
      }
    }
    return false
  },
}))

