/**
 * Los gremios de magos y el juego del Representante.
 *
 * Mecánica:
 *  - Reputación por gremio (−100 a +100) → nivel de trato.
 *  - Favores por gremio: la moneda que se gasta en ventajas para el escuadrón.
 *  - Rivalidades: subir con un gremio baja con sus rivales (matriz RIVALRY).
 *  - Audiencias: cada día el representante tiene 3 audiencias. Cada audiencia es un diálogo con un mago,
 *    con un acercamiento. Resultado según tirada + preferencias del mago.
 *  - Mácula: tratar con la Cofradía de la Crisálida corrompe. A más Mácula, más poder y más riesgo.
 */
export type GuildId = 'verde' | 'naranja' | 'rojo' | 'azul' | 'morado'

export interface Guild {
  id: GuildId; name: string; color: string; glow: string; sigil: string; currency: string; domain: string
  motto: string; desc: string; wants: string; hates: string
}
export const GUILDS: Guild[] = [
  { id: 'verde', name: 'Círculo de la Savia', color: '#4fbf6a', glow: '#9bff9f', sigil: '❦', currency: 'Semillas', domain: 'Recursos curativos',
    motto: 'Toda herida es una raíz.', desc: 'Sanadores y herbolarios de la academia. Creen que la Criba es una atrocidad necesaria y quieren que muera el menor número posible.',
    wants: 'Compasión, salvar vidas, perdonar a rivales.', hates: 'Crueldad gratuita, rematar a los caídos, el espectáculo.' },
  { id: 'naranja', name: 'Gremio del Crisol', color: '#ff9a2e', glow: '#ffc77a', sigil: '⚗', currency: 'Ascuas', domain: 'Ítems especiales',
    motto: 'Todo tiene precio; casi todo tiene uso.', desc: 'Artífices, alquimistas y comerciantes de objetos mágicos. Ven la Criba como el mejor escaparate para su mercancía.',
    wants: 'Tratos justos, exhibir sus objetos, contratos cumplidos.', hates: 'Deudas impagas, que se desperdicien sus creaciones.' },
  { id: 'rojo', name: 'Cónclave Escarlata', color: '#ff4d4d', glow: '#ff9a9a', sigil: '♜', currency: 'Sellos de sangre', domain: 'Eventos únicos',
    motto: 'Que el mundo no lo vea; que nosotros no nos lo perdamos.', desc: 'Los organizadores de la Criba. Controlan la sede, sueltan bestias y disparan eventos. Les gusta el drama.',
    wants: 'Espectáculo, traiciones, giros, sangre bien narrada.', hates: 'Treguas largas, escuadrones aburridos, que se rompan sus reglas.' },
  { id: 'azul', name: 'Orden del Acero Azur', color: '#4d8fe0', glow: '#9cc8ff', sigil: '⚔', currency: 'Lingotes azur', domain: 'Armas especiales',
    motto: 'El sello lo sostienen manos armadas.', desc: 'Magos-guerreros y armeros rúnicos. Fueron la guardia de la academia y creen que solo la fuerza volverá a encerrar al Durmiente.',
    wants: 'Disciplina, honor en combate, victorias limpias.', hates: 'Cobardía, ataques por la espalda, magia prohibida.' },
  { id: 'morado', name: 'Cofradía de la Crisálida', color: '#a35ee8', glow: '#d9b3ff', sigil: '🦋', currency: 'Fragmentos de brecha', domain: 'Hablar con la Brecha',
    motto: 'Lo que duerme, sueña. Lo que sueña, despierta.', desc: 'Hechiceros que colaboran en secreto con la Brecha para liberar al hechicero y acabar con los juegos para siempre. Ofrecen poder real a cambio de complicidad.',
    wants: 'Secretos, ambición, dudas sobre la academia.', hates: 'La lealtad ciega a la academia, la Orden del Acero Azur.' },
]
export const guildById = (id: GuildId) => GUILDS.find((g) => g.id === id)!

/** Efecto de una variación de reputación en los demás gremios (multiplicador). */
export const RIVALRY: Record<GuildId, Partial<Record<GuildId, number>>> = {
  verde: { rojo: -0.5, morado: -0.25, naranja: 0.1 },
  naranja: { azul: -0.4, verde: 0.1 },
  rojo: { verde: -0.5, azul: -0.2 },
  azul: { naranja: -0.4, morado: -0.6, rojo: -0.2 },
  morado: { azul: -0.6, verde: -0.3, naranja: -0.2, rojo: -0.2 },
}

