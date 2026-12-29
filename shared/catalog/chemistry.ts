/**
 * QUÍMICA: el corazón de La Criba.
 *
 * Dos capas:
 *  1. Reserva de Química (moneda del escuadrón). Se gana y se gasta en Proezas.
 *  2. Sintonía (nivel 0–5) = total de Química ganada en la edición (no baja al gastar).
 *     La Sintonía desbloquea Proezas más poderosas. Un escuadrón que gasta mucho no pierde nivel;
 *     uno que se traiciona sí pierde reserva y puede perder Sintonía.
 *  Además, Vínculos entre pares de Reclamados (0–3): habilitan Combos entre esos dos.
 *
 * La Química convierte las decisiones narrativas (ayudar, sacrificarse, perdonar) en poder
 * mecánico, para que sobrevivir juntos sea la mejor estrategia… hasta que deja de serlo.
 */

export const SYNC_LEVELS = [
  { level: 0, name: 'Desconocidos', at: 0, desc: 'Un grupo de criminales que se vigilan entre sí.' },
  { level: 1, name: 'Compañeros', at: 3, desc: 'Se cubren las espaldas cuando conviene.' },
  { level: 2, name: 'Escuadrón', at: 7, desc: 'Se mueven sin hablar.' },
  { level: 3, name: 'Hermandad', at: 12, desc: 'Arriesgarían la vida por el otro.' },
  { level: 4, name: 'Juramentados', at: 18, desc: 'Sus nombres empiezan a sonar en el Cónclave.' },
  { level: 5, name: 'Leyenda', at: 25, desc: 'Como los Héroes Primigenios. La arena lo nota.' },
] as const
export const syncLevel = (earned: number) => [...SYNC_LEVELS].reverse().find((l) => earned >= l.at)!

/* ───────── Cómo se gana ───────── */
export interface ChemSource { id: string; name: string; amount: number; desc: string; bond?: boolean }
export const CHEM_GAINS: ChemSource[] = [
  { id: 'dia', name: 'Sobrevivir el día juntos', amount: 1, desc: 'Al cerrar la Noche, si nadie del escuadrón abandonó a otro.' },
  { id: 'gesto', name: 'Gesto', amount: 1, desc: 'Un Reclamado ayuda a otro asumiendo un coste propio (comparte su poción, cubre su retirada).', bond: true },
  { id: 'sacrificio', name: 'Sacrificio', amount: 2, desc: 'Recibir un golpe por otro, quedarse atrás para que huyan, renunciar a un botín.', bond: true },
  { id: 'confesion', name: 'Confesión', amount: 1, desc: 'En la Noche, un Reclamado cuenta por qué lo reclamaron. Una vez por Reclamado.', bond: true },
  { id: 'victoria', name: 'Victoria coordinada', amount: 1, desc: 'Ganar un combate en el que todos actuaron.' },
  { id: 'cristal', name: 'Reclamar un cristal', amount: 2, desc: 'El escuadrón saca un cristal primigenio de su relicario.' },
  { id: 'proeza', name: 'Proeza cumplida', amount: 1, desc: 'Un Evento Especial con veredicto Épico devuelve 1 de Química.' },
]
export const CHEM_LOSSES: ChemSource[] = [
  { id: 'abandono', name: 'Abandono', amount: -3, desc: 'Dejar a un compañero caído pudiendo salvarlo. También baja la Sintonía en 1 nivel.' },
  { id: 'robo', name: 'Robo interno', amount: -2, desc: 'Quedarse algo del escuadrón a escondidas (cuando se descubre).' },
  { id: 'traicion', name: 'Traición', amount: -4, desc: 'Aceptar un trato que perjudica al escuadrón.' },
  { id: 'discusion', name: 'Ruptura', amount: -1, desc: 'Una discusión que termina en golpes o en división del grupo.' },
]

