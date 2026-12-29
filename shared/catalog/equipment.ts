/**
 * Catálogo de equipamiento de La Criba.
 * - Base: armas y armaduras del reglamento de Meridyan + armas de fuego y focos arcanos nuevos.
 * - Cada base existe en los tiers Común → Refinado → Raro (generados con reglas fijas).
 * - Épico y Legendario son piezas únicas escritas a mano.
 * - La categoría define qué clases pueden usarlo (un guerrero no aprovecha un bastón arcano).
 */
import type { ClassId } from '../lore/lore'

export type Tier = 'comun' | 'refinado' | 'raro' | 'epico' | 'legendario'
export const TIERS: { id: Tier; name: string; color: string; atq: number; dmg: number; def: number; pod: number; price: number }[] = [
  { id: 'comun', name: 'Común', color: '#b8b2a6', atq: 0, dmg: 0, def: 0, pod: 0, price: 1 },
  { id: 'refinado', name: 'Refinado', color: '#5fbf6a', atq: 1, dmg: 0, def: 0, pod: 1, price: 3 },
  { id: 'raro', name: 'Raro', color: '#4d8fe0', atq: 1, dmg: 1, def: 1, pod: 2, price: 8 },
  { id: 'epico', name: 'Épico', color: '#a35ee8', atq: 2, dmg: 2, def: 1, pod: 4, price: 20 },
  { id: 'legendario', name: 'Legendario', color: '#ff9a2e', atq: 3, dmg: 3, def: 2, pod: 6, price: 50 },
]
export const tierById = (t: Tier) => TIERS.find((x) => x.id === t)!

export type Slot = 'arma' | 'armadura' | 'escudo' | 'accesorio' | 'consumible' | 'herramienta'
export type Category =
  | 'espada' | 'hacha' | 'contundente' | 'asta' | 'daga' // blancas
  | 'arco' | 'ballesta' | 'arrojadiza' // proyectil
  | 'fuego' // pólvora
  | 'foco' | 'grimorio' | 'instrumento' // mágicas
  | 'ligera' | 'media' | 'pesada' | 'tunica' | 'escudo' // protección
  | 'accesorio' | 'consumible' | 'herramienta'

export const CATEGORY_INFO: Record<Category, { name: string; family: 'blanca' | 'proyectil' | 'fuego' | 'magica' | 'proteccion' | 'otro' }> = {
  espada: { name: 'Espada', family: 'blanca' }, hacha: { name: 'Hacha', family: 'blanca' },
  contundente: { name: 'Contundente', family: 'blanca' }, asta: { name: 'Asta', family: 'blanca' },
  daga: { name: 'Daga', family: 'blanca' }, arco: { name: 'Arco', family: 'proyectil' },
  ballesta: { name: 'Ballesta', family: 'proyectil' }, arrojadiza: { name: 'Arrojadiza', family: 'proyectil' },
  fuego: { name: 'Arma de fuego', family: 'fuego' }, foco: { name: 'Foco arcano', family: 'magica' },
  grimorio: { name: 'Grimorio', family: 'magica' }, instrumento: { name: 'Instrumento', family: 'magica' },
  ligera: { name: 'Armadura ligera', family: 'proteccion' }, media: { name: 'Armadura media', family: 'proteccion' },
  pesada: { name: 'Armadura pesada', family: 'proteccion' }, tunica: { name: 'Túnica arcana', family: 'proteccion' },
  escudo: { name: 'Escudo', family: 'proteccion' }, accesorio: { name: 'Accesorio', family: 'otro' },
  consumible: { name: 'Consumible', family: 'otro' }, herramienta: { name: 'Herramienta', family: 'otro' },
}

/** Competencias: qué categorías aprovecha cada clase. Accesorios, consumibles y herramientas: todas. */
export const CLASS_PROFICIENCY: Record<ClassId, Category[]> = {
  guerrero: ['espada', 'hacha', 'contundente', 'asta', 'daga', 'arco', 'ballesta', 'arrojadiza', 'fuego', 'ligera', 'media', 'pesada', 'escudo'],
  ladron: ['daga', 'espada', 'arco', 'ballesta', 'arrojadiza', 'fuego', 'ligera'],
  bardo: ['daga', 'espada', 'arrojadiza', 'instrumento', 'foco', 'ligera', 'media'],
  hechicero: ['foco', 'grimorio', 'daga', 'tunica', 'ligera'],
  cazarecompensas: ['espada', 'hacha', 'asta', 'daga', 'arco', 'ballesta', 'arrojadiza', 'fuego', 'ligera', 'media'],
  aventurero: ['espada', 'hacha', 'contundente', 'asta', 'daga', 'arco', 'ballesta', 'arrojadiza', 'fuego', 'instrumento', 'ligera', 'media', 'escudo'],
}
const UNIVERSAL: Category[] = ['accesorio', 'consumible', 'herramienta']

