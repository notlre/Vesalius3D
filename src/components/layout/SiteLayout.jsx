import { useEffect, useLayoutEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useAppStore } from '../../store/useAppStore'
import Header from './Header'
import Footer from './Footer'

/**
 * Shared frame for every page: skip link, sticky header, page, footer.
 * /explore has its own top bar (logo and theme switch) and fills the screen,
 * so it has no site header or footer.
 */
export default function SiteLayout() {
  const theme = useAppStore((s) => s.theme)
  const { pathname, hash } = useLocation()
  const explore = pathname.startsWith('/explore')

  // Keep <html data-theme="..."> in sync with the store
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // New page: go to the top, or to the #anchor in the URL
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])

  return (
    <div className={`flex min-h-dvh flex-col ${explore ? 'bg-(--anatomy-bg)' : ''}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:font-sans focus:text-sm focus:font-bold focus:text-bg"
      >
        Skip to content
      </a>
      {!explore && <Header />}
      <Outlet />
      {!explore && <Footer compact={pathname === '/' || pathname === '/choose-model' || pathname === '/about'} />}
    </div>
  )
}
