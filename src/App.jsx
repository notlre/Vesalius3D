import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import SiteLayout from './components/layout/SiteLayout'
import Home from './pages/Home'
import About from './pages/About'
import NotFound from './pages/NotFound'

// The 3D viewer (Three.js) only loads when /explore is opened
const Explore = lazy(() => import('./pages/Explore'))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route
            path="explore"
            element={
              <Suspense fallback={null}>
                <Explore />
              </Suspense>
            }
          />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