export interface Item {
  id: string
  name: string
  tier: Tier
  slot: Slot
  category: Category
  damage?: string // dados de daño (armas)
  atq?: number
  dmgBonus?: number
  def?: number
  movCost?: number // coste de MOV al usar / llevar
  pod?: number // poder de hechizo: se suma a la tirada y al efecto de los hechizos
  mana?: number
  range?: string
  shots?: number
  reload?: number // MOV extra para recargar (armas de fuego)
  hands?: 1 | 2
  properties: string[]
  effect?: string // efecto especial (Raro+)
  lore?: string
  price: number // en coronas de la Criba (moneda de los mercaderes de catacumba)
  classes?: ClassId[] // restricción adicional a la categoría
  spellAffinity?: SpellSchool[] // escuelas que potencia
}

export type SpellSchool = 'elemental' | 'sanacion' | 'ilusion' | 'proteccion' | 'necromancia' | 'invocacion' | 'maleficencia' | 'cancion'

interface Base {
  key: string; name: string; slot: Slot; category: Category; damage?: string; def?: number; movCost?: number
  pod?: number; mana?: number; range?: string; shots?: number; reload?: number; hands?: 1 | 2; properties: string[]; price: number
  spellAffinity?: SpellSchool[]
}

/* ───────── Bases (Común). Las del reglamento conservan daño y coste. ───────── */
const BASES: Base[] = [
  // Cuerpo a cuerpo (reglamento)
  { key: 'hacha-batalla', name: 'Hacha de Batalla', slot: 'arma', category: 'hacha', damage: '1d8', hands: 1, properties: ['Tajo'], price: 5 },
  { key: 'porra', name: 'Porra', slot: 'arma', category: 'contundente', damage: '1d4', hands: 1, properties: ['Aturdidora'], price: 1 },
  { key: 'daga', name: 'Daga', slot: 'arma', category: 'daga', damage: '1d4', hands: 1, range: '4 m', properties: ['Ligera', 'Arrojadiza', 'Oculta'], price: 2 },
  { key: 'martillo-guerra', name: 'Martillo de Guerra', slot: 'arma', category: 'contundente', damage: '1d4+1', hands: 1, properties: ['Rompe-armadura'], price: 1 },
  { key: 'maza-pesada', name: 'Maza Pesada', slot: 'arma', category: 'contundente', damage: '1d6', hands: 1, properties: ['Aturdidora'], price: 10 },
  { key: 'lanza', name: 'Lanza', slot: 'arma', category: 'asta', damage: '1d6', hands: 1, range: '8 m', properties: ['Alcance', 'Arrojadiza'], price: 1 },
  { key: 'espada-larga', name: 'Espada Larga', slot: 'arma', category: 'espada', damage: '1d8', hands: 1, properties: ['Versátil'], price: 15 },
  { key: 'espada-corta', name: 'Espada Corta', slot: 'arma', category: 'espada', damage: '1d6', hands: 1, properties: ['Ligera'], price: 8 },
  { key: 'espada-dos-manos', name: 'Espada a dos manos', slot: 'arma', category: 'espada', damage: '1d10', hands: 2, movCost: 2, properties: ['Pesada', 'Barrido'], price: 30 },
  { key: 'alabarda', name: 'Alabarda', slot: 'arma', category: 'asta', damage: '1d10', hands: 2, movCost: 2, properties: ['Alcance', 'Pesada'], price: 20 },
  { key: 'gran-hacha', name: 'Gran Hacha', slot: 'arma', category: 'hacha', damage: '1d12', hands: 2, movCost: 3, properties: ['Pesada', 'Brutal'], price: 28 },
  // Proyectil (reglamento + nuevas)
  { key: 'arco', name: 'Arco', slot: 'arma', category: 'arco', damage: '1d6', shots: 2, range: '60 m', hands: 2, properties: ['Distancia'], price: 15 },
  { key: 'arco-largo', name: 'Arco Largo', slot: 'arma', category: 'arco', damage: '1d8', shots: 1, range: '90 m', hands: 2, properties: ['Distancia', 'Pesada'], price: 25 },
  { key: 'ballesta-ligera', name: 'Ballesta ligera', slot: 'arma', category: 'ballesta', damage: '1d4+1', shots: 1, range: '70 m', hands: 2, properties: ['Distancia', 'Perforante'], price: 12 },
  { key: 'ballesta-pesada', name: 'Ballesta pesada', slot: 'arma', category: 'ballesta', damage: '1d10', shots: 1, range: '80 m', hands: 2, reload: 3, properties: ['Distancia', 'Perforante', 'Recarga'], price: 30 },
  { key: 'honda', name: 'Honda', slot: 'arma', category: 'arrojadiza', damage: '1d4', shots: 1, range: '20 m', hands: 1, properties: ['Distancia', 'Silenciosa'], price: 1 },
  { key: 'jabalinas', name: 'Haz de jabalinas', slot: 'arma', category: 'arrojadiza', damage: '1d6', shots: 1, range: '25 m', hands: 1, properties: ['Arrojadiza', 'Munición 5'], price: 4 },
  { key: 'cuchillos', name: 'Cuchillos de lanzar', slot: 'arma', category: 'arrojadiza', damage: '1d4', shots: 2, range: '10 m', hands: 1, properties: ['Ligera', 'Munición 6'], price: 3 },
  // Fuego: pólvora enana, mecanismos copiados de restos aerianos
  { key: 'pistola-pedernal', name: 'Pistola de pedernal', slot: 'arma', category: 'fuego', damage: '1d8', shots: 1, range: '20 m', hands: 1, reload: 4, properties: ['Ruidosa', 'Recarga', 'Perforante'], price: 25 },
  { key: 'arcabuz', name: 'Arcabuz', slot: 'arma', category: 'fuego', damage: '1d10', shots: 1, range: '50 m', hands: 2, reload: 6, properties: ['Ruidosa', 'Recarga', 'Perforante'], price: 40 },
  { key: 'trabuco', name: 'Trabuco', slot: 'arma', category: 'fuego', damage: '2d4', shots: 1, range: '8 m (cono)', hands: 2, reload: 6, properties: ['Ruidosa', 'Recarga', 'Área'], price: 35 },
  { key: 'bombas', name: 'Bombas de brea', slot: 'arma', category: 'fuego', damage: '1d6', shots: 1, range: '12 m', hands: 1, properties: ['Área', 'Incendiaria', 'Munición 3'], price: 12 },
  // Mágicas
  { key: 'baston', name: 'Bastón arcano', slot: 'arma', category: 'foco', damage: '1d6', pod: 1, mana: 2, hands: 2, properties: ['Foco', 'Dos manos'], price: 10, spellAffinity: ['elemental', 'proteccion'] },
  { key: 'varita', name: 'Varita', slot: 'arma', category: 'foco', damage: '1d4', pod: 1, hands: 1, range: '30 m', properties: ['Foco', 'Rápida'], price: 12, spellAffinity: ['ilusion', 'maleficencia'] },
  { key: 'orbe', name: 'Orbe de resonancia', slot: 'arma', category: 'foco', pod: 2, hands: 1, properties: ['Foco', 'Canalizador'], price: 18, spellAffinity: ['sanacion', 'invocacion'] },
  { key: 'grimorio', name: 'Grimorio', slot: 'arma', category: 'grimorio', pod: 1, mana: 4, hands: 1, properties: ['Foco', 'Conjuros +1'], price: 15, spellAffinity: ['necromancia', 'invocacion', 'elemental'] },
  { key: 'laud', name: 'Laúd', slot: 'arma', category: 'instrumento', pod: 1, hands: 2, properties: ['Foco bárdico'], price: 10, spellAffinity: ['cancion', 'sanacion'] },
  { key: 'tambor', name: 'Tambor de guerra', slot: 'arma', category: 'instrumento', pod: 1, hands: 2, properties: ['Foco bárdico', 'Ruidosa'], price: 8, spellAffinity: ['cancion'] },
  { key: 'flauta', name: 'Flauta de hueso', slot: 'arma', category: 'instrumento', pod: 1, hands: 1, properties: ['Foco bárdico', 'Silenciosa'], price: 9, spellAffinity: ['cancion', 'ilusion'] },
  // Armaduras (reglamento: DEF / coste MOV)
  { key: 'cuero', name: 'Armadura de cuero', slot: 'armadura', category: 'ligera', def: 2, movCost: 5, properties: [], price: 6 },
  { key: 'cota-malla', name: 'Cota de malla', slot: 'armadura', category: 'media', def: 4, movCost: 10, properties: [], price: 20 },
  { key: 'placas', name: 'Armadura de placas', slot: 'armadura', category: 'pesada', def: 6, movCost: 20, properties: ['Ruidosa'], price: 45 },
  { key: 'tunica', name: 'Túnica de iniciado', slot: 'armadura', category: 'tunica', def: 1, movCost: 0, mana: 2, properties: ['Arcana'], price: 8 },
  { key: 'escudo', name: 'Escudo', slot: 'escudo', category: 'escudo', def: 1, movCost: 12, hands: 1, properties: [], price: 6 },
  { key: 'pavés', name: 'Pavés', slot: 'escudo', category: 'escudo', def: 2, movCost: 18, hands: 1, properties: ['Cobertura'], price: 14 },
]

