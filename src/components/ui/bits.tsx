import { useEffect, useRef, useState } from 'react'
import { tierById, type Tier, itemById } from '../../../shared/catalog/equipment'
import { raceById, classById, RACE_STYLE, CLASS_STYLE } from '../../../shared/lore/lore'
import type { Unit } from '../../../shared/game/types'
import { conditionInfo } from '../../../shared/game/conditions'
import { useToasts } from '../../net/useGame'

/** Barra con «rastro» de daño: la parte blanca baja con retardo, como en los videojuegos. */
export function Bar({ value, max, kind = 'hp', height }: { value: number; max: number; kind?: 'hp' | 'mana' | 'chem'; height?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  const level = kind === 'hp' ? (pct > 60 ? 'high' : pct > 30 ? 'mid' : '') : ''
  return (
    <div className={`bar ${kind} ${level}`} style={height ? { height } : undefined} role="meter" aria-valuenow={value} aria-valuemax={max}>
      <b style={{ width: `${pct}%` }} />
      <i style={{ width: `${pct}%` }} />
    </div>
  )
}

export function TierTag({ tier }: { tier: Tier }) {
  const t = tierById(tier)
  return <span className="tag-tier" style={{ color: t.color }}>{t.name}</span>
}

export function ItemName({ id, showTier = false }: { id: string; showTier?: boolean }) {
  const it = itemById(id)
  if (!it) return <span className="dim">{id}</span>
  return (
    <span style={{ color: tierById(it.tier).color }}>
      {it.name}
      {showTier && <> <TierTag tier={it.tier} /></>}
    </span>
  )
}

export function unitSubtitle(u: Unit) {
  if (u.kind === 'monstruo') return 'Criatura'
  return `${raceById(u.raceId ?? '')?.name ?? ''} · ${classById(u.classId ?? '')?.name ?? ''} · Nv ${u.level}`
}

export function Portrait({ u, size = 48 }: { u: Pick<Unit, 'name' | 'glyph' | 'raceId' | 'classId' | 'kind' | 'pv' | 'portrait'>; size?: number }) {
  const hue = u.raceId ? RACE_STYLE[u.raceId].hue : 0
  const isMonster = u.kind === 'monstruo'
  const [broken, setBroken] = useState<string | null>(null)
  const img = u.portrait && broken !== u.portrait ? u.portrait : null
  return (
    <div
      className={`portrait ${isMonster ? 'monster' : ''} ${u.pv === 0 ? 'down' : ''} ${img ? 'has-img' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.5, ['--h' as string]: hue }}
      title={u.name}
    >
      {img ? <img src={img} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(img)} /> : <span>{u.glyph}</span>}
      {u.classId && <em style={{ fontSize: size * 0.26 }}>{CLASS_STYLE[u.classId].glyph}</em>}
    </div>
  )
}

/** Número que cuenta hacia su valor nuevo. */
export function Counter({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 500)
      setShown(Math.round(a + (value - a) * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{shown}</>
}

export function Toasts() {
  const list = useToasts()
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}
    </div>
  )
}

export function ConnBadge({ status }: { status: string }) {
  if (status === 'conectado') return null
  return <div className="conn">{status === 'conectando' ? 'Conectando…' : status === 'rechazado' ? 'Acceso rechazado' : 'Sin conexión · reintentando'}</div>
}

export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)

/** Explicación breve de qué hace una sección (para que el DM sepa qué puede y qué no). */
export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="hint"><span aria-hidden>ℹ</span> {children}</p>
}

/** Estados con icono, turnos restantes y explicación al pasar el ratón. onRemove los vuelve botones. */
export function CondChips({ u, onRemove, small = false }: { u: Pick<Unit, 'conditions' | 'condTimers' | 'dying' | 'shield'>; onRemove?: (c: string) => void; small?: boolean }) {
  if (!u.conditions.length && !u.shield) return null
  return (
    <div className={`cond-chips ${small ? 'sm' : ''}`}>
      {u.conditions.map((c) => {
        const ci = conditionInfo(c)
        const left = u.condTimers?.[c]
        const label = <>{ci.icon} {ci.name}{c === 'incapacitado' && u.dying && !u.conditions.includes('estable') ? ` · ${u.dying}` : left ? ` · ${left}` : ''}</>
        const title = `${ci.desc}${left ? ` Quedan ${left} turno${left === 1 ? '' : 's'}.` : ''}${c === 'incapacitado' && u.dying ? ` Muere en ${u.dying} asaltos.` : ''}`
        return onRemove && !ci.auto
          ? <button key={c} className={`chip cond t-${ci.tone}`} title={`${title} Clic para quitar.`} onClick={() => onRemove(c)}>{label} ✕</button>
          : <span key={c} className={`chip cond t-${ci.tone}`} title={title}>{label}</span>
      })}
      {u.shield ? <span className="chip cond t-good" title="Escudo: absorbe daño antes que los PV">💧 Escudo {u.shield}</span> : null}
    </div>
  )
}
