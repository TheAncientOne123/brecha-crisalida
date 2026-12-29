import { useEffect, useState } from 'react'
import { onFx } from '../../net/useGame'
import type { RollResult } from '../../../shared/game/dice'
import type { Banner } from '../../../shared/game/types'
import { featById } from '../../../shared/catalog/chemistry'

/* ───────── Dados volando sobre el escenario ───────── */
interface FlyingRoll { roll: RollResult; dice: { sides: number; value: number; kept: boolean; sx: number; sy: number; ex: number; ey: number; rot: number; delay: number }[] }

function Die({ d, landed }: { d: FlyingRoll['dice'][number]; landed: boolean }) {
  const [face, setFace] = useState(() => Math.ceil(Math.random() * d.sides))
  useEffect(() => {
    if (landed) return setFace(d.value)
    const t = setInterval(() => setFace(Math.ceil(Math.random() * d.sides)), 70)
    return () => clearInterval(t)
  }, [landed, d.sides, d.value])
  const shape = d.sides === 20 ? 'd20' : d.sides === 6 ? 'd6' : d.sides === 4 ? 'd4' : d.sides === 8 ? 'd8' : 'dx'
  const nat = d.sides === 20 && landed && d.kept ? (d.value === 20 ? 'nat20' : d.value === 1 ? 'nat1' : '') : ''
  return (
    <div className={`die ${shape} ${d.kept ? '' : 'discarded'} ${nat}`}
      style={{ ['--sx' as string]: `${d.sx}%`, ['--sy' as string]: `${d.sy}%`, ['--ex' as string]: `${d.ex}%`, ['--ey' as string]: `${d.ey}%`, ['--rot' as string]: `${d.rot}deg`, animationDelay: `${d.delay}ms` }}>
      <div className="die-body"><span>{face}</span></div>
      <small>d{d.sides}</small>
    </div>
  )
}

export function DiceLayer({ compact = false }: { compact?: boolean }) {
  const [rolls, setRolls] = useState<FlyingRoll[]>([])
  const [landed, setLanded] = useState<Set<string>>(new Set())
  useEffect(() => onFx((fx) => {
    if (fx.t === 'cancel') { setRolls([]); return }
    if (fx.t !== 'roll') return
    const r = fx.roll
    const n = r.dice.length
    const fr: FlyingRoll = {
      roll: r,
      dice: r.dice.slice(0, 12).map((d, i) => ({
        ...d,
        sx: -15, sy: 60 + Math.random() * 25,
        ex: 50 + (i - (n - 1) / 2) * (compact ? 9 : 7) + (Math.random() * 3 - 1.5), ey: 42 + Math.random() * 6,
        rot: 720 + Math.random() * 720, delay: i * 90,
      })),
    }
    setRolls([fr]) // cada tirada reemplaza a la anterior (ataque → daño)
    setTimeout(() => setLanded((s) => new Set(s).add(r.id)), 1150 + n * 90)
    setTimeout(() => setRolls((rs) => rs.filter((x) => x.roll.id !== r.id)), 5200)
  }), [compact])
  return (
    <div className="dice-layer" aria-live="polite">
      {rolls.map((fr) => {
        const done = landed.has(fr.roll.id)
        const r = fr.roll
        return (
          <div key={r.id} className="dice-roll">
            {fr.dice.map((d, i) => <Die key={i} d={d} landed={done} />)}
            {done && (
              <div className={`dice-result ${r.outcome ?? ''}`}>
                <div className="dice-label">{r.actor ? `${r.actor} · ` : ''}{r.label}{r.mode !== 'normal' ? ` · ${r.mode}` : ''}</div>
                <div className="dice-total">{r.total}</div>
                {r.outcome === 'critico' && <div className="dice-tag">¡CRÍTICO!</div>}
                {r.outcome === 'pifia' && <div className="dice-tag">PIFIA</div>}
                {r.outcome === 'exito' && <div className="dice-tag">ÉXITO · CD {r.target}</div>}
                {r.outcome === 'fallo' && <div className="dice-tag">FALLO · CD {r.target}</div>}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ───────── Banner cinemático ───────── */
export function BannerLayer({ banner }: { banner: Banner | null }) {
  const [shown, setShown] = useState<Banner | null>(null)
  useEffect(() => {
    if (!banner || Date.now() - banner.at > 6000) return
    setShown(banner)
    const t = setTimeout(() => setShown((b) => (b?.id === banner.id ? null : b)), 5200)
    return () => clearTimeout(t)
  }, [banner?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown) return null
  return (
    <div key={shown.id} className={`banner tone-${shown.tone}`}>
      <div className="banner-line" />
      <div className="banner-title">{shown.title}</div>
      {shown.sub && <div className="banner-sub">{shown.sub}</div>}
      <div className="banner-line" />
    </div>
  )
}

/* ───────── Destello de proeza de química ───────── */
export function FeatFlash() {
  const [feat, setFeat] = useState<{ id: string; key: number; actor?: string } | null>(null)
  useEffect(() => onFx((fx) => {
    if (fx.t === 'cancel') { setFeat(null); return }
    if (fx.t !== 'feat') return
    const key = Date.now()
    setFeat({ id: fx.featId, key, actor: fx.actor })
    setTimeout(() => setFeat((f) => (f?.key === key ? null : f)), 2600)
  }), [])
  if (!feat) return null
  const f = featById(feat.id)
  return (
    <div key={feat.key} className={`feat-flash k-${f?.kind}`}>
      <div className="feat-rays" />
      <div className="feat-icon">{f?.icon}</div>
      <div className="feat-name">{f?.name}</div>
      <div className="feat-cap">QUÍMICA{feat.actor ? ` · ${feat.actor}` : ''}</div>
    </div>
  )
}

/* ───────── Números flotantes de daño/curación por unidad ───────── */
export function useHpFloaters() {
  const [floats, setFloats] = useState<{ key: number; unitId: string; delta: number; crit?: boolean }[]>([])
  useEffect(() => onFx((fx) => {
    if (fx.t === 'cancel') { setFloats([]); return }
    if (fx.t !== 'hp') return
    const key = Date.now() + Math.random()
    setFloats((f) => [...f, { key, unitId: fx.unitId, delta: fx.delta, crit: fx.crit }])
    setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 1600)
  }), [])
  return floats
}

/** Sacudida al recibir daño. */
export function useHitFlash() {
  const [hit, setHit] = useState<Record<string, number>>({})
  useEffect(() => onFx((fx) => {
    if (fx.t !== 'hp' || fx.delta >= 0) return
    setHit((h) => ({ ...h, [fx.unitId]: Date.now() }))
  }), [])
  return hit
}

/* ───────── Resultado de una acción («¡Impacto! 7 de daño»), tras los dados ───────── */
export function OutcomeLayer() {
  const [o, setO] = useState<{ text: string; tone: string; key: number } | null>(null)
  useEffect(() => onFx((fx) => {
    if (fx.t === 'cancel') { setO(null); return }
    if (fx.t !== 'outcome') return
    const key = Date.now() + Math.random()
    setO({ text: fx.text, tone: fx.tone, key })
    setTimeout(() => setO((x) => (x?.key === key ? null : x)), 2600)
  }), [])
  if (!o) return null
  return <div key={o.key} className={`outcome-strip t-${o.tone}`}>{o.text}</div>
}