/* Sufijos de tier para piezas generadas. */
const TIER_SUFFIX: Record<'comun' | 'refinado' | 'raro', string> = { comun: '', refinado: 'refinado', raro: 'de la Criba' }
const RARE_EFFECTS: Partial<Record<Category, string>> = {
  espada: 'Al obtener 19–20 natural, el golpe cuenta como crítico.',
  hacha: 'Ignora 1 punto de DEF de escudos.',
  contundente: 'Un impacto con 18+ aturde 1 asalto (Instinto CON 12 para evitar).',
  asta: 'Ataque gratuito contra quien entre a su alcance (1 vez por asalto).',
  daga: 'Ventaja al atacar a un blanco que no te ha visto.',
  arco: 'Puede disparar una flecha marcada que revela al blanco escondido.',
  ballesta: 'El virote atraviesa: puede golpear a un segundo blanco alineado.',
  arrojadiza: 'Vuelve a la mano al final del asalto.',
  fuego: 'Recarga −2 MOV.',
  foco: 'Una vez por combate, un hechizo no consume maná.',
  grimorio: 'Guarda un hechizo extra preparado.',
  instrumento: 'Las canciones afectan a un aliado adicional.',
  ligera: 'Ventaja en tiradas de Subterfugio.',
  media: 'Reduce en 1 el daño de proyectiles.',
  pesada: 'Inmune a empujones y derribos.',
  tunica: 'Ventaja en Instintos contra magia.',
  escudo: 'Puede bloquear un golpe dirigido a un aliado adyacente.',
}

