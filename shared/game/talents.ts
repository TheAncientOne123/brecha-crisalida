/**
 * Qué hace el motor con cada talento. Tres tipos:
 *  - pasivo:    el motor lo aplica solo (modificadores, crítico ampliado, ventaja…).
 *  - accion:    aparece en la pestaña «Talento» del panel de acción y se resuelve con «Tirar».
 *  - narrativo: depende de la escena; el DM lo resuelve (opcionalmente con una prueba).
 * Los bonos numéricos fijos (+1 CAR, +2 Supervivencia…) ya están en TALENT_MODIFIERS y siempre cuentan.
 */
import type { AttrKey, SkillKey } from '../lore/lore'

export type TalentTarget = 'propio' | 'aliado' | 'aliados' | 'enemigo'
export interface TalentAction {
  name: string
  target: TalentTarget
  effect: 'cura' | 'escudo' | 'estado' | 'estado-grupo' | 'invocar' | 'dar' | 'prueba'
  dice?: string
  condition?: string
  /** Prueba previa (1d20 + mod contra CD o DEF): si falla, no hay efecto. */
  check?: AttrKey | SkillKey | 'conjuro'
  vsDef?: boolean
  /** Usos por día o por combate. Sin valor: ilimitado (cuesta la acción). */
  uses?: { per: 'dia' | 'combate'; n: number }
  /** Requisito para usarlo. */
  requires?: 'mitad-pv' | 'mana' | 'noche'
  /** Texto corto para el panel. */
  summary: string
}
export interface TalentRule {
  kind: 'pasivo' | 'accion' | 'narrativo'
  /** Qué hace el motor (o qué debe decidir el DM). */
  engine: string
  action?: TalentAction
}