export const REP_TIERS = [
  { min: -100, name: 'Enemigo', color: '#b23b3b', perk: 'Te sabotean: sus favores cuestan el doble y pueden actuar contra tu escuadrón.' },
  { min: -60, name: 'Hostil', color: '#d9534f', perk: 'No te reciben en audiencia salvo con tributo.' },
  { min: -20, name: 'Recelo', color: '#c9a227', perk: 'Audiencias con desventaja.' },
  { min: 0, name: 'Neutral', color: '#9a9a9a', perk: 'Ventajas básicas y misiones de nivel 1.' },
  { min: 20, name: 'Cordial', color: '#5fbf6a', perk: 'Favores −1 de coste (mín. 1). Misiones de nivel 2.' },
  { min: 50, name: 'Aliado', color: '#4fb8ff', perk: 'Misiones de nivel 3 y audiencia con su líder. Una ventaja gratis por edición.' },
  { min: 80, name: 'Devoto', color: '#ffd35a', perk: 'El gremio luchará a tu lado en la batalla final.' },
] as const
export function repTier(rep: number) {
  let tier: (typeof REP_TIERS)[number] = REP_TIERS[0]
  for (const t of REP_TIERS) if (rep >= t.min) tier = t
  return tier
}

/* ───────── Acercamientos de diálogo ───────── */
export type Approach = 'halagar' | 'negociar' | 'intimidar' | 'deber' | 'secreto' | 'tributo' | 'prometer'
export const APPROACHES: Record<Approach, { name: string; icon: string; skill: string; desc: string; risk: string }> = {
  halagar: { name: 'Halagar', icon: '🌹', skill: 'CAR', desc: 'Elogiar su obra, su posición o su causa.', risk: 'Si falla, parece servil: −rep leve.' },
  negociar: { name: 'Negociar', icon: '⚖', skill: 'Comunicación', desc: 'Ofrecer un trato claro: algo por algo.', risk: 'Si falla, piden más (coste +1).' },
  intimidar: { name: 'Intimidar', icon: '✊', skill: 'CAR', desc: 'Recordarle lo que tu escuadrón puede hacer.', risk: 'Si falla, −rep fuerte y el mago te recuerda.' },
  deber: { name: 'Apelar al deber', icon: '🛡', skill: 'SAB', desc: 'Recordar el sello y lo que está en juego.', risk: 'Ineficaz con la Cofradía.' },
  secreto: { name: 'Revelar un secreto', icon: '🗝', skill: 'Manipulación', desc: 'Compartir información de otro gremio o escuadrón.', risk: 'El gremio afectado puede enterarse (−rep con él).' },
  tributo: { name: 'Ofrecer tributo', icon: '💰', skill: '—', desc: 'Pagar favores de otro gremio o coronas. Éxito automático leve.', risk: 'Gasta recursos.' },
  prometer: { name: 'Prometer', icon: '🤞', skill: 'Comunicación', desc: 'Comprometer al escuadrón a algo futuro.', risk: 'Crea una Deuda. Incumplirla: −30 rep.' },
}
/** Resolución: 1d20 + mod del representante (+3 si gusta, −3 si odia) vs dificultad del mago. */
export const DIALOGUE_RULE =
  'Tirada: 1d20 + modificador del representante (+3 si el mago prefiere el acercamiento, −3 si lo odia) contra la dificultad del mago. Éxito: +2 favores y +8 de reputación. Por 5 o más: +3 favores, +12 de reputación y una pista. Fallo: el riesgo del acercamiento. 20 natural: el mago ofrece una misión personal.'

