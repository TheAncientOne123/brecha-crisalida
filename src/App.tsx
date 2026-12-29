import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import ScenePage from './pages/ScenePage'
import PlayerPage from './pages/PlayerPage'
import { Toasts } from './components/ui/bits'

const DmConsole = lazy(() => import('./pages/DmConsole'))
const CatalogPage = lazy(() => import('./pages/CatalogPage'))

export default function App() {
  return (
    <>
      <Suspense fallback={<div className="loading">Abriendo la Brecha…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/escena" element={<ScenePage />} />
          <Route path="/jugar" element={<PlayerPage />} />
          <Route path="/dm" element={<DmConsole />} />
          <Route path="/catalogo/*" element={<CatalogPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
      <Toasts />
    </>
  )
}
