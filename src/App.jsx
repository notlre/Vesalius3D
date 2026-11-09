import { BrowserRouter, Route, Routes } from 'react-router'
import SiteLayout from './components/layout/SiteLayout'
import Home from './pages/Home'
import ModelChoice from './pages/ModelChoice'
import About from './pages/About'
import NotFound from './pages/NotFound'
import Explore from './pages/Explore'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="choose-model" element={<ModelChoice />} />
        <Route path="explore" element={<Explore />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