/* ───────── Magos ───────── */
export interface Mage {
  id: string; guild: GuildId; name: string; title: string; race: string; rank: 'lider' | 'mayor' | 'menor'
  difficulty: number; likes: Approach[]; dislikes: Approach[]; personality: string; secret: string; portrait: string
}
export const MAGES: Mage[] = [
  // Verde
  { id: 'yelena', guild: 'verde', name: 'Archisanadora Yelena Musgo', title: 'Voz del Círculo', race: 'Elfa', rank: 'lider', difficulty: 15, likes: ['deber', 'halagar'], dislikes: ['intimidar', 'secreto'], portrait: '🌿',
    personality: 'Serena, maternal, implacable cuando ve crueldad. Fue esclava de una casa humana.', secret: 'Sabe que los Primigenios no vencieron y lo calla para proteger a sus aprendices.' },
  { id: 'orin', guild: 'verde', name: 'Orin Cardo', title: 'Boticario mayor', race: 'Ranamano', rank: 'mayor', difficulty: 12, likes: ['negociar', 'tributo'], dislikes: ['halagar'], portrait: '🌱',
    personality: 'Práctico y quejumbroso. Cuenta cada vendaje.', secret: 'Vende excedentes del Círculo al Gremio del Crisol.' },
  { id: 'lis', guild: 'verde', name: 'Lis de la Fuente', title: 'Aprendiz de sanación', race: 'Salamandra', rank: 'menor', difficulty: 10, likes: ['halagar', 'prometer'], dislikes: ['intimidar'], portrait: '💧',
    personality: 'Idealista, ingenua, habla demasiado.', secret: 'Su hermano es un Reclamado en otro escuadrón.' },
  // Naranja
  { id: 'brunhal', guild: 'naranja', name: 'Maese Brunhal Doblemoneda', title: 'Señor del Crisol', race: 'Enano', rank: 'lider', difficulty: 16, likes: ['negociar', 'tributo'], dislikes: ['deber', 'prometer'], portrait: '⚗',
    personality: 'Afable, calculador, nunca pierde un trato. Ríe fuerte.', secret: 'Fabricó el grillete que se está agrietando en la prisión. Fue un encargo barato.' },
  { id: 'cyra', guild: 'naranja', name: 'Cyra Engranaje', title: 'Artífice aeriana', race: 'Aeriana', rank: 'mayor', difficulty: 13, likes: ['secreto', 'halagar'], dislikes: ['intimidar'], portrait: '⚙',
    personality: 'Brillante, arrogante, curiosa por la tecnología terrestre.', secret: 'Es una espía de los Enviados Celestiales.' },
  { id: 'pip', guild: 'naranja', name: 'Pip Tres Bolsillos', title: 'Buhonero del gremio', race: 'Humano', rank: 'menor', difficulty: 9, likes: ['tributo', 'negociar'], dislikes: ['deber'], portrait: '🎒',
    personality: 'Charlatán simpático. Lo vende todo, incluso lo que no tiene.', secret: 'Roba muestras del almacén para revenderlas a las Sombras.' },
  // Rojo
  { id: 'velkan', guild: 'rojo', name: 'Gran Maestre Velkan Sangreclara', title: 'Director de la Criba', race: 'Humano', rank: 'lider', difficulty: 17, likes: ['secreto', 'intimidar'], dislikes: ['deber', 'halagar'], portrait: '♜',
    personality: 'Teatral, culto, encantador y sin escrúpulos. Llama «función» a la Criba.', secret: 'Apuesta en secreto con las Sombras sobre quién muere.' },
  { id: 'morrigan', guild: 'rojo', name: 'Morrigan de los Cuervos', title: 'Ojos del Cónclave', race: 'Elfa', rank: 'mayor', difficulty: 14, likes: ['secreto', 'negociar'], dislikes: ['prometer'], portrait: '🐦‍⬛',
    personality: 'Silenciosa, lo ve todo, no olvida nada.', secret: 'Simpatiza con la Legión Arbórea y ha salvado a elfos en ediciones de prueba.' },
  { id: 'tibalt', guild: 'rojo', name: 'Tibalt Fanfarria', title: 'Heraldo de la arena', race: 'Ranamano', rank: 'menor', difficulty: 10, likes: ['halagar', 'tributo'], dislikes: ['intimidar'], portrait: '📯',
    personality: 'Exagerado, vanidoso, quiere su propio número en la Criba.', secret: 'Sabe el próximo evento con un día de antelación.' },
  // Azul
  { id: 'aldric', guild: 'azul', name: 'Comandante Aldric Vela-Azur', title: 'Espada de la academia', race: 'Humano', rank: 'lider', difficulty: 16, likes: ['deber', 'intimidar'], dislikes: ['secreto', 'tributo'], portrait: '⚔',
    personality: 'Rígido, honorable, marcado por el escuadrón de magos que entró y no volvió.', secret: 'Su hija fue una de las magas que entró en la Brecha. Él la oye por las noches.' },
  { id: 'torva', guild: 'azul', name: 'Torva Runahierro', title: 'Armera rúnica', race: 'Enana', rank: 'mayor', difficulty: 13, likes: ['negociar', 'deber'], dislikes: ['halagar'], portrait: '🔨',
    personality: 'Seca, perfeccionista. Solo respeta a quien cuida sus armas.', secret: 'Forja en secreto un arma capaz de matar al Durmiente, pero le falta un cristal.' },
  { id: 'sennet', guild: 'azul', name: 'Sennet', title: 'Centinela autónomo', race: 'Autónomo', rank: 'menor', difficulty: 11, likes: ['deber', 'prometer'], dislikes: ['intimidar', 'secreto'], portrait: '🤖',
    personality: 'Literal, leal, curioso por el humor.', secret: 'Su núcleo contiene órdenes aerianas que no puede leer.' },
  // Morado
  { id: 'nyx', guild: 'morado', name: 'La Hermana Nyx', title: 'Crisálida mayor', race: 'Desconocida (velada)', rank: 'lider', difficulty: 18, likes: ['secreto', 'prometer'], dislikes: ['deber', 'intimidar'], portrait: '🦋',
    personality: 'Suave, hipnótica, siempre parece saber lo que vas a decir.', secret: 'Es la hija del Comandante Aldric. Volvió de la Brecha.' },
  { id: 'caelum', guild: 'morado', name: 'Profesor Caelum Ward', title: 'Catedrático de historia', race: 'Aeriano', rank: 'mayor', difficulty: 14, likes: ['secreto', 'halagar'], dislikes: ['deber'], portrait: '📜',
    personality: 'Erudito, amargado con la academia por la mentira del Cantar.', secret: 'Conoce el nombre verdadero del Gran Hechicero.' },
  { id: 'grieta', guild: 'morado', name: 'La Brecha', title: 'La propia prisión', race: '—', rank: 'menor', difficulty: 12, likes: ['prometer', 'tributo'], dislikes: ['deber', 'intimidar'], portrait: '👁',
    personality: 'Habla con la voz de los muertos que conoces. Promete lo que más deseas.', secret: 'No es el hechicero: es la esencia de los héroes, cansada de contenerlo.' },
]
export const magesOf = (g: GuildId) => MAGES.filter((m) => m.guild === g)

