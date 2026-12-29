/**
 * Estados: qué hace cada uno y cuánto dura. La duración se cuenta en turnos de la unidad afectada:
 * al empezar su turno se aplica el efecto (daño, perder el turno…) y se descuenta 1. Fuera de combate no corren.
 */
export interface ConditionDef {
  id: string
  name: string
  icon: string
  desc: string
  /** Turnos que dura por defecto. Sin valor: dura hasta que algo lo quite. */
  rounds?: number
  /** Lo gestiona el motor (no aparece en los botones del DM). */
  auto?: boolean
  /** Pierde su turno mientras lo tenga. */
  skipsTurn?: boolean
  /** Daño al empezar su turno. */
  dot?: number
  tone: 'bad' | 'good' | 'info'
}

export const CONDITION_LIST: ConditionDef[] = [
  { id: 'envenenado', name: 'Envenenado', icon: '☠', desc: '−2 DEF y 1 de daño al empezar su turno.', rounds: 3, dot: 1, tone: 'bad' },
  { id: 'quemado', name: 'Quemado', icon: '🔥', desc: '1 de daño al empezar su turno.', rounds: 2, dot: 1, tone: 'bad' },
  { id: 'aturdido', name: 'Aturdido', icon: '💫', desc: 'Pierde su próximo turno. Atacarle tiene ventaja.', rounds: 1, skipsTurn: true, tone: 'bad' },
  { id: 'dormido', name: 'Dormido', icon: '💤', desc: 'Pierde sus turnos; despierta al recibir daño. Atacarle tiene ventaja.', rounds: 3, skipsTurn: true, tone: 'bad' },
  { id: 'agotado', name: 'Agotado', icon: '⌛', desc: 'Pierde su próximo turno (por un talento o una regla).', rounds: 1, skipsTurn: true, tone: 'bad' },
  { id: 'derribado', name: 'Derribado', icon: '⤓', desc: 'Atacarle tiene ventaja hasta que se levante en su turno.', rounds: 1, tone: 'bad' },
  { id: 'cegado', name: 'Cegado', icon: '◌', desc: 'Ataca con desventaja.', rounds: 2, tone: 'bad' },
  { id: 'aterrado', name: 'Aterrado', icon: '😱', desc: 'Ataca y prueba con desventaja.', rounds: 2, tone: 'bad' },
  { id: 'maldito', name: 'Maldito', icon: '🜏', desc: 'Ataca y prueba con desventaja.', rounds: 3, tone: 'bad' },
  { id: 'enraizado', name: 'Enraizado', icon: '🌿', desc: 'No puede cambiar de fila.', rounds: 2, tone: 'bad' },
  { id: 'podredumbre', name: 'Podredumbre', icon: '🦠', desc: 'No recupera PV mientras dure.', rounds: 3, tone: 'bad' },
  { id: 'loco', name: 'Loco', icon: '🌀', desc: 'Lo interpreta el jugador según su dado de aguante; el DM lo quita.', tone: 'bad' },
  { id: 'oculto', name: 'Oculto', icon: '👤', desc: 'Ataca con ventaja. Se pierde al atacar.', tone: 'good' },
  { id: 'escudo rúnico', name: 'Escudo rúnico', icon: '🛡', desc: '+3 DEF.', rounds: 3, tone: 'good' },
  { id: 'motivado', name: 'Motivado', icon: '📯', desc: '+1 a ataques y pruebas hasta el fin del combate.', tone: 'good' },
  { id: 'formación', name: 'Formación', icon: '⚜', desc: 'Ventaja en sus tiradas y +2 DEF durante un asalto.', rounds: 1, tone: 'good' },
  { id: 'concentrado', name: 'Concentrado', icon: '🧘', desc: 'Su próximo hechizo tira con ventaja y duplica su POD.', tone: 'good' },
  { id: 'en guardia', name: 'En guardia', icon: '⛨', desc: '+2 DEF hasta su próximo turno (postura defensiva).', rounds: 1, auto: true, tone: 'good' },
  { id: 'guardia abierta', name: 'Guardia abierta', icon: '⚠', desc: 'Tras una pifia: todos los ataques contra él tienen ventaja hasta su próximo turno.', rounds: 1, tone: 'bad' },
  { id: 'incapacitado', name: 'Incapacitado', icon: '✚', desc: 'A 0 PV. Si nadie lo cura o estabiliza, muere al agotarse la cuenta.', auto: true, tone: 'bad' },
  { id: 'estable', name: 'Estable', icon: '♥', desc: 'Incapacitado pero fuera de peligro: la cuenta de muerte se detiene.', auto: true, tone: 'info' },
  { id: 'muerto', name: 'Muerto', icon: '✝', desc: 'Solo vuelve con una resurrección (Lágrima Primigenia, magia).', auto: true, tone: 'bad' },
]

export const CONDITIONS: Record<string, ConditionDef> = Object.fromEntries(CONDITION_LIST.map((c) => [c.id, c]))
/** Estados que el DM aplica a mano desde la ficha. */
export const MANUAL_CONDITIONS = CONDITION_LIST.filter((c) => !c.auto)
export const conditionInfo = (id: string): ConditionDef => CONDITIONS[id] ?? { id, name: id, icon: '•', desc: 'Estado personalizado.', tone: 'info' }

/** Asaltos que tiene un incapacitado antes de morir (regla de Meridyan). */
export const DEATH_ROUNDS = 10
/** Estados que solo tienen sentido dentro de un combate: se limpian al terminarlo. */
export const COMBAT_ONLY = new Set(['aturdido', 'agotado', 'derribado', 'cegado', 'aterrado', 'enraizado', 'en guardia', 'guardia abierta', 'formación', 'motivado', 'concentrado', 'escudo rúnico'])
