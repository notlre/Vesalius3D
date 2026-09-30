import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const isBrowser = typeof window !== 'undefined'

// Same 820px cut-off as the layout (app: / max-app: in index.css)
const isDesktop = () =>
  isBrowser && window.matchMedia('(min-width: 820px)').matches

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
      // 'skeletal' | 'muscular'
      activeSystem: 'skeletal',

      // Selection. The right panel is visible only while something is selected.
      selectedRegionId: null,
      selectedBoneId: null,

      // Chat box inside the panel (starts collapsed on phones)
      chatOpen: isDesktop(),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

      // Switching system clears the selection (closes the panel)
      setActiveSystem: (activeSystem) =>
        set({ activeSystem, selectedRegionId: null, selectedBoneId: null }),

      selectRegion: (selectedRegionId) =>
        set({ selectedRegionId, selectedBoneId: null }),
      selectBone: (selectedBoneId) => set({ selectedBoneId }),
      clearSelection: () => set({ selectedRegionId: null, selectedBoneId: null }),

      setChatOpen: (chatOpen) => set({ chatOpen }),
      toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),
    }),
    {
      name: 'vesalius3d-ui',
      // Only remember the theme between visits
      partialize: (state) => ({ theme: state.theme }),
    },
  ),
)

// True while a region or bone is selected
export const selectHasSelection = (s) =>
  s.selectedRegionId !== null || s.selectedBoneId !== null