/* ───────── Ventajas: en qué se gastan los favores ───────── */
export interface Boon { id: string; guild: GuildId; name: string; cost: number; minRep: number; effect: string; macula?: number }
export const BOONS: Boon[] = [
  // Verde: curación
  { id: 'v-pocion', guild: 'verde', name: 'Poción de savia', cost: 2, minRep: -20, effect: 'Entrega una poción menor (2d4) a un Reclamado.' },
  { id: 'v-bendicion', guild: 'verde', name: 'Bendición de regeneración', cost: 4, minRep: 20, effect: 'El escuadrón cura 1 PV al inicio de cada turno durante un día.' },
  { id: 'v-purga', guild: 'verde', name: 'Purga a distancia', cost: 3, minRep: -20, effect: 'Elimina veneno, enfermedad y locura temporal de todo el escuadrón.' },
  { id: 'v-resurreccion', guild: 'verde', name: 'Ritual de retorno', cost: 12, minRep: 80, effect: 'Devuelve a la vida a un Reclamado muerto hoy, con la mitad de sus PV.' },
  // Naranja: ítems
  { id: 'n-cofre', guild: 'naranja', name: 'Cofre lanzado', cost: 3, minRep: -20, effect: 'Un cofre Refinado cae en la zona del escuadrón.' },
  { id: 'n-artefacto', guild: 'naranja', name: 'Artefacto de catálogo', cost: 7, minRep: 50, effect: 'Elige un objeto Raro del catálogo para un Reclamado.' },
  { id: 'n-mejora', guild: 'naranja', name: 'Mejora alquímica', cost: 5, minRep: 20, effect: 'Sube un tier un objeto (máx. Raro → Épico requiere Aliado).' },
  { id: 'n-brujula', guild: 'naranja', name: 'Brújula de la Brecha', cost: 6, minRep: 50, effect: 'Entrega una brújula que apunta al cristal más cercano.' },
  // Rojo: eventos
  { id: 'r-desvio', guild: 'rojo', name: 'Desviar la jauría', cost: 3, minRep: -20, effect: 'El próximo ataque de bestias va contra el escuadrón que elijas.' },
  { id: 'r-niebla', guild: 'rojo', name: 'Cortina de niebla', cost: 2, minRep: -20, effect: 'La zona del escuadrón queda oculta un turno: nadie puede verlos ni seguirlos.' },
  { id: 'r-evento', guild: 'rojo', name: 'Elegir el evento del alba', cost: 6, minRep: 50, effect: 'El representante elige el evento de mañana del catálogo.' },
  { id: 'r-regla', guild: 'rojo', name: 'Cambio de reglas', cost: 10, minRep: 80, effect: 'Una regla especial por un día (aprobada por el DM): «no se puede entrar a catacumbas», «tregua en el Altar»…' },
  // Azul: armas
  { id: 'a-afilado', guild: 'azul', name: 'Runas de filo', cost: 2, minRep: -20, effect: 'Un arma gana +1 daño durante un día.' },
  { id: 'a-arma', guild: 'azul', name: 'Arma de la Orden', cost: 6, minRep: 20, effect: 'Entrega un arma Rara a elección (de la clase del Reclamado).' },
  { id: 'a-sagrada', guild: 'azul', name: 'Consagrar arma', cost: 8, minRep: 50, effect: 'Un arma pasa a ser Sagrada: daño doble contra criaturas de la Brecha.' },
  { id: 'a-epica', guild: 'azul', name: 'Arsenal del Comandante', cost: 14, minRep: 80, effect: 'Un arma Épica del catálogo.' },
  // Morado: la Brecha
  { id: 'm-susurro', guild: 'morado', name: 'Susurro de la Brecha', cost: 2, minRep: -100, effect: 'Revela la ubicación exacta de un cristal o de un escuadrón.', macula: 1 },
  { id: 'm-pacto', guild: 'morado', name: 'Pacto de esencia', cost: 4, minRep: -100, effect: 'Un Reclamado gana +2 a todo durante un combate; después tira locura.', macula: 2 },
  { id: 'm-atajo', guild: 'morado', name: 'Atajo crisálida', cost: 5, minRep: 20, effect: 'El escuadrón aparece en la sala anterior al jefe de una catacumba.', macula: 2 },
  { id: 'm-maldicion', guild: 'morado', name: 'Maldición dirigida', cost: 6, minRep: 50, effect: 'Un escuadrón rival tira con desventaja durante un día.', macula: 3 },
  { id: 'm-nombre', guild: 'morado', name: 'El nombre verdadero', cost: 12, minRep: 80, effect: 'Revela el nombre del Gran Hechicero: abre la Cámara del nombre y da ventaja permanente contra él.', macula: 5 },
]

