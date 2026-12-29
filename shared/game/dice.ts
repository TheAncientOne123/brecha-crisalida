/** Dados del reglamento: fórmulas NdM±K y modos de d20 (ventaja, desventaja, rol enfatizado). */
export type RollMode = 'normal' | 'ventaja' | 'desventaja' | 'enfatizado'

export interface DieResult { sides: number; value: number; kept: boolean }
export interface RollResult {
  id: string
  formula: string
  mode: RollMode
  label: string
  actor?: string
  dice: DieResult[]
  modifier: number
  total: number
  natural?: number // d20 conservado
  outcome?: 'critico' | 'pifia' | 'exito' | 'fallo'
  target?: number
  at: number
}

const TERM = /([+-]?)\s*(\d*)d(\d+)|([+-]?)\s*(\d+)/gi

export function parseFormula(formula: string): { dice: { count: number; sides: number; sign: 1 | -1 }[]; modifier: number } | null {
  const clean = formula.replace(/\s+/g, '').toLowerCase()
  if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(clean)) return null
  const dice: { count: number; sides: number; sign: 1 | -1 }[] = []
  let modifier = 0
  for (const m of clean.matchAll(TERM)) {
    if (m[3]) {
      const count = Math.min(50, Number(m[2] || 1))
      const sides = Math.min(1000, Number(m[3]))
      if (sides < 2 || count < 1) return null
      dice.push({ count, sides, sign: m[1] === '-' ? -1 : 1 })
    } else if (m[5]) modifier += (m[4] === '-' ? -1 : 1) * Number(m[5])
  }
  return dice.length || modifier ? { dice, modifier } : null
}

export function roll(
  formula: string,
  opts: { mode?: RollMode; label?: string; actor?: string; target?: number; rand?: () => number; forceD20?: number; floorD20?: number } = {},
): RollResult | null {
  const parsed = parseFormula(formula)
  if (!parsed) return null
  const rand = opts.rand ?? Math.random
  const mode = opts.mode ?? 'normal'
  const d = (sides: number) => Math.floor(rand() * sides) + 1
  const dice: DieResult[] = []
  let sum = 0
  let natural: number | undefined
  for (const term of parsed.dice) {
    const isSingleD20 = term.sides === 20 && term.count === 1
    if (isSingleD20) {
      let a = opts.forceD20 ?? d(20)
      let b = d(20)
      if (opts.floorD20) {
        a = Math.max(a, opts.floorD20)
        b = Math.max(b, opts.floorD20)
      }
      let keep = a
      if (mode !== 'normal' && opts.forceD20 === undefined) {
        let keepFirst: boolean
        if (mode === 'ventaja') keepFirst = a >= b
        else if (mode === 'desventaja') keepFirst = a <= b
        else keepFirst = Math.abs(a - 10) >= Math.abs(b - 10) // enfatizado: el más lejano a 10
        keep = keepFirst ? a : b
        dice.push({ sides: 20, value: a, kept: keepFirst }, { sides: 20, value: b, kept: !keepFirst })
      } else dice.push({ sides: 20, value: keep, kept: true })
      natural = keep
      sum += term.sign * keep
    } else {
      for (let i = 0; i < term.count; i++) {
        const v = d(term.sides)
        dice.push({ sides: term.sides, value: v, kept: true })
        sum += term.sign * v
      }
    }
  }
  const total = sum + parsed.modifier
  let outcome: RollResult['outcome']
  if (natural === 20) outcome = 'critico'
  else if (natural === 1) outcome = 'pifia'
  else if (opts.target !== undefined) outcome = total >= opts.target ? 'exito' : 'fallo'
  return {
    id: Math.random().toString(36).slice(2, 10),
    formula, mode, label: opts.label ?? formula, actor: opts.actor,
    dice, modifier: parsed.modifier, total, natural, outcome, target: opts.target, at: Date.now(),
  }
}

/** Valor máximo de una fórmula (para críticos: daño máximo +1). */
export function maxOf(formula: string): number {
  const p = parseFormula(formula)
  if (!p) return 0
  return p.dice.reduce((s, t) => s + t.sign * t.count * t.sides, 0) + p.modifier
}
