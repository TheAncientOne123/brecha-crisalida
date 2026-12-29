import { roomKind, LOCKS, themeById } from '../../../shared/catalog/dungeons'
import type { Dungeon, Room } from '../../../shared/game/types'

const CELL = 96
const BOX = 70

interface Props { dungeon: Dungeon; dm?: boolean; selectedRoomId?: string | null; onRoomClick?: (r: Room) => void }

export function DungeonMap({ dungeon, dm, selectedRoomId, onRoomClick }: Props) {
  const theme = themeById(dungeon.theme)
  const roomById = new Map(dungeon.rooms.map((r) => [r.id, r]))
  const center = (r: Room) => ({ x: r.gx * CELL + CELL / 2, y: r.gy * CELL + CELL / 2 })
  // Encuadrar solo las salas dibujadas (en la escena: las descubiertas), con un mínimo de 3×3 celdas.
  const shown = dm ? dungeon.rooms : dungeon.rooms.filter((r) => r.revealed.room)
  const xs = shown.map((r) => r.gx)
  const ys = shown.map((r) => r.gy)
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  while (x1 - x0 < 2) { x0 -= 0.5; x1 += 0.5 }
  while (y1 - y0 < 2) { y0 -= 0.5; y1 += 0.5 }
  const vb = `${x0 * CELL - 8} ${y0 * CELL - 18} ${(x1 - x0 + 1) * CELL + 16} ${(y1 - y0 + 1) * CELL + 30}`
  return (
    <svg className="dungeon-map" viewBox={vb} preserveAspectRatio="xMidYMid meet" style={{ ['--t1' as string]: theme.palette[0], ['--t2' as string]: theme.palette[1] }}>
      <defs>
        <filter id="dglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <pattern id="fog" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#0c0a10" />
          <rect width="2" height="10" fill="#17131d" />
        </pattern>
      </defs>
      {dungeon.doors.map((d) => {
        const a = roomById.get(d.a)
        const b = roomById.get(d.b)
        if (!a || !b) return null
        const pa = center(a)
        const pb = center(b)
        const known = a.revealed.room && b.revealed.room
        const mx = (pa.x + pb.x) / 2
        const my = (pa.y + pb.y) / 2
        const lock = LOCKS[d.lock]
        return (
          <g key={`${d.a}-${d.b}`} className="corridor">
            <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={known ? theme.palette[1] : '#3a3346'} strokeWidth={known ? 10 : 6} strokeOpacity={known ? 0.45 : 0.5} strokeDasharray={d.lock === 'secreta' && !d.open ? '4 6' : undefined} />
            {d.lock !== 'abierta' && (
              <g transform={`translate(${mx},${my})`}>
                <circle r={11} fill={d.open ? '#1d2a1f' : '#2a1414'} stroke={d.open ? '#5fd17a' : '#ff4d4d'} strokeWidth={1.5} />
                <text y={4} className="lock-icon">{d.open ? '✓' : lock.icon}</text>
              </g>
            )}
          </g>
        )
      })}
      {dungeon.rooms.map((r) => {
        const { x, y } = center(r)
        const k = roomKind(r.kind)
        const here = dungeon.partyRoomId === r.id
        const hidden = !r.revealed.room
        const sel = selectedRoomId === r.id
        return (
          <g key={r.id} className={`droom ${hidden ? 'fogged' : ''} ${onRoomClick ? 'clickable' : ''} ${sel ? 'sel' : ''}`} onClick={() => onRoomClick?.(r)}>
            <rect x={x - BOX / 2} y={y - BOX / 2} width={BOX} height={BOX} rx={10}
              fill={hidden ? 'url(#fog)' : '#120e18'} stroke={hidden ? '#3a3346' : k.color} strokeWidth={sel ? 4 : 2.2}
              strokeDasharray={hidden ? '5 5' : undefined} filter={here ? 'url(#dglow)' : undefined} />
            {!hidden && <rect x={x - BOX / 2 + 4} y={y - BOX / 2 + 4} width={BOX - 8} height={BOX - 8} rx={7} fill={k.color} opacity={r.cleared ? 0.08 : 0.18} />}
            <text x={x} y={y + 9} className="droom-icon" opacity={hidden ? (dm ? 0.45 : 0) : 1}>{k.icon}</text>
            {(dm || !hidden) && <text x={x} y={y + BOX / 2 + 13} className="droom-label">{hidden ? `(${k.name})` : r.name.split(' ')[0]}</text>}
            {r.cleared && !hidden && r.kind !== 'entrada' && <text x={x + BOX / 2 - 10} y={y - BOX / 2 + 15} className="droom-check">✓</text>}
            {here && (
              <g className="party-token" style={{ transform: `translate(${x}px, ${y - BOX / 2 - 6}px)` }}>
                <circle r={11} fill="#e6c86e" stroke="#fff6d8" strokeWidth={2} />
                <text y={4} className="party-glyph">⚑</text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}

const FEATURE_ICON: Record<string, string> = {
  cofre: '🗃', pilar: '▣', trampa: '✸', enemigo: '☠', altar: '✦', mercader: '⚖', estatua: '♜', agua: '≈', fuego: '🔥', secreto: '◌', puerta: '',
}

/** Plano de casillas de una sala (estructura interna generada). */
export function RoomTiles({ room, palette }: { room: Room; palette: [string, string] }) {
  const tiles = []
  for (let y = 0; y < room.h; y++)
    for (let x = 0; x < room.w; x++) {
      const wall = x === 0 || y === 0 || x === room.w - 1 || y === room.h - 1
      const f = room.features.find((p) => p.x === x && p.y === y)
      const door = f?.kind === 'puerta'
      tiles.push(
        <div key={`${x},${y}`} className={`tile ${wall && !door ? 'wall' : 'floor'} ${door ? 'door' : ''} ${f ? `f-${f.kind}` : ''} ${f?.hidden ? 'hidden-f' : ''}`}>
          {f && !door && <span>{f.kind === 'enemigo' && f.label ? f.label : FEATURE_ICON[f.kind]}</span>}
        </div>,
      )
    }
  return (
    <div className="room-tiles" style={{ gridTemplateColumns: `repeat(${room.w}, 1fr)`, ['--t1' as string]: palette[0], ['--t2' as string]: palette[1], aspectRatio: `${room.w} / ${room.h}` }}>
      {tiles}
    </div>
  )
}