function fromBase(b: Base, tier: 'comun' | 'refinado' | 'raro'): Item {
  const t = tierById(tier)
  const isWeapon = b.slot === 'arma'
  const isMagic = b.pod !== undefined
  const isArmor = b.slot === 'armadura' || b.slot === 'escudo'
  const suffix = TIER_SUFFIX[tier]
  return {
    id: tier === 'comun' ? b.key : `${b.key}-${tier}`,
    name: suffix ? `${b.name} ${suffix}` : b.name,
    tier, slot: b.slot, category: b.category,
    damage: b.damage,
    atq: isWeapon && !isMagic ? t.atq || undefined : undefined,
    dmgBonus: isWeapon && b.damage ? t.dmg || undefined : undefined,
    def: isArmor ? (b.def ?? 0) + t.def : undefined,
    movCost: isArmor && tier === 'raro' ? Math.max(0, (b.movCost ?? 0) - 3) : b.movCost,
    pod: isMagic ? (b.pod ?? 0) + t.pod : undefined,
    mana: b.mana,
    range: b.range, shots: b.shots, reload: b.reload, hands: b.hands,
    properties: b.properties,
    effect: tier === 'raro' ? RARE_EFFECTS[b.category] : undefined,
    price: Math.round(b.price * t.price),
    spellAffinity: b.spellAffinity,
  }
}

