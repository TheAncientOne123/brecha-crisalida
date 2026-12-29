/**
 * La arena: sedes por edición, biomas del mapa global y eventos aleatorios.
 */
import type { DungeonTheme } from './monsters'

export type BiomeId = 'pradera' | 'bosque' | 'pantano' | 'ruinas' | 'salinas' | 'toxico' | 'montaña' | 'lago' | 'cenizas' | 'altar'
export interface Biome { id: BiomeId; name: string; color: string; dark: string; moveCost: number; effect: string; glyph: string }
export const BIOMES: Biome[] = [
  { id: 'pradera', name: 'Pradera', color: '#6f8f4e', dark: '#3e5530', moveCost: 1, effect: 'Sin efecto. Se ve venir a cualquiera.', glyph: '' },
  { id: 'bosque', name: 'Bosque', color: '#2f6b3a', dark: '#18391f', moveCost: 2, effect: '+2 Subterfugio. Emboscadas con ventaja.', glyph: '♣' },
  { id: 'pantano', name: 'Pantano', color: '#4e6b45', dark: '#26382a', moveCost: 2, effect: 'Ranamanos y salamandras +1 a todo; resto −10 MOV.', glyph: '≈' },
  { id: 'ruinas', name: 'Ruinas', color: '#8a7f6a', dark: '#4a4336', moveCost: 1, effect: 'Cobertura. 1 de cada 6 veces hay botín Común.', glyph: '⌂' },
  { id: 'salinas', name: 'Salinas', color: '#d8d2c0', dark: '#8f8a78', moveCost: 1, effect: 'Sin agua: −1 PV por día sin cantimplora. Gusanos de sal.', glyph: '∴' },
  { id: 'toxico', name: 'Bioma tóxico', color: '#7a5aa8', dark: '#3d2a5a', moveCost: 2, effect: 'Instinto CON 13 al entrar y cada turno o Envenenado. Botín Raro frecuente.', glyph: '☣' },
  { id: 'montaña', name: 'Riscos', color: '#6d6a72', dark: '#38363d', moveCost: 3, effect: 'Visión de 2 zonas. Caídas: 2d6.', glyph: '▲' },
  { id: 'lago', name: 'Lago', color: '#2b6d8f', dark: '#163a4d', moveCost: 3, effect: 'Solo nadando o en barca. Anfibios cruzan con coste 1.', glyph: '~' },
  { id: 'cenizas', name: 'Campo de ceniza', color: '#5a4038', dark: '#2d201c', moveCost: 1, effect: 'Las huellas quedan marcadas: cualquiera puede rastrearte.', glyph: '░' },
  { id: 'altar', name: 'Altar de los Cristales', color: '#e6c86e', dark: '#7a6326', moveCost: 1, effect: 'Centro de la sede. Llevar aquí los tres cristales termina la Criba.', glyph: '✦' },
]
export const biomeById = (id: BiomeId) => BIOMES.find((b) => b.id === id)!