/* ───────── Misiones secundarias del representante ───────── */
export interface Mission { id: string; guild: GuildId; giver: string; tier: 1 | 2 | 3; title: string; task: string; reward: string; rewardKind: 'favores' | 'equipo' | 'aliado' | 'secreto'; conflict?: string }
export const MISSIONS: Mission[] = [
  { id: 'mv1', guild: 'verde', giver: 'lis', tier: 1, title: 'El hermano perdido', task: 'Asegurar que el hermano de Lis (otro escuadrón) sobreviva al menos 3 días.', reward: '4 Semillas', rewardKind: 'favores', conflict: 'El Cónclave quiere que muera en público.' },
  { id: 'mv2', guild: 'verde', giver: 'orin', tier: 2, title: 'Muestras del bioma tóxico', task: 'Que tu escuadrón recoja 3 muestras en zonas tóxicas.', reward: 'Bálsamo del Círculo: cada Reclamado empieza los combates con +2 PV temporales.', rewardKind: 'equipo' },
  { id: 'mv3', guild: 'verde', giver: 'yelena', tier: 3, title: 'Misericordia', task: 'Tu escuadrón perdona la vida a un escuadrón derrotado.', reward: 'Aliado final: Yelena sostendrá a tu escuadrón en la batalla contra el Durmiente (1 resurrección).', rewardKind: 'aliado', conflict: 'El Cónclave Escarlata pierde 20 de reputación contigo.' },
  { id: 'mn1', guild: 'naranja', giver: 'pip', tier: 1, title: 'Prueba de producto', task: 'Un Reclamado usa un objeto experimental del gremio en combate (puede fallar).', reward: '4 Ascuas', rewardKind: 'favores' },
  { id: 'mn2', guild: 'naranja', giver: 'cyra', tier: 2, title: 'Chatarra celestial', task: 'Traer una pieza del Observatorio Caído.', reward: 'Un objeto Épico de constructo a elegir.', rewardKind: 'equipo', conflict: 'Cyra es espía aeriana: la pieza puede acabar en el cielo.' },
  { id: 'mn3', guild: 'naranja', giver: 'brunhal', tier: 3, title: 'El grillete roto', task: 'Recuperar un fragmento del grillete de la prisión (en el Osario).', reward: 'Aliado final: Brunhal repara el sello durante la batalla final (el jefe pierde una fase).', rewardKind: 'aliado' },
  { id: 'mr1', guild: 'rojo', giver: 'tibalt', tier: 1, title: 'Un buen número', task: 'Tu escuadrón gana un combate de forma espectacular (con un Evento Especial de química).', reward: '4 Sellos de sangre', rewardKind: 'favores' },
  { id: 'mr2', guild: 'rojo', giver: 'morrigan', tier: 2, title: 'Los ojos que faltan', task: 'Eliminar los cuervos del Cónclave de una zona… sin que Velkan lo sepa.', reward: 'Morrigan te avisa de cada evento con un día de antelación.', rewardKind: 'secreto' },
  { id: 'mr3', guild: 'rojo', giver: 'velkan', tier: 3, title: 'El gran final', task: 'Provocar una traición entre dos escuadrones rivales.', reward: 'Aliado final: el Cónclave abre una puerta directa a la prisión, sin pruebas previas.', rewardKind: 'aliado', conflict: 'El Círculo de la Savia pierde 30 de reputación contigo.' },
  { id: 'ma1', guild: 'azul', giver: 'sennet', tier: 1, title: 'Patrulla', task: 'Tu escuadrón limpia una zona de minions.', reward: '4 Lingotes azur', rewardKind: 'favores' },
  { id: 'ma2', guild: 'azul', giver: 'torva', tier: 2, title: 'El metal del Yunque', task: 'Traer escoria del corazón de Ignavar.', reward: 'Un arma Épica forjada para un Reclamado.', rewardKind: 'equipo' },
  { id: 'ma3', guild: 'azul', giver: 'aldric', tier: 3, title: 'La hija', task: 'Averiguar qué pasó con la hija de Aldric (la respuesta está en la Cofradía).', reward: 'Aliado final: Aldric y la Orden luchan junto a tu escuadrón (+2 ATQ a todos).', rewardKind: 'aliado', conflict: 'Si descubre que es Nyx, la Orden entra en guerra con la Cofradía.' },
  { id: 'mm1', guild: 'morado', giver: 'grieta', tier: 1, title: 'Escuchar', task: 'Un Reclamado pasa una noche junto a una grieta de la Brecha.', reward: '3 Fragmentos de brecha y un secreto.', rewardKind: 'secreto', conflict: '+1 Mácula.' },
  { id: 'mm2', guild: 'morado', giver: 'caelum', tier: 2, title: 'El Cantar verdadero', task: 'Reunir 3 fragmentos del Cantar en las catacumbas.', reward: 'La verdad completa de la última batalla y el Libro Sin Final.', rewardKind: 'equipo' },
  { id: 'mm3', guild: 'morado', giver: 'nyx', tier: 3, title: 'Abrir la crisálida', task: 'Entregar un cristal a la Cofradía en lugar de al Altar.', reward: 'Aliado final: la Brecha misma. El destino del Durmiente cambia: final alternativo.', rewardKind: 'aliado', conflict: 'Traición a la academia. Todos los demás gremios pasan a Hostil.' },
]