/* ───────── Épicos y Legendarios: piezas únicas ───────── */
const UNIQUE: Item[] = [
  // ÉPICOS
  { id: 'colmillo-ceniza', name: 'Colmillo de Ceniza', tier: 'epico', slot: 'arma', category: 'espada', damage: '1d8', atq: 2, dmgBonus: 2, hands: 1, properties: ['Versátil', 'Ígnea'], effect: 'Los impactos queman: 1d4 extra al inicio del siguiente asalto del blanco.', lore: 'Forjada en la Forja Sepultada con hierro que nunca terminó de enfriarse.', price: 300 },
  { id: 'segadora-manantial', name: 'Segadora del Manantial', tier: 'epico', slot: 'arma', category: 'asta', damage: '1d10', atq: 2, dmgBonus: 2, hands: 2, properties: ['Alcance', 'Acuática'], effect: 'En agua o humedad, +2 ATQ adicional. Un crítico derriba al blanco.', lore: 'Arma ceremonial de las ciudades-estado salamandra.', price: 320 },
  { id: 'rompemuros', name: 'Rompemuros de Durn', tier: 'epico', slot: 'arma', category: 'contundente', damage: '1d10', atq: 1, dmgBonus: 3, hands: 2, movCost: 3, properties: ['Pesada', 'Rompe-armadura'], effect: 'Destruye puertas, rejas y escudos de un golpe. Daño doble contra constructos.', lore: 'Un martillo de asedio enano reducido al tamaño de un hombre desesperado.', price: 280 },
  { id: 'susurro', name: 'Susurro', tier: 'epico', slot: 'arma', category: 'daga', damage: '1d6', atq: 2, dmgBonus: 2, hands: 1, properties: ['Ligera', 'Oculta', 'Silenciosa'], effect: 'Ataque por sorpresa: daño triplicado. Nadie oye la muerte que causa.', lore: 'Las Sombras juran que la hoja tiene nombre propio y lo dice al matar.', price: 290 },
  { id: 'arco-halcon', name: 'Arco del Halcón Pálido', tier: 'epico', slot: 'arma', category: 'arco', damage: '1d8', atq: 2, dmgBonus: 1, shots: 2, range: '120 m', hands: 2, properties: ['Distancia'], effect: 'Ignora cobertura parcial. +1 Alerta mientras se empuña.', lore: 'Arco élfico de antes de la esclavitud. La Legión Arbórea lo quiere de vuelta.', price: 310 },
  { id: 'trueno-aeriano', name: 'Trueno Aeriano', tier: 'epico', slot: 'arma', category: 'fuego', damage: '2d6', atq: 2, dmgBonus: 1, shots: 1, range: '60 m', reload: 2, hands: 2, properties: ['Ruidosa', 'Perforante'], effect: 'No necesita pólvora: se recarga con la luz. Recarga 2 MOV.', lore: 'Tecnología del reino celestial. Nadie en tierra sabe cómo funciona.', price: 400 },
  { id: 'baston-raiz', name: 'Bastón de Raíz Madre', tier: 'epico', slot: 'arma', category: 'foco', damage: '1d6', pod: 5, mana: 6, hands: 2, properties: ['Foco', 'Natural'], spellAffinity: ['sanacion', 'elemental'], effect: 'Los hechizos de sanación curan +1d6. Enraiza a un enemigo por asalto (Instinto FUE 13).', lore: 'Tallado de la raíz de un árbol que vio los Tiempos Oscuros.', price: 330 },
  { id: 'grimorio-sin-final', name: 'El Libro Sin Final', tier: 'epico', slot: 'arma', category: 'grimorio', pod: 4, mana: 8, hands: 1, properties: ['Foco', 'Conjuros +2'], spellAffinity: ['necromancia', 'ilusion'], effect: 'Contiene fragmentos del Cantar. Una vez por día, repite un hechizo lanzado en el asalto anterior.', lore: 'Copia académica del Cantar con las últimas páginas arrancadas.', price: 350 },
  { id: 'laud-lamento', name: 'Laúd del Lamento', tier: 'epico', slot: 'arma', category: 'instrumento', pod: 4, hands: 2, properties: ['Foco bárdico'], spellAffinity: ['cancion', 'maleficencia'], effect: 'Canción fúnebre: los enemigos con menos de la mitad de PV tiran con desventaja.', lore: 'Sus cuerdas son de tripa de un bardo que mintió al rey.', price: 300 },
  { id: 'coraza-vigia', name: 'Coraza del Vigía', tier: 'epico', slot: 'armadura', category: 'pesada', def: 8, movCost: 14, properties: [], effect: 'No puede ser sorprendido. Ventaja en Alerta mientras está de guardia.', lore: 'Armadura de los primeros guardianes de la academia.', price: 360 },
  { id: 'piel-sombra', name: 'Piel de Sombra', tier: 'epico', slot: 'armadura', category: 'ligera', def: 4, movCost: 2, properties: [], effect: 'En oscuridad, los ataques contra el portador tienen desventaja.', lore: 'Curtida con tinta de las catacumbas.', price: 300 },
  { id: 'manto-estrellas', name: 'Manto de Estrellas Muertas', tier: 'epico', slot: 'armadura', category: 'tunica', def: 3, movCost: 0, mana: 8, properties: ['Arcana'], effect: '+2 POD a hechizos de noche.', lore: 'Bordado en el Observatorio Caído.', price: 310 },
  { id: 'egida-salina', name: 'Égida Salina', tier: 'epico', slot: 'escudo', category: 'escudo', def: 3, movCost: 10, hands: 1, properties: ['Cobertura'], effect: 'Refleja el primer proyectil de cada asalto al atacante.', price: 290 },
  // LEGENDARIOS: ligados a la historia de la Brecha
  { id: 'juramento-primigenio', name: 'Juramento Primigenio', tier: 'legendario', slot: 'arma', category: 'espada', damage: '1d10', atq: 3, dmgBonus: 3, hands: 1, properties: ['Versátil', 'Sagrada'], effect: 'Daño doble contra criaturas de la Brecha. Si el portador cae a 0 PV, puede actuar un último asalto completo.', lore: 'La espada de uno de los Héroes Primigenios. Se dice que aún guarda un fragmento de su esencia.', price: 1000 },
  { id: 'martillo-primer-yunque', name: 'Martillo del Primer Yunque', tier: 'legendario', slot: 'arma', category: 'contundente', damage: '2d6', atq: 3, dmgBonus: 3, hands: 2, movCost: 2, properties: ['Pesada', 'Sísmica'], effect: 'Golpe al suelo: todos los enemigos a 3 m tiran Instinto DES 14 o caen derribados. Una vez por combate.', lore: 'Con él se forjaron los grilletes del sello.', price: 1000 },
  { id: 'arco-ultimo-alba', name: 'Arco del Último Alba', tier: 'legendario', slot: 'arma', category: 'arco', damage: '1d10', atq: 3, dmgBonus: 2, shots: 2, range: '150 m', hands: 2, properties: ['Distancia', 'Radiante'], effect: 'Una flecha por día ciega a todos los enemigos en la zona durante 1 asalto.', lore: 'Disparó la flecha que hirió al Gran Hechicero, según la parte verdadera del Cantar.', price: 1000 },
  { id: 'voz-durmiente', name: 'La Voz del Durmiente', tier: 'legendario', slot: 'arma', category: 'grimorio', pod: 7, mana: 12, hands: 1, properties: ['Foco', 'Prohibido'], spellAffinity: ['necromancia', 'invocacion', 'maleficencia'], effect: 'Permite lanzar magia prohibida sin ser nivel 6. Cada uso: tirada de locura y +1 Mácula para el representante.', lore: 'Un libro que escribe solo. La letra se parece cada día más a la de quien lo lee.', price: 1000 },
  { id: 'cetro-crisalida', name: 'Cetro de la Crisálida', tier: 'legendario', slot: 'arma', category: 'foco', damage: '1d8', pod: 6, mana: 10, hands: 2, properties: ['Foco', 'Brecha'], spellAffinity: ['elemental', 'proteccion', 'invocacion'], effect: 'Absorbe un hechizo enemigo por combate y lo devuelve en el siguiente asalto.', lore: 'Arrancado de la pared de la prisión. Late.', price: 1000 },
  { id: 'canto-primigenio', name: 'El Canto Primigenio', tier: 'legendario', slot: 'arma', category: 'instrumento', pod: 6, hands: 2, properties: ['Foco bárdico', 'Sagrada'], spellAffinity: ['cancion', 'sanacion', 'proteccion'], effect: 'Mientras suena, el escuadrón gana +1 Química por asalto (máx. 3 por combate).', lore: 'El instrumento con el que se compuso el Cantar. Toca el final verdadero si se lo pides.', price: 1000 },
  { id: 'redentor', name: 'El Redentor', tier: 'legendario', slot: 'arma', category: 'fuego', damage: '2d8', atq: 3, dmgBonus: 2, shots: 1, range: '70 m', reload: 3, hands: 2, properties: ['Ruidosa', 'Perforante', 'Sagrada'], effect: 'Sus balas están grabadas con runas del sello: ignoran escudos mágicos.', lore: 'Encargado por la academia para el día en que el sello falle.', price: 1000 },
  { id: 'baluarte-sello', name: 'Baluarte del Sello', tier: 'legendario', slot: 'armadura', category: 'pesada', def: 9, movCost: 10, properties: ['Sagrada'], effect: 'Una vez por combate, anula por completo un golpe. Inmune a la locura.', lore: 'Hecha con piedra de la propia prisión.', price: 1000 },
  { id: 'velo-primigenio', name: 'Velo Primigenio', tier: 'legendario', slot: 'armadura', category: 'tunica', def: 4, movCost: 0, mana: 12, properties: ['Arcana', 'Sagrada'], effect: 'Al lanzar un hechizo, el portador puede volverse invisible hasta el final del asalto.', price: 1000 },
  { id: 'corona-cristal', name: 'Corona de Cristal Vacío', tier: 'legendario', slot: 'accesorio', category: 'accesorio', pod: 3, properties: ['Brecha'], effect: 'Detecta cristales primigenios a una zona de distancia. +2 a todas las tiradas de Instinto.', lore: 'Diseñada para portar un cristal. Está vacía.', price: 1000 },
]