export interface Venue {
  id: string; name: string; edition: string; desc: string
  biomeWeights: Partial<Record<BiomeId, number>>; dungeonThemes: [DungeonTheme, DungeonTheme, DungeonTheme]; signature: string
}
/** Sedes: la academia cambia la sede en cada edición. La primera Criba es la de esta campaña. */
export const VENUES: Venue[] = [
  { id: 'valle-ceniza', name: 'El Valle de Ceniza', edition: 'I', desc: 'Un valle volcánico sellado por la academia con una cúpula de niebla.', signature: 'Erupciones: cada 3 días una zona aleatoria se convierte en ceniza.',
    biomeWeights: { pradera: 2, cenizas: 4, ruinas: 2, montaña: 3, toxico: 1, bosque: 1 }, dungeonThemes: ['forja', 'osario', 'observatorio'] },
  { id: 'marisma-imperial', name: 'La Marisma Imperial', edition: 'II', desc: 'Lo que queda del corazón del imperio ranamano, medio hundido.', signature: 'Mareas: cada noche sube el agua y las zonas de pantano se vuelven lago.',
    biomeWeights: { pantano: 4, lago: 3, ruinas: 3, bosque: 2, toxico: 1, pradera: 1 }, dungeonThemes: ['hundidos', 'jardin', 'osario'] },
  { id: 'bosque-invertido', name: 'El Bosque Cabeza Abajo', edition: 'III', desc: 'Un antiguo bosque élfico deformado por las raíces de la Brecha.', signature: 'Raíces vivas: los caminos entre zonas cambian cada amanecer.',
    biomeWeights: { bosque: 5, pradera: 2, toxico: 2, ruinas: 1, lago: 1, pantano: 1 }, dungeonThemes: ['jardin', 'osario', 'forja'] },
  { id: 'cielo-roto', name: 'Los Restos del Cielo Roto', edition: 'IV', desc: 'Una llanura sembrada de restos de una ciudad aeriana caída.', signature: 'Lluvia de chatarra: al alba cae un objeto aeriano en una zona aleatoria (Raro).',
    biomeWeights: { salinas: 3, ruinas: 4, pradera: 2, montaña: 2, toxico: 1 }, dungeonThemes: ['observatorio', 'forja', 'hundidos'] },
]
export const venueById = (id: string) => VENUES.find((v) => v.id === id)