/* ───────── Mácula: corrupción del representante ───────── */
export const MACULA_TIERS = [
  { at: 0, name: 'Limpio', effect: '—' },
  { at: 3, name: 'Manchado', effect: 'La Orden del Acero Azur lo nota: −10 rep. Los favores morados cuestan −1.' },
  { at: 6, name: 'Marcado', effect: 'Sueños del Durmiente. El representante puede hablar con la Brecha sin audiencia (1/día).' },
  { at: 9, name: 'Tocado', effect: 'Los gremios verde y azul no lo reciben. El jefe final conoce los planes del escuadrón.' },
  { at: 12, name: 'Crisálida', effect: 'El representante empieza a transformarse. En la batalla final, tira SAB 15 o se une al Durmiente.' },
]

export const REPRESENTATIVE_TURN = [
  'Cada día, en la fase de Representantes, cada representante tiene 3 audiencias.',
  'Audiencia: elegir mago y acercamiento, y tirar. Resultado en favores y reputación (y rivalidades).',
  'Gastar favores: comprar ventajas para el escuadrón (no gasta audiencia).',
  'Misiones: aceptar (1 audiencia) y entregar (gratis) misiones de los gremios.',
  'Intriga (1 audiencia): sabotear al representante rival si se tiene un secreto suyo.',
]
