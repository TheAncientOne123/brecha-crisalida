import { useMemo } from 'react'
import { biomeById } from '../../../shared/catalog/arena'
import { CRYSTALS } from '../../../shared/catalog/dungeons'
import type { Hex } from '../../../shared/game/types'
import type { View } from '../../net/useGame'

const R = 36
const W = Math.sqrt(3) * R
const H = 1.5 * R

export function hexCenter(h: Hex) {
  return { x: W * (h.q + 0.5 * (h.r & 1)) + W / 2 + 6, y: H * h.r + R + 6 }
}
function hexPath(cx: number, cy: number, r = R - 1.2) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30)
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`
  })
  return `M${pts.join('L')}Z`
}

interface Props {
  view: View
  selectedSquadId?: string | null
  onHexClick?: (h: Hex) => void
  onSquadClick?: (id: string) => void
  dm?: boolean
}

export function ArenaMap({ view, selectedSquadId, onHexClick, onSquadClick, dm }: Props) {
  const { arena } = view
  const width = W * arena.cols + W / 2 + 12
  const height = H * (arena.rows - 1) + 2 * R + 12
  const cells = useMemo(() => arena.cells.map((c) => ({ c, ...hexCenter(c), b: biomeById(c.biome) })), [arena])
  // Agrupar escuadrones por zona para repartirlos alrededor del centro del hex.
  const squads = view.squads.filter((s) => s.hex.q >= 0 && s.status === 'activo')
  const byHex = new Map<string, string[]>()
  for (const s of squads) {
    const k = `${s.hex.q},${s.hex.r}`
    byHex.set(k, [...(byHex.get(k) ?? []), s.id])
  }
  const crystalAtDungeon = (dungeonId?: string) => CRYSTALS.find((c) => view.crystals[c.id]?.dungeonId === dungeonId && !view.crystals[c.id]?.holder && !view.crystals[c.id]?.atAltar)
  const altarCrystals = CRYSTALS.filter((c) => view.crystals[c.id]?.atAltar)

  return (
    <svg className="arena-map" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="hexShade" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <pattern id="toxic" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="transparent" />
          <rect width="3" height="8" fill="rgba(200,140,255,0.18)" />
        </pattern>
      </defs>
      {cells.map(({ c, x, y, b }) => (
        <g key={`${c.q},${c.r}`} className={`hex ${onHexClick ? 'clickable' : ''}`} onClick={() => onHexClick?.({ q: c.q, r: c.r })}>
          <path d={hexPath(x, y)} fill={b.color} stroke={b.dark} strokeWidth={1.5} />
          <path d={hexPath(x, y)} fill="url(#hexShade)" pointerEvents="none" />
          {c.biome === 'toxico' && <path d={hexPath(x, y)} fill="url(#toxic)" pointerEvents="none" className="toxic-pulse" />}
          {b.glyph && !c.feature && <text x={x} y={y + 5} className="hex-glyph" fill={b.dark}>{b.glyph}</text>}
          {c.feature === 'altar' && (
            <g filter="url(#glow)" className="altar">
              <circle cx={x} cy={y} r={R * 0.62} fill="none" stroke="#ffe9a6" strokeWidth={2} strokeDasharray="4 4" className="spin-slow" style={{ transformOrigin: `${x}px ${y}px` }} />
              <text x={x} y={y + 8} className="hex-feature" fill="#fff6d8">✦</text>
              {altarCrystals.map((cr, i) => <circle key={cr.id} cx={x - 12 + i * 12} cy={y + 20} r={4.5} fill={cr.color} />)}
            </g>
          )}
          {c.feature === 'entrada' && (
            <g>
              <path d={hexPath(x, y, R * 0.56)} fill="#120a1a" stroke="#b07cff" strokeWidth={2} filter="url(#glow)" />
              <text x={x} y={y + 6} className="hex-feature" fill="#d9b3ff">⛩</text>
              {(() => { const cr = crystalAtDungeon(c.dungeonId); return cr ? <circle cx={x + R * 0.45} cy={y - R * 0.45} r={5} fill={cr.color} filter="url(#glow)" /> : null })()}
            </g>
          )}
          {c.feature === 'spawn' && dm && <circle cx={x} cy={y} r={4} fill="rgba(255,255,255,0.35)" />}
        </g>
      ))}
      {/* Etiquetas en su propia capa, para que los hexágonos vecinos no las tapen. */}
      {cells.filter(({ c }) => c.label).map(({ c, x, y }) => (
        <text key={`l${c.q},${c.r}`} x={x} y={y + R * 0.98} className="hex-label">{c.label!.length > 22 ? c.label!.slice(0, 21) + '…' : c.label}</text>
      ))}
      {squads.map((s) => {
        const group = byHex.get(`${s.hex.q},${s.hex.r}`) ?? [s.id]
        const i = group.indexOf(s.id)
        const n = group.length
        const off = n > 1 ? { x: Math.cos((i / n) * Math.PI * 2) * 13, y: Math.sin((i / n) * Math.PI * 2) * 13 } : { x: 0, y: 0 }
        const { x, y } = hexCenter(s.hex)
        const sel = s.id === selectedSquadId
        return (
          <g key={s.id} className={`token ${sel ? 'sel' : ''} ${s.kind}`} style={{ transform: `translate(${x + off.x}px, ${y + off.y}px)` }}
            onClick={(e) => { e.stopPropagation(); onSquadClick?.(s.id) }}>
            {sel && <circle r={22} className="token-sel" />}
            <circle r={16} fill="#0b0810" stroke={s.color} strokeWidth={3} filter="url(#glow)" />
            <text y={6} className="token-sigil" fill={s.color}>{s.sigil}</text>
            {s.crystals.map((cid, k) => <circle key={cid} cx={-8 + k * 8} cy={-19} r={4} fill={CRYSTALS.find((c) => c.id === cid)?.color} stroke="#000" />)}
            {dm && s.kind === 'npc' && !s.visible && <text y={30} className="token-hidden">oculto</text>}
          </g>
        )
      })}
      {view.combat?.hex && (() => {
        const { x, y } = hexCenter(view.combat.hex)
        return (
          <g className="combat-marker" style={{ transform: `translate(${x}px, ${y - R * 0.62}px)` }} aria-label="Combate en curso">
            <circle r={13} className="cm-ring" />
            <text y={5} className="cm-icon">⚔</text>
          </g>
        )
      })()}
    </svg>
  )
}