/* ───────── Eventos aleatorios (fase Alba o durante el turno del escuadrón) ───────── */
export type EventKind = 'bestia' | 'bioma' | 'catacumba' | 'suministro' | 'conclave' | 'escuadron' | 'brecha' | 'clima'
export interface ArenaEvent { id: string; name: string; kind: EventKind; weight: number; text: string; mechanics: string; icon: string }
export const EVENT_KINDS: Record<EventKind, { name: string; color: string }> = {
  bestia: { name: 'Ataque de bestias', color: '#d9534f' }, bioma: { name: 'Bioma hostil', color: '#7a5aa8' },
  catacumba: { name: 'Catacumba', color: '#a35ee8' }, suministro: { name: 'Suministros', color: '#5fbf6a' },
  conclave: { name: 'Cónclave', color: '#ff4d6d' }, escuadron: { name: 'Escuadrones', color: '#e0a03a' },
  brecha: { name: 'La Brecha', color: '#c38bff' }, clima: { name: 'Clima', color: '#4fb8ff' },
}
export const ARENA_EVENTS: ArenaEvent[] = [
  { id: 'jauria', name: 'La jauría', kind: 'bestia', weight: 3, icon: '🐺', text: 'Aullidos al oeste. El Cónclave ha soltado las bestias cribadoras.', mechanics: 'Combate: 1 Bestia cribadora + 1d4 Ratas de la Brecha contra el escuadrón en la zona más expuesta.' },
  { id: 'enjambre', name: 'Enjambre crisálida', kind: 'bestia', weight: 2, icon: '🦋', text: 'Una nube de polillas cubre el cielo.', mechanics: 'Todas las zonas de bosque y bioma tóxico: 2d4 Polillas de Esencia. Los hechiceros las atraen.' },
  { id: 'gusano', name: 'Temblor bajo la sal', kind: 'bestia', weight: 2, icon: '🪱', text: 'La tierra se mueve como si respirara.', mechanics: 'Un Gran gusano de sal emerge bajo el escuadrón en salinas o pantano.' },
  { id: 'niebla-toxica', name: 'Niebla tóxica', kind: 'bioma', weight: 3, icon: '☣', text: 'Una niebla violeta avanza desde la Brecha.', mechanics: 'Dos zonas adyacentes se vuelven bioma tóxico por un día. Quien esté dentro tira CON 13.' },
  { id: 'erupcion', name: 'Erupción', kind: 'bioma', weight: 1, icon: '🌋', text: 'Un estruendo y una columna de humo.', mechanics: 'Una zona se convierte en campo de ceniza. Quien esté dentro: 2d6 fuego, DES 13 mitad.' },
  { id: 'catacumba-abre', name: 'Las puertas se abren', kind: 'catacumba', weight: 2, icon: '⛩', text: 'Una catacumba abre una segunda entrada en otra zona.', mechanics: 'Nueva entrada a una catacumba en una zona aleatoria. El primero en entrar encuentra una sala de equipamiento extra.' },
  { id: 'catacumba-llama', name: 'La catacumba llama', kind: 'catacumba', weight: 1, icon: '🕳', text: 'Un Reclamado sueña con una puerta y siente que debe abrirla.', mechanics: 'Un Reclamado al azar tira SAB 13 o arrastra al escuadrón a la catacumba más cercana.' },
  { id: 'lluvia-cofres', name: 'Lluvia de cofres', kind: 'suministro', weight: 3, icon: '📦', text: 'Paracaídas de seda con el sello del gremio naranja.', mechanics: 'Tres cofres caen en zonas aleatorias (Refinado, Raro y Épico). Todos los escuadrones lo ven.' },
  { id: 'fuente', name: 'Fuente de savia', kind: 'suministro', weight: 2, icon: '⛲', text: 'El Círculo de la Savia hace brotar un manantial curativo.', mechanics: 'Una zona cura 1d6 PV por turno a quien esté en ella. Desaparece al anochecer.' },
  { id: 'banquete', name: 'El banquete', kind: 'conclave', weight: 2, icon: '🍷', text: 'El Cónclave Escarlata convoca un banquete en el centro.', mechanics: 'Todos los escuadrones que acudan al Altar comen gratis (curan todo) pero quedan expuestos un turno. Tregua obligatoria… hasta el postre.' },
  { id: 'cacería', name: 'Cacería anunciada', kind: 'conclave', weight: 2, icon: '🎯', text: 'El Cónclave pone precio a la cabeza de un escuadrón.', mechanics: 'El escuadrón con más cristales o más bajas causadas queda marcado: quien lo derrote gana 5 favores rojos.' },
  { id: 'ultimo-en-pie', name: 'Duelo de campeones', kind: 'conclave', weight: 1, icon: '⚔', text: 'Cada escuadrón debe enviar un campeón al Altar.', mechanics: 'Duelo uno contra uno. El ganador da a su escuadrón 3 Química; el perdedor no muere: queda inhabilitado un día.' },
  { id: 'traicion', name: 'Oferta de traición', kind: 'escuadron', weight: 2, icon: '🗡', text: 'Un mensajero ofrece algo a un Reclamado a cambio de vender a su escuadrón.', mechanics: 'El DM ofrece en secreto un objeto Épico a un jugador. Si acepta, el escuadrón pierde 4 Química cuando se descubra.' },
  { id: 'alianza', name: 'Alianza temporal', kind: 'escuadron', weight: 2, icon: '🤝', text: 'Otro escuadrón propone una tregua.', mechanics: 'Si aceptan, 2 días sin atacarse. Romperla antes: −3 Química y el gremio rojo lo celebra (+2 favores rojos).' },
  { id: 'susurro', name: 'El Durmiente susurra', kind: 'brecha', weight: 2, icon: '👁', text: 'Todos oyen una voz la misma noche.', mechanics: 'Cada Reclamado tira locura. Quien la escuche con atención aprende un secreto… y el representante gana 1 Mácula.' },
  { id: 'grieta', name: 'Grieta en la sede', kind: 'brecha', weight: 1, icon: '🕸', text: 'El suelo se abre y algo sale.', mechanics: 'Aparece El Heraldo de la Crisálida en una zona aleatoria.' },
  { id: 'tormenta', name: 'Tormenta eléctrica', kind: 'clima', weight: 2, icon: '⛈', text: 'Rayos sobre la arena.', mechanics: 'Armaduras de metal: 1d6 por turno en zonas abiertas. Las armas de fuego fallan con 1–3.' },
  { id: 'helada', name: 'Noche helada', kind: 'clima', weight: 2, icon: '❄', text: 'La temperatura cae en picado.', mechanics: 'Sin fuego ni refugio: −1d4 PV al amanecer. Compartir mantas o calor: +1 Química.' },
]