/* ───────── En qué se gasta: Proezas ───────── */
export interface Feat { id: string; name: string; cost: number; minSync: number; icon: string; kind: 'dados' | 'combate' | 'narrativa' | 'rescate'; effect: string; dmNote?: string }
export const FEATS: Feat[] = [
  { id: 'sincronia', name: 'Sincronía', cost: 1, minSync: 0, icon: '↻', kind: 'dados', effect: 'Repetir una tirada propia o de un aliado.' },
  { id: 'respaldo', name: 'Respaldo', cost: 1, minSync: 0, icon: '🤝', kind: 'dados', effect: 'Describir cómo ayudas: el aliado tira con ventaja.' },
  { id: 'escudo-humano', name: 'Escudo humano', cost: 2, minSync: 1, icon: '🛡', kind: 'combate', effect: 'Recibir el ataque dirigido a un aliado adyacente (genera Vínculo).' },
  { id: 'tirada-firme', name: 'Tirada firme', cost: 2, minSync: 1, icon: '⚓', kind: 'dados', effect: 'El próximo d20 del escuadrón no puede bajar de 10.' },
  { id: 'relevo', name: 'Relevo', cost: 2, minSync: 1, icon: '⇄', kind: 'combate', effect: 'Dos Reclamados intercambian su lugar en la iniciativa y su posición.' },
  { id: 'combo', name: 'Combo', cost: 3, minSync: 2, icon: '✦', kind: 'combate', effect: 'Dos Reclamados con Vínculo 1+ actúan a la vez: una tirada con el ATQ más alto +2; si impacta, suman los dos daños.', dmNote: 'Pídeles que describan el combo. Con Vínculo 3, el combo es crítico automático.' },
  { id: 'golpe-asegurado', name: 'Golpe asegurado', cost: 4, minSync: 2, icon: '☄', kind: 'dados', effect: 'El próximo d20 de un Reclamado es un 20 natural.' },
  { id: 'ultimo-aliento', name: 'Último aliento', cost: 5, minSync: 3, icon: '❤', kind: 'rescate', effect: 'Un aliado a 0 PV se levanta con 1d4 + nivel PV y actúa de inmediato.' },
  { id: 'evento-especial', name: 'Evento Especial', cost: 6, minSync: 3, icon: '✧', kind: 'narrativa',
    effect: 'El escuadrón describe una jugada usando a todos sus miembros. El DM da su veredicto: Épico (ocurre sin tirar), Bueno (ocurre con ventaja, se devuelve la mitad) o Insuficiente (no ocurre y no se gasta).',
    dmNote: 'Valora: ¿usa a todos? ¿encaja con sus trasfondos y el entorno? ¿es arriesgado? ¿es memorable? Si cumple tres de cuatro, es Épico.' },
  { id: 'formacion', name: 'Formación primigenia', cost: 7, minSync: 4, icon: '⚜', kind: 'combate', effect: 'Durante un asalto completo, todo el escuadrón tiene ventaja y +2 DEF.' },
  { id: 'leyenda', name: 'Hazaña legendaria', cost: 10, minSync: 5, icon: '👑', kind: 'narrativa', effect: 'El escuadrón decide el resultado de una escena entera (no la muerte de un jefe de un golpe: sí su derrota en esta fase).', dmNote: 'La pantalla escénica muestra una cinemática. Momento de campaña.' },
]
export const featById = (id: string) => FEATS.find((f) => f.id === id)

/* ───────── Vínculos entre pares ───────── */
export const BOND_LEVELS = [
  { level: 0, name: 'Sin vínculo', effect: '—' },
  { level: 1, name: 'Confianza', effect: 'Pueden hacer Combos juntos.' },
  { level: 2, name: 'Lealtad', effect: 'Respaldo cuesta 0 entre ellos una vez por día.' },
  { level: 3, name: 'Pacto de sangre', effect: 'Sus Combos son críticos automáticos. Si uno muere, el otro gana +2 a todo hasta el final del combate.' },
] as const
export const BOND_RULE = 'Cada Gesto, Sacrificio o Confesión dirigido a otro Reclamado suma 1 punto de vínculo entre ambos. Con 2 puntos, Confianza; con 4, Lealtad; con 7, Pacto de sangre.'
export const bondLevel = (points: number) => (points >= 7 ? 3 : points >= 4 ? 2 : points >= 2 ? 1 : 0)

/* ───────── Química NPC: escuadrones rivales ───────── */
export const NPC_CHEM_BY_DIFFICULTY = { facil: 0, normal: 3, dificil: 7, elite: 12, legendario: 18 } as const

/** Qué automatiza el motor en cada proeza y qué datos necesita el DM para lanzarla. */
export const FEAT_AUTO: Record<string, { needs: ('actor' | 'partner' | 'enemy')[]; engine: string; labels?: { actor?: string; partner?: string } }> = {
  sincronia: { needs: [], engine: 'Repite la última acción resuelta con dados nuevos (deshace su resultado y la vuelve a tirar).' },
  respaldo: { needs: [], engine: 'La próxima tirada de d20 del escuadrón va con ventaja.' },
  'escudo-humano': { needs: ['actor', 'partner'], engine: 'El próximo ataque contra el protegido lo recibe el protector, y suman +1 de Vínculo.', labels: { actor: 'Protector', partner: 'Protegido' } },
  'tirada-firme': { needs: [], engine: 'El próximo d20 del escuadrón no puede bajar de 10.' },
  relevo: { needs: ['actor', 'partner'], engine: 'Intercambia su puesto en la iniciativa y su fila.', labels: { actor: 'Uno', partner: 'Otro' } },
  combo: { needs: ['actor', 'partner', 'enemy'], engine: 'Tira ya: el ATQ más alto +2; si impacta, suma el daño de las dos armas. Requiere Vínculo 1+.', labels: { actor: 'Primero', partner: 'Segundo' } },
  'golpe-asegurado': { needs: [], engine: 'El próximo d20 del escuadrón es un 20 natural.' },
  'ultimo-aliento': { needs: ['partner'], engine: 'El aliado incapacitado se levanta con 1d4 + nivel PV y actúa justo después del turno actual.', labels: { partner: 'Aliado caído' } },
  'evento-especial': { needs: ['actor'], engine: 'Según tu veredicto: Épico ocurre sin dados y devuelve 1; Bueno da ventaja y cuesta la mitad; Insuficiente no cuesta nada.', labels: { actor: 'Quién lo propone' } },
  formacion: { needs: [], engine: 'Todo el escuadrón en combate gana ventaja y +2 DEF durante un asalto.' },
  leyenda: { needs: ['actor'], engine: 'Narrativa: el escuadrón decide la escena. El motor solo cobra y lo anuncia.', labels: { actor: 'Quién la inicia' } },
}