export const TALENT_RULES: Record<string, TalentRule> = {
  // ── Enano
  'diplomacia-dorada': { kind: 'pasivo', engine: '+1 CAR siempre aplicado.' },
  'estirpe-legendaria': { kind: 'pasivo', engine: 'Ventaja automática en pruebas de Fuerza.' },
  'sentido-subterraneo': { kind: 'pasivo', engine: '+1 Instinto y +1 Alerta siempre aplicados.' },
  'maestria-forja': { kind: 'accion', engine: 'Reparar: prueba de DES; el resultado se suma a 1d8 para valorar la reparación.', action: { name: 'Reparar equipo', target: 'aliado', effect: 'prueba', check: 'DES', dice: '1d8', summary: 'Prueba de DES + 1d8 de calidad.' } },
  // ── Elfo
  'pies-zorro': { kind: 'accion', engine: 'Sigilo: prueba de Subterfugio; con éxito queda Oculto (ventaja en su próximo ataque).', action: { name: 'Moverse sin ser visto', target: 'propio', effect: 'estado', condition: 'oculto', check: 'subterfugio', summary: 'Subterfugio contra la CD: si sale, quedas Oculto.' } },
  'ojos-halcon': { kind: 'pasivo', engine: '+1 Alerta siempre aplicado.' },
  'escape-serpiente': { kind: 'pasivo', engine: 'Si recibe más de 10 de daño de golpe, tira 1d10: 1–2 recibe el daño completo, 3–8 recibe solo lo que marque el dado, 9–10 lo esquiva. Después pierde su turno.' },
  'sabiduria-ancestral': { kind: 'pasivo', engine: '+1 SAB y +1 Manipulación siempre aplicados.' },
  // ── Autónomo
  'recarga-solar': { kind: 'narrativo', engine: 'Se recarga al sol: el DM decide cuándo hay luz suficiente.' },
  'protocolo-combate': { kind: 'pasivo', engine: 'Crítico con 18–20 y ventaja en todas sus tiradas de ataque.' },
  'modulo-curacion': { kind: 'accion', engine: 'Elabora unas Vendas (1d4) para un aliado, 3 veces por día.', action: { name: 'Elaborar vendas', target: 'aliado', effect: 'dar', uses: { per: 'dia', n: 3 }, summary: 'Entrega unas Vendas (cura 1d4). 3 por día.' } },
  'reparacion-automatica': { kind: 'accion', engine: 'Con la mitad de PV o menos: se cura 1d8 a cambio de su turno (un 1 natural no cura nada).', action: { name: 'Autorreparación', target: 'propio', effect: 'cura', dice: '1d8', requires: 'mitad-pv', summary: 'Cura 1d8 (1 = falla). Solo con la mitad de PV o menos.' } },
  // ── Humano
  'espiritu-inquebrantable': { kind: 'pasivo', engine: '+1 FUE, CON, DES y DEF siempre aplicados.' },
  'lider-nato': { kind: 'accion', engine: 'Arenga: todos los aliados del combate quedan Motivados (+1 a ataques y pruebas) hasta el final. Recarga: 1 día.', action: { name: 'Arenga', target: 'aliados', effect: 'estado-grupo', condition: 'motivado', uses: { per: 'dia', n: 1 }, summary: 'Aliados +1 a ataques y pruebas el resto del combate. 1 por día.' } },
  'todo-terreno': { kind: 'pasivo', engine: '+2 Supervivencia y +1 Instinto siempre aplicados.' },
  'genio-cuna': { kind: 'pasivo', engine: '+2 INT y +1 SAB siempre aplicados.' },
  // ── Salamandra
  'adaptacion-anfibia': { kind: 'pasivo', engine: '+1 a todos los atributos. +3 a sus tiradas cuando el combate es en pantano o lago.' },
  'regeneracion-vivida': { kind: 'accion', engine: 'Recupera 1d5 PV al terminar cada combate. En combate puede curarse 1d5 a cambio de su turno.', action: { name: 'Regenerarse', target: 'propio', effect: 'cura', dice: '1d5', summary: 'Cura 1d5 a cambio del turno. Además se cura solo al terminar cada combate.' } },
  'maestro-camuflaje': { kind: 'accion', engine: 'Camuflaje: prueba de Subterfugio; con éxito queda Oculto.', action: { name: 'Camuflarse', target: 'propio', effect: 'estado', condition: 'oculto', check: 'subterfugio', summary: 'Subterfugio contra la CD: si sale, quedas Oculto.' } },
  'sanacion-acuatica': { kind: 'accion', engine: 'Cura 1d8 a un aliado con agua.', action: { name: 'Sanación acuática', target: 'aliado', effect: 'cura', dice: '1d8', summary: 'Cura 1d8 a un aliado.' } },
  // ── Ranamano
  'maestro-oficios': { kind: 'narrativo', engine: '+1 a los modificadores de cualquier clase: el DM lo aplica cuando actúa fuera de su clase.' },
  'agilidad-anfibia': { kind: 'pasivo', engine: '+1 DES siempre aplicado.' },
  'superviviente-pantano': { kind: 'pasivo', engine: '+2 Supervivencia, +1 Alerta y +1 Instinto siempre aplicados.' },
  'gloton-voraz': { kind: 'narrativo', engine: 'Puede tragar y guardar objetos enormes: el DM decide qué cabe.' },
  // ── Aeriano
  'ingeniero-celestial': { kind: 'accion', engine: 'Crear un dispositivo: prueba de INT; el DM decide qué consigue según su trasfondo.', action: { name: 'Crear dispositivo', target: 'propio', effect: 'prueba', check: 'INT', summary: 'Prueba de INT; el DM narra el dispositivo.' } },
  'aura-autoridad': { kind: 'pasivo', engine: '+1 CAR, Comunicación y Manipulación siempre aplicados.' },
  'dominacion-aerea': { kind: 'narrativo', engine: '+1 ATQ (aplicado). En el aire suma además +1 FUE, DES y daño: el DM concede la ventaja de altura.' },
  'control-aereo': { kind: 'accion', engine: 'Manipular el viento: prueba de SAB. Puede herir a aliados (el DM decide).', action: { name: 'Control del viento', target: 'propio', effect: 'prueba', check: 'SAB', summary: 'Prueba de SAB; el DM narra el efecto.' } },
  // ── Guerrero
  'maestria-armas': { kind: 'pasivo', engine: '+1 ATQ y +1 de daño con cualquier arma.' },
  'escudo-protector': { kind: 'pasivo', engine: '+1 DEF y +1 CON siempre aplicados.' },
  'furia-batalla': { kind: 'pasivo', engine: '+1 FUE y +1 DES siempre aplicados.' },
  // ── Ladrón
  'guantes-blancos': { kind: 'accion', engine: 'Abrir cerraduras o mecanismos en silencio: prueba de Subterfugio.', action: { name: 'Forzar mecanismo', target: 'propio', effect: 'prueba', check: 'subterfugio', summary: 'Subterfugio contra la CD de la cerradura.' } },
  'maestro-sigilo': { kind: 'pasivo', engine: '+2 Subterfugio siempre aplicado.' },
  'parkour': { kind: 'accion', engine: 'Escalar o escapar: prueba de DES.', action: { name: 'Parkour', target: 'propio', effect: 'prueba', check: 'DES', summary: 'Prueba de DES para trepar o huir.' } },
  // ── Bardo
  'encanto-melodico': { kind: 'pasivo', engine: '+2 Manipulación y +2 CAR siempre aplicados.' },
  'historias-inspiradoras': { kind: 'accion', engine: 'Relato inspirador: cura 2d8 a un aliado.', action: { name: 'Relato inspirador', target: 'aliado', effect: 'cura', dice: '2d8', summary: 'Cura 2d8 a un aliado.' } },
  'mente-aguda': { kind: 'pasivo', engine: '+1 Instinto y +1 INT siempre aplicados.' },
  // ── Hechicero
  'concentracion': { kind: 'accion', engine: 'Gasta su turno en concentrarse: el próximo hechizo tira con ventaja y duplica el POD.', action: { name: 'Concentrarse', target: 'propio', effect: 'estado', condition: 'concentrado', summary: 'Pierdes este turno; tu próximo hechizo va con ventaja y POD×2.' } },
  'sabiduria-magica': { kind: 'pasivo', engine: '+1 Alerta y +1 Instinto siempre aplicados.' },
  'reserva-esencia': { kind: 'pasivo', engine: '+5 de maná máximo a cambio de 1 PV máximo.' },
  // ── Cazarrecompensas
  'rastreador-incansable': { kind: 'pasivo', engine: '+1 CON, +1 DES y +2 Supervivencia siempre aplicados.' },
  'superviviente-letal': { kind: 'pasivo', engine: 'Las pruebas de Supervivencia son éxito automático.' },
  'negociador-contratos': { kind: 'pasivo', engine: '+2 CAR y +1 Comunicación siempre aplicados.' },
  // ── Talentos de hechicero por raza
  'veneno-etereo': { kind: 'accion', engine: 'Infunde veneno mágico: tirada de conjuro contra la DEF; si impacta, el blanco queda Envenenado.', action: { name: 'Veneno etéreo', target: 'enemigo', effect: 'estado', condition: 'envenenado', check: 'conjuro', vsDef: true, summary: 'Conjuro contra DEF: si impacta, Envenenado (3 turnos).' } },
  'aliento-nebulo': { kind: 'accion', engine: 'Bruma mística: todos los aliados del combate quedan Ocultos.', action: { name: 'Aliento nébulo', target: 'aliados', effect: 'estado-grupo', condition: 'oculto', uses: { per: 'combate', n: 1 }, summary: 'Todos tus aliados quedan Ocultos. 1 por combate.' } },
  'carapacho-acuatico': { kind: 'accion', engine: 'Esfera de agua: el aliado recibe un escudo que absorbe 10 de daño.', action: { name: 'Carapacho acuático', target: 'aliado', effect: 'escudo', dice: '10', summary: 'Escudo que absorbe los próximos 10 de daño.' } },
  'llamada-leviatan': { kind: 'accion', engine: 'Invoca una salamandra gigante (25 PV, ATQ +10, 1d10) que lucha en su bando. Gasta todo el maná.', action: { name: 'Llamada del Leviatán', target: 'propio', effect: 'invocar', requires: 'mana', summary: 'Invoca una salamandra gigante aliada. Gasta todo tu maná.' } },
  'metamorfosis-silvestre': { kind: 'accion', engine: 'Transformarse: prueba de CON; el DM decide el animal y sus sentidos.', action: { name: 'Metamorfosis', target: 'propio', effect: 'prueba', check: 'CON', summary: 'Prueba de CON; el DM narra la forma animal.' } },
  'ilusion-lunar': { kind: 'accion', engine: 'Ilusión potente (solo de noche): prueba de CAR.', action: { name: 'Ilusión lunar', target: 'propio', effect: 'prueba', check: 'CAR', requires: 'noche', summary: 'Prueba de CAR. Solo en la fase de Noche.' } },
  'poderes-elementales': { kind: 'accion', engine: 'Controlar los elementos: prueba de INT; el DM narra el efecto.', action: { name: 'Poder elemental', target: 'propio', effect: 'prueba', check: 'INT', summary: 'Prueba de INT; el DM narra el efecto.' } },
}

export const talentRule = (id: string): TalentRule => TALENT_RULES[id] ?? { kind: 'narrativo', engine: 'Sin automatizar: lo resuelve el DM.' }
export const KIND_LABEL: Record<TalentRule['kind'], { label: string; icon: string; desc: string }> = {
  pasivo: { label: 'Automático', icon: '⚙', desc: 'El motor lo aplica solo.' },
  accion: { label: 'Acción', icon: '▶', desc: 'Se usa desde el panel de acción.' },
  narrativo: { label: 'A criterio del DM', icon: '✎', desc: 'Depende de la escena.' },
}
