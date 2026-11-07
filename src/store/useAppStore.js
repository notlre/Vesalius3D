import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const isBrowser = typeof window !== 'undefined'

// First visit: follow the system setting. After that, the saved choice wins.
const getSystemTheme = () =>
  isBrowser && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'

export const useAppStore = create(
  persist(
    (set) => ({
      // 'light' | 'dark'
      theme: getSystemTheme(),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    }),
    {
      name: 'vesalius3d-ui',
      // Only remember the theme between visits
      partialize: (state) => ({ theme: state.theme }),
    },
  ),
)