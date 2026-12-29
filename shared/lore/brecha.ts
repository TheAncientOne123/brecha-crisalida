/**
 * Lore de La Brecha Crisálida: la capa nueva sobre Meridyan.
 * Fuente: idea principal del autor (diciembre 2026). Los nombres marcados como PROPUESTA son
 * sugerencias editables; el resto viene del texto del autor.
 */

export const BRAND = {
  name: 'La Brecha Crisálida',
  short: 'Brecha',
  tagline: 'Cada cincuenta años, la academia elige a quién arrojar contra el Durmiente.',
  eventName: 'La Criba', // PROPUESTA: nombre del torneo sangriento
  academy: 'Academia del Sello', // PROPUESTA: la academia construida sobre la prisión
  sorcerer: 'el Gran Hechicero', // el Cantar nunca registró su nombre
  sorcererEpithet: 'el Durmiente', // PROPUESTA
  contestants: 'Reclamados', // PROPUESTA: los participantes traídos por los emisarios
} as const

export const HISTORY = [
  {
    id: 'tiempos-oscuros',
    era: 'Hace 2000 años',
    title: 'Los Tiempos Oscuros',
    text: 'Meridyan quedó sumida durante una casi eternidad bajo el dominio del Gran Hechicero. Apenas quedan registros de esa época, salvo los de su final.',
  },
  {
    id: 'cantar',
    era: 'Final de los Tiempos Oscuros',
    title: 'El Cantar de los Héroes Primigenios',
    text: 'Historias, registros y dibujos relatan a un grupo de héroes de origen desconocido que se enfrentó al Gran Hechicero. Todos los fragmentos encontrados narran la travesía, pero ninguno su final.',
  },
  {
    id: 'mentira',
    era: 'Siglos después',
    title: 'El final inventado',
    text: 'Los magos académicos encontraron el lugar de la última batalla. Escribieron un final heroico para cerrar el misterio y ocultar la verdad, y así convirtieron una amenaza en un cuento para dormir.',
  },
  {
    id: 'verdad',
    era: 'La verdad',
    title: 'El sello de esencia',
    text: 'Los héroes nunca vencieron al hechicero. Dieron su vida para sellarlo en una prisión hecha de su propia esencia. Para vigilarla día y noche, se construyó encima la academia de magia.',
  },
  {
    id: 'guerra',
    era: 'Era actual',
    title: 'Después de la guerra',
    text: 'Humanos y enanos gobiernan tras la guerra. Los elfos fueron esclavizados, los ranamanos perdieron su imperio y los aerianos vigilan desde el cielo. Ninguna nación conoce lo que hay bajo la academia.',
  },
  {
    id: 'brecha',
    era: 'Ahora',
    title: 'La Brecha Crisálida',
    text: 'La prisión se debilita. Su superficie se abre como una crisálida y ya se puede entrar a enfrentar al Durmiente. Los mejores magos entraron y nunca regresaron.',
  },
  {
    id: 'emisarios',
    era: 'Ahora',
    title: 'Los emisarios',
    text: 'Para no revelar el secreto a las naciones, la academia envió emisarios magos a todos los rincones. Cada uno debe encontrar a su candidato y regresar. Reunidos todos, se forman equipos al azar y se les somete a pruebas mortales.',
  },
  {
    id: 'criba',
    era: 'Ahora',
    title: 'La Criba',
    text: 'Un evento sangriento elige al mejor equipo, el que enfrentará al hechicero para encerrarlo otros cincuenta años. Los Reclamados no son personas honorables: llegaron aquí por sus actos. Ninguno es del todo bueno ni del todo un monstruo, aunque en la arena cualquiera puede convertirse en uno.',
  },
] as const

export const CRIBA_RULES = [
  { id: 'equipos', title: 'Escuadrones', text: 'Los Reclamados se agrupan al azar en escuadrones. Cada escuadrón tiene un Representante: un mago de la academia que juega la partida política desde fuera.' },
  { id: 'sede', title: 'La sede', text: 'Cada edición se juega en una sede distinta, con biomas, amenazas y tres catacumbas propias.' },
  { id: 'dia', title: 'El día', text: 'Cada día tiene fases: Alba (evento), Escuadrones (moverse, explorar, combatir), Representantes (gremios) y Noche (descanso y química).' },
  { id: 'cristales', title: 'Victoria por cristales', text: 'Gana el escuadrón que lleve los tres Cristales Primigenios al Altar del centro. Cada cristal está en el corazón de una catacumba y lo custodia su jefe.' },
  { id: 'aniquilacion', title: 'Victoria por aniquilación', text: 'También gana el último escuadrón en pie, con todos los demás muertos o inhabilitados.' },
  { id: 'arsenal', title: 'Arsenal', text: 'En la arena hay armas blancas, armas de fuego, armas mágicas y equipo. Los Reclamados traen sus propios hechizos, que el equipo puede potenciar.' },
] as const

export const DAY_PHASES = [
  { id: 'alba', name: 'Alba', icon: '☼', desc: 'El Cónclave anuncia el evento del día.' },
  { id: 'escuadrones', name: 'Turno de escuadrones', icon: '⚔', desc: 'Moverse, explorar, entrar a catacumbas, enfrentarse.' },
  { id: 'representantes', name: 'Turno de representantes', icon: '♛', desc: 'Audiencias con los gremios, misiones y favores.' },
  { id: 'noche', name: 'Noche', icon: '☾', desc: 'Descanso, heridas y química del escuadrón.' },
] as const
export type DayPhaseId = (typeof DAY_PHASES)[number]['id']
