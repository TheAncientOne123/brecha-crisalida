import { useEffect } from 'react'
import { useGame } from '../net/useGame'
import { SceneStage } from '../components/scene/SceneStage'
import { ConnBadge } from '../components/ui/bits'

/** Pantalla escénica: pública, pensada para TV o proyector. Doble clic = pantalla completa. */
export default function ScenePage() {
  const { view, status } = useGame({ role: 'scene' })
  useEffect(() => {
    document.title = 'Escena · La Brecha Crisálida'
    const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
    window.addEventListener('dblclick', full)
    return () => window.removeEventListener('dblclick', full)
  }, [])
  return (
    <div className="scene-page">
      <ConnBadge status={status} />
      {view ? <SceneStage view={view} /> : <div className="loading">Abriendo la Brecha…</div>}
    </div>
  )
}