/* ───────── Accesorios, herramientas y consumibles ───────── */
const MISC: Item[] = [
  { id: 'amuleto-tiza', name: 'Amuleto de tiza', tier: 'comun', slot: 'accesorio', category: 'accesorio', properties: [], effect: '+1 a una tirada de locura por día.', price: 3 },
  { id: 'anillo-guardia', name: 'Anillo de guardia', tier: 'refinado', slot: 'accesorio', category: 'accesorio', def: 1, properties: [], price: 15 },
  { id: 'capa-camuflaje', name: 'Capa de camuflaje', tier: 'refinado', slot: 'accesorio', category: 'accesorio', properties: [], effect: '+2 Subterfugio en el bioma donde se encontró.', price: 14 },
  { id: 'brazal-pulso', name: 'Brazal de pulso', tier: 'raro', slot: 'accesorio', category: 'accesorio', properties: [], effect: '+1 iniciativa; actúa antes en empates de DES.', price: 30 },
  { id: 'colgante-maná', name: 'Colgante de maná', tier: 'raro', slot: 'accesorio', category: 'accesorio', mana: 5, properties: [], price: 35, classes: ['hechicero', 'bardo'] },
  { id: 'sello-reclamado', name: 'Sello de Reclamado', tier: 'raro', slot: 'accesorio', category: 'accesorio', properties: [], effect: 'Permite al representante gastar favores en este personaje a mitad de coste.', price: 40 },
  { id: 'vendas', name: 'Vendas para heridas', tier: 'comun', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Recupera 1d4 PV. Una vez por combate.', price: 1 },
  { id: 'pocion-menor', name: 'Poción de savia menor', tier: 'refinado', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Recupera 2d4 PV.', price: 6 },
  { id: 'pocion-mayor', name: 'Poción de savia mayor', tier: 'raro', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Recupera 4d4 PV y elimina veneno.', price: 18 },
  { id: 'elixir-mana', name: 'Elixir de maná', tier: 'refinado', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Recupera 1d6+2 de maná.', price: 8 },
  { id: 'antidoto', name: 'Antídoto', tier: 'comun', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Elimina el estado Envenenado.', price: 3 },
  { id: 'humo', name: 'Bomba de humo', tier: 'refinado', slot: 'consumible', category: 'consumible', properties: ['1 uso', 'Área'], effect: 'Zona de 6 m oculta 2 asaltos: ventaja para huir o esconderse.', price: 7 },
  { id: 'polvora', name: 'Bolsa de pólvora', tier: 'comun', slot: 'consumible', category: 'consumible', properties: ['Munición'], effect: '6 disparos para armas de fuego.', price: 3 },
  { id: 'lagrima-primigenia', name: 'Lágrima Primigenia', tier: 'legendario', slot: 'consumible', category: 'consumible', properties: ['1 uso'], effect: 'Resucita a un Reclamado caído hace menos de 10 asaltos con todos sus PV.', lore: 'Destilada de los cristales. La academia niega que exista.', price: 800 },
  { id: 'herramientas-ladron', name: 'Herramientas de ladrón', tier: 'comun', slot: 'herramienta', category: 'herramienta', properties: [], effect: 'Permite Manipulación sobre cerraduras y trampas sin desventaja.', price: 5 },
  { id: 'garfio', name: 'Garfio de escalada', tier: 'comun', slot: 'herramienta', category: 'herramienta', properties: [], price: 2 },
  { id: 'antorcha', name: 'Antorcha', tier: 'comun', slot: 'herramienta', category: 'herramienta', properties: [], effect: 'Luz 10 m durante 1 hora. Necesaria en catacumbas sin luz.', price: 0 },
  { id: 'kit-forja', name: 'Kit de forja portátil', tier: 'refinado', slot: 'herramienta', category: 'herramienta', properties: [], effect: 'Permite a un enano con Maestría en Forja reparar equipo en campo.', price: 12 },
  { id: 'brujula-brecha', name: 'Brújula de la Brecha', tier: 'raro', slot: 'herramienta', category: 'herramienta', properties: [], effect: 'Apunta al cristal no reclamado más cercano.', price: 45 },
]

export const ITEMS: Item[] = [
  ...BASES.flatMap((b) => (['comun', 'refinado', 'raro'] as const).map((t) => fromBase(b, t))),
  ...UNIQUE,
  ...MISC,
]
export const itemById = (id: string) => ITEMS.find((i) => i.id === id)

export function canUse(item: Item, classId: ClassId): boolean {
  if (item.classes && !item.classes.includes(classId)) return false
  if (UNIVERSAL.includes(item.category)) return true
  return CLASS_PROFICIENCY[classId].includes(item.category)
}
export const itemsFor = (classId: ClassId, tier?: Tier) =>
  ITEMS.filter((i) => canUse(i, classId) && (!tier || i.tier === tier))

/** Equipo inicial sugerido por clase (todos Común). */
export const STARTING_KIT: Record<ClassId, string[]> = {
  guerrero: ['espada-larga', 'escudo', 'cota-malla', 'vendas'],
  ladron: ['daga', 'espada-corta', 'cuero', 'herramientas-ladron'],
  bardo: ['laud', 'daga', 'cuero', 'vendas'],
  hechicero: ['baston', 'tunica', 'elixir-mana'],
  cazarecompensas: ['ballesta-ligera', 'espada-corta', 'cuero', 'garfio'],
  aventurero: ['lanza', 'honda', 'cuero', 'antorcha'],
}

/* ───────── Hechizos: los Reclamados traen los suyos; el equipo los potencia ───────── */
export interface Spell { id: string; name: string; school: SpellSchool; cost: number; effect: string; scaling: string; forbidden?: boolean }
export const SPELL_SCHOOLS: Record<SpellSchool, { name: string; color: string }> = {
  elemental: { name: 'Elemental', color: '#ff7a3d' }, sanacion: { name: 'Sanación', color: '#5fd17a' },
  ilusion: { name: 'Ilusión', color: '#c38bff' }, proteccion: { name: 'Protección', color: '#5ab3ff' },
  cancion: { name: 'Canción', color: '#ffd35a' }, necromancia: { name: 'Necromancia', color: '#7d8a6a' },
  invocacion: { name: 'Invocación', color: '#ff5ab8' }, maleficencia: { name: 'Maleficencia', color: '#b23b3b' },
}
export const SPELLS: Spell[] = [
  { id: 'dardo-arcano', name: 'Dardo arcano', school: 'elemental', cost: 2, effect: 'Proyectil de 1d6 que nunca falla contra DEF ≤ 12.', scaling: '+POD al daño' },
  { id: 'bola-fuego', name: 'Bola de fuego', school: 'elemental', cost: 6, effect: '2d6 en área de 4 m. Instinto DES para la mitad.', scaling: '+1d6 por cada 3 POD' },
  { id: 'lanza-hielo', name: 'Lanza de escarcha', school: 'elemental', cost: 4, effect: '1d8 y el blanco pierde 10 MOV.', scaling: '+POD al daño' },
  { id: 'cadena-rayos', name: 'Cadena de rayos', school: 'elemental', cost: 8, effect: '1d10 que salta a 2 blancos más (mitad de daño).', scaling: '+1 salto cada 4 POD' },
  { id: 'toque-savia', name: 'Toque de savia', school: 'sanacion', cost: 3, effect: 'Cura 1d8 PV.', scaling: '+POD a la curación' },
  { id: 'aliento-vital', name: 'Aliento vital', school: 'sanacion', cost: 7, effect: 'Levanta a un aliado a 0 PV con 1d4 PV.', scaling: '+POD/2 PV' },
  { id: 'purgar', name: 'Purgar', school: 'sanacion', cost: 3, effect: 'Elimina veneno o enfermedad.', scaling: '—' },
  { id: 'doble', name: 'Doble espejo', school: 'ilusion', cost: 4, effect: 'Crea 1d3 copias; cada ataque tiene probabilidad de golpear una copia.', scaling: '+1 copia cada 4 POD' },
  { id: 'velo-silencio', name: 'Velo de silencio', school: 'ilusion', cost: 3, effect: 'Zona de 6 m sin sonido durante 3 asaltos.', scaling: '+1 asalto cada 3 POD' },
  { id: 'terror', name: 'Terror', school: 'ilusion', cost: 5, effect: 'Instinto SAB 13 o el blanco huye 1d4 asaltos.', scaling: '+1 a la CD cada 2 POD' },
  { id: 'escudo-runico', name: 'Escudo rúnico', school: 'proteccion', cost: 3, effect: '+3 DEF a un aliado hasta tu próximo turno.', scaling: '+1 DEF cada 4 POD' },
  { id: 'muralla', name: 'Muralla de fuerza', school: 'proteccion', cost: 6, effect: 'Pared de 6 m que bloquea paso y proyectiles 2 asaltos.', scaling: '+1 asalto cada 3 POD' },
  { id: 'himno-valor', name: 'Himno del valor', school: 'cancion', cost: 3, effect: 'Aliados +1 ATQ durante 3 asaltos.', scaling: '+1 aliado afectado cada 2 POD' },
  { id: 'nana', name: 'Nana del sueño', school: 'cancion', cost: 5, effect: 'Instinto SAB 12 o el blanco duerme hasta recibir daño.', scaling: '+1 CD cada 2 POD' },
  { id: 'levantar-caido', name: 'Levantar caído', school: 'necromancia', cost: 8, effect: 'Alza un cadáver como esbirro (PV 6, ATQ +2, 1d6) hasta el final del combate.', scaling: '+3 PV al esbirro cada 2 POD', forbidden: true },
  { id: 'drenar', name: 'Drenar vida', school: 'necromancia', cost: 5, effect: '1d8 de daño; el lanzador cura lo mismo.', scaling: '+POD', forbidden: true },
  { id: 'pacto-menor', name: 'Pacto menor', school: 'invocacion', cost: 7, effect: 'Invoca una criatura de la Brecha (Minion a elección del DM) que obedece 3 asaltos.', scaling: 'Medio con 8+ POD', forbidden: true },
  { id: 'mal-de-ojo', name: 'Mal de ojo', school: 'maleficencia', cost: 4, effect: 'El blanco tira con desventaja su próxima tirada.', scaling: '+1 tirada cada 4 POD', forbidden: true },
  { id: 'podredumbre', name: 'Podredumbre', school: 'maleficencia', cost: 6, effect: '1d4 por asalto durante 4 asaltos; no puede curarse.', scaling: '+1 asalto cada 3 POD', forbidden: true },
]
/** Regla de potenciación: POD del equipo se suma a la tirada del hechizo; si el foco tiene afinidad con la escuela, se suma doble al efecto. */
export const SPELL_RULE =
  'Tirada de hechizo: 1d20 + INT/SAB (mod) + POD del equipo. Si el foco tiene afinidad con la escuela, el escalado del efecto usa POD×2. Coste en maná; sin maná, la Reserva de Esencia convierte 1 PV en 5 de maná.'

/* ───────── Mecánica automatizable de hechizos y consumibles ─────────
   El texto de cada hechizo sigue siendo la referencia; esto es lo que el motor aplica solo. */
export interface SpellMech {
  kind: 'ataque' | 'cura' | 'efecto' // ataque: tirada contra DEF y daño · cura: siempre funciona · efecto: tirada contra CD y el DM aplica el texto
  target: 'enemigo' | 'aliado' | 'propio'
  dice?: string
  drain?: boolean // el lanzador cura lo que inflige
  revive?: boolean // puede levantar a quien está a 0 PV
  cure?: string[] // estados que elimina
  condition?: string // estado que aplica si la tirada supera la CD
}
const SPELL_MECH: Record<string, SpellMech> = {
  'dardo-arcano': { kind: 'ataque', target: 'enemigo', dice: '1d6' },
  'bola-fuego': { kind: 'ataque', target: 'enemigo', dice: '2d6' },
  'lanza-hielo': { kind: 'ataque', target: 'enemigo', dice: '1d8' },
  'cadena-rayos': { kind: 'ataque', target: 'enemigo', dice: '1d10' },
  'toque-savia': { kind: 'cura', target: 'aliado', dice: '1d8' },
  'aliento-vital': { kind: 'cura', target: 'aliado', dice: '1d4', revive: true },
  purgar: { kind: 'cura', target: 'aliado', cure: ['envenenado', 'loco'] },
  doble: { kind: 'efecto', target: 'propio' },
  'velo-silencio': { kind: 'efecto', target: 'propio' },
  terror: { kind: 'efecto', target: 'enemigo', condition: 'aterrado' },
  'escudo-runico': { kind: 'efecto', target: 'aliado', condition: 'escudo rúnico' },
  muralla: { kind: 'efecto', target: 'propio' },
  'himno-valor': { kind: 'efecto', target: 'propio' },
  nana: { kind: 'efecto', target: 'enemigo', condition: 'dormido' },
  'levantar-caido': { kind: 'efecto', target: 'propio' },
  drenar: { kind: 'ataque', target: 'enemigo', dice: '1d8', drain: true },
  'pacto-menor': { kind: 'efecto', target: 'propio' },
  'mal-de-ojo': { kind: 'efecto', target: 'enemigo', condition: 'maldito' },
  podredumbre: { kind: 'efecto', target: 'enemigo', condition: 'podredumbre' },
}
export const spellMech = (id: string): SpellMech => SPELL_MECH[id] ?? { kind: 'efecto', target: 'propio' }

export interface ItemUse { heal?: string; mana?: string; cure?: string[]; revive?: 'full'; selfCondition?: string; target: 'propio' | 'aliado' }
const ITEM_USE: Record<string, ItemUse> = {
  vendas: { heal: '1d4', target: 'aliado' },
  'pocion-menor': { heal: '2d4', target: 'aliado' },
  'pocion-mayor': { heal: '4d4', cure: ['envenenado'], target: 'aliado' },
  'elixir-mana': { mana: '1d6+2', target: 'aliado' },
  antidoto: { cure: ['envenenado'], target: 'aliado' },
  humo: { selfCondition: 'oculto', target: 'propio' },
  'lagrima-primigenia': { revive: 'full', target: 'aliado' },
}
export const itemUse = (id: string): ItemUse | undefined => ITEM_USE[id]
