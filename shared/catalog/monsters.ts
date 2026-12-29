/**
 * Bestiario de La Criba.
 * Calibración (Reclamados de nivel 1–5, PV 9–12, DEF 12–16):
 *   Minion: PV 3–8, DEF 10–12, ATQ +1/+2, 1d4–1d6 · débiles pero molestos, vienen en grupo.
 *   Medio:  PV 14–30, DEF 12–14, ATQ +3/+4, 1d6+1–1d8+1 · un rival serio para todo el escuadrón.
 *   Jefe:   PV 45–90 (×jugadores/4), DEF 14–16, ATQ +5, 2 acciones por asalto, fases al 50 % y al 25 %.
 */
export type Rank = 'minion' | 'medio' | 'jefe'
export type DungeonTheme = 'forja' | 'hundidos' | 'jardin' | 'observatorio' | 'osario'
export type Habitat = DungeonTheme | 'arena'

export interface Ability { name: string; text: string; recharge?: string }
export interface Phase { at: string; name: string; text: string }
export interface Monster {
  id: string
  name: string
  rank: Rank
  family: string
  pv: number
  def: number
  atq: number
  damage: string
  mov: number
  abilities: Ability[]
  weakness?: string
  resist?: string
  habitats: Habitat[]
  background: string
  loot: { tier: 'comun' | 'refinado' | 'raro' | 'epico' | 'legendario'; chance: number }[]
  phases?: Phase[]
  glyph: string
  groupSize?: string // minions
}

export const MONSTERS: Monster[] = [
  /* ═════════════ MINIONS ═════════════ */
  { id: 'rata-brecha', name: 'Rata de la Brecha', rank: 'minion', family: 'Alimaña', pv: 3, def: 10, atq: 1, damage: '1d4', mov: 40, glyph: '🐀', groupSize: '2d4',
    abilities: [{ name: 'Enjambre', text: '+1 ATQ por cada otra rata adyacente al blanco.' }, { name: 'Roer', text: 'Un impacto con 18+ destruye una ración o una antorcha.' }],
    habitats: ['arena', 'hundidos', 'osario', 'forja'], background: 'Ratas que bebieron agua filtrada por la prisión. Sus ojos brillan violeta.', loot: [{ tier: 'comun', chance: 0.1 }] },
  { id: 'larva-crisalida', name: 'Larva crisálida', rank: 'minion', family: 'Brecha', pv: 4, def: 10, atq: 1, damage: '1d4', mov: 15, glyph: '🐛', groupSize: '1d6',
    abilities: [{ name: 'Eclosión', text: 'Si sobrevive 3 asaltos, se convierte en Polilla de Esencia.' }, { name: 'Ácido', text: 'Al morir salpica: 1 de daño a adyacentes.' }],
    habitats: ['arena', 'osario', 'jardin'], background: 'Larvas que brotan de las grietas de la Brecha. Nadie sabe qué serán al crecer del todo.', loot: [{ tier: 'comun', chance: 0.15 }] },
  { id: 'polilla-esencia', name: 'Polilla de Esencia', rank: 'minion', family: 'Brecha', pv: 5, def: 12, atq: 2, damage: '1d4', mov: 50, glyph: '🦋',
    abilities: [{ name: 'Polvo de sueño', text: 'Instinto SAB 11 o el blanco pierde su próxima acción.', recharge: '5–6' }, { name: 'Vuelo', text: 'Solo atacable a distancia o con Alcance.' }],
    habitats: ['arena', 'jardin', 'osario', 'observatorio'], background: 'Larvas crisálidas que lograron eclosionar. Atraídas por la magia como a una llama.', loot: [{ tier: 'refinado', chance: 0.1 }] },
  { id: 'esqueleto-guardian', name: 'Esqueleto custodio', rank: 'minion', family: 'No-muerto', pv: 6, def: 12, atq: 2, damage: '1d6', mov: 25, glyph: '💀', groupSize: '1d4+1',
    abilities: [{ name: 'Reensamblaje', text: 'Se levanta con 2 PV al final del asalto salvo daño contundente o fuego.' }],
    weakness: 'Contundente', resist: 'Perforante', habitats: ['osario', 'hundidos'], background: 'Guardianes de la academia de hace siglos, enterrados con su deber todavía puesto.', loot: [{ tier: 'comun', chance: 0.25 }] },
  { id: 'chispa-forja', name: 'Chispa de forja', rank: 'minion', family: 'Elemental', pv: 4, def: 11, atq: 2, damage: '1d4 fuego', mov: 35, glyph: '🔥', groupSize: '1d6',
    abilities: [{ name: 'Ignición', text: 'Un impacto prende al blanco: 1 de daño por asalto hasta apagarlo (1 MOV).' }, { name: 'Estallido', text: 'Al morir: 1d4 a adyacentes.' }],
    weakness: 'Agua, frío', resist: 'Fuego', habitats: ['forja'], background: 'Brasas que la Forja Sepultada escupe cuando detecta intrusos.', loot: [{ tier: 'comun', chance: 0.1 }] },
  { id: 'ranacuajo-ahogado', name: 'Renacuajo ahogado', rank: 'minion', family: 'No-muerto', pv: 4, def: 10, atq: 1, damage: '1d4', mov: 30, glyph: '🐸', groupSize: '2d4',
    abilities: [{ name: 'Arrastre', text: 'Tres renacuajos sobre un blanco lo arrastran al agua (Instinto FUE 12).' }],
    habitats: ['hundidos'], background: 'Crías del antiguo imperio ranamano que nunca llegaron a nacer.', loot: [{ tier: 'comun', chance: 0.1 }] },
  { id: 'espina-andante', name: 'Espina andante', rank: 'minion', family: 'Planta', pv: 5, def: 11, atq: 2, damage: '1d4', mov: 20, glyph: '🌿', groupSize: '1d4+1',
    abilities: [{ name: 'Enredar', text: 'Impacto con 17+: el blanco queda enraizado 1 asalto.' }],
    weakness: 'Fuego', habitats: ['jardin', 'arena'], background: 'Brotes de Madre Espina que caminan sobre raíces como patas.', loot: [{ tier: 'comun', chance: 0.15 }] },
  { id: 'dron-roto', name: 'Dron autómata roto', rank: 'minion', family: 'Constructo', pv: 6, def: 13, atq: 2, damage: '1d6', mov: 40, glyph: '⚙', groupSize: '1d4',
    abilities: [{ name: 'Rayo de corte', text: 'Ataque a distancia 20 m.' }, { name: 'Protocolo fallido', text: 'Con 1 natural en su ataque, se daña a sí mismo 1d4.' }],
    weakness: 'Contundente, agua', resist: 'Veneno, locura', habitats: ['observatorio'], background: 'Pequeños autónomos aerianos sin amo, repitiendo órdenes de hace décadas.', loot: [{ tier: 'refinado', chance: 0.15 }] },
  { id: 'reclamado-roto', name: 'Reclamado roto', rank: 'minion', family: 'Humanoide', pv: 7, def: 11, atq: 2, damage: '1d6', mov: 30, glyph: '🗡', groupSize: '1d4',
    abilities: [{ name: 'Desesperado', text: 'Con menos de 3 PV, +2 ATQ y no huye.' }],
    habitats: ['arena'], background: 'Reclamados de escuadrones aniquilados que sobrevivieron solos. Ya no distinguen aliados.', loot: [{ tier: 'comun', chance: 0.4 }, { tier: 'refinado', chance: 0.1 }] },
  { id: 'cuervo-conclave', name: 'Cuervo del Cónclave', rank: 'minion', family: 'Bestia', pv: 3, def: 12, atq: 1, damage: '1d4', mov: 60, glyph: '🐦‍⬛', groupSize: '1d6',
    abilities: [{ name: 'Ojos del Cónclave', text: 'Mientras viva uno, el Cónclave Escarlata sabe dónde está el escuadrón.' }],
    habitats: ['arena'], background: 'El Cónclave Escarlata los suelta sobre la arena para no perderse nada del espectáculo.', loot: [] },
  { id: 'sombra-menor', name: 'Sombra menor', rank: 'minion', family: 'Brecha', pv: 5, def: 12, atq: 2, damage: '1d4 frío', mov: 30, glyph: '👤', groupSize: '1d4',
    abilities: [{ name: 'Incorpórea', text: 'Mitad de daño de armas no mágicas.' }, { name: 'Toque helado', text: 'Impacto: −1 FUE hasta descansar.' }],
    weakness: 'Luz, armas sagradas', habitats: ['osario', 'observatorio'], background: 'Restos de magos que entraron a la Brecha y no salieron completos.', loot: [{ tier: 'refinado', chance: 0.1 }] },
  { id: 'escarabajo-sal', name: 'Escarabajo de sal', rank: 'minion', family: 'Alimaña', pv: 6, def: 13, atq: 1, damage: '1d4', mov: 20, glyph: '🪲', groupSize: '1d6',
    abilities: [{ name: 'Caparazón', text: 'Ignora el primer impacto de cada combate.' }],
    habitats: ['arena', 'hundidos'], background: 'Comen sal y metal. Una armadura no les dura más de una noche.', loot: [] },

  /* ═════════════ MEDIOS ═════════════ */
  { id: 'carcelero-ceniza', name: 'Carcelero de Ceniza', rank: 'medio', family: 'Constructo', pv: 24, def: 14, atq: 3, damage: '1d8+1', mov: 25, glyph: '🛡',
    abilities: [{ name: 'Cadena', text: 'Ataque a 6 m que atrae al blanco hasta él.' }, { name: 'Brasa interior', text: 'Quien lo golpee cuerpo a cuerpo con 1 natural se quema 1d4.' }],
    weakness: 'Agua', resist: 'Fuego, veneno', habitats: ['forja'], background: 'Armaduras enanas rellenas de ceniza viva. Custodian las salas de la forja.', loot: [{ tier: 'refinado', chance: 0.6 }, { tier: 'raro', chance: 0.2 }] },
  { id: 'caballero-ahogado', name: 'Caballero ahogado', rank: 'medio', family: 'No-muerto', pv: 22, def: 13, atq: 3, damage: '1d8', mov: 25, glyph: '⚓',
    abilities: [{ name: 'Marea', text: 'Una vez por combate, inunda la sala: todos sin anfibios pierden 10 MOV.' }, { name: 'Pulmón de agua', text: 'Impacto con 18+: el blanco se ahoga, 1d4 por asalto hasta superar Instinto CON 12.' }],
    habitats: ['hundidos'], background: 'La guardia de élite de la Emperatriz Ahogada. Nunca supieron que el imperio cayó.', loot: [{ tier: 'refinado', chance: 0.5 }, { tier: 'raro', chance: 0.2 }] },
  { id: 'driada-marchita', name: 'Dríada marchita', rank: 'medio', family: 'Planta', pv: 18, def: 12, atq: 3, damage: '1d6+1', mov: 30, glyph: '🍂',
    abilities: [{ name: 'Fundirse', text: 'Se oculta en un árbol o raíz; reaparece con ventaja.' }, { name: 'Savia robada', text: 'Cura 1d6 a cualquier planta aliada.', recharge: '5–6' }],
    weakness: 'Fuego', habitats: ['jardin', 'arena'], background: 'Espíritus élficos del bosque, envenenados por las raíces de la Brecha.', loot: [{ tier: 'refinado', chance: 0.5 }] },
  { id: 'centinela-aeriano', name: 'Centinela aeriano', rank: 'medio', family: 'Constructo', pv: 26, def: 15, atq: 4, damage: '1d8+1', mov: 30, glyph: '🤖',
    abilities: [{ name: 'Escaneo', text: 'Revela a todos los ocultos en la sala.' }, { name: 'Descarga', text: 'Cono 6 m: 2d6, Instinto DES 13 mitad.', recharge: '6' }],
    weakness: 'Agua, contundente', resist: 'Veneno, locura', habitats: ['observatorio'], background: 'Un guardián autónomo de la primera generación. Obedece a un aeriano muerto hace siglos.', loot: [{ tier: 'raro', chance: 0.35 }] },
  { id: 'eco-heroe', name: 'Eco de héroe', rank: 'medio', family: 'Brecha', pv: 20, def: 14, atq: 4, damage: '1d8', mov: 35, glyph: '👻',
    abilities: [{ name: 'Recuerdo', text: 'Copia la última habilidad usada por un Reclamado y la usa contra él.' }, { name: 'Incorpóreo', text: 'Mitad de daño de armas no mágicas.' }],
    weakness: 'Armas sagradas', habitats: ['osario'], background: 'Fragmentos de los Héroes Primigenios atrapados en la esencia del sello. Pelean como si aún fuera aquella noche.', loot: [{ tier: 'raro', chance: 0.4 }] },
  { id: 'bestia-cribadora', name: 'Bestia cribadora', rank: 'medio', family: 'Bestia', pv: 30, def: 13, atq: 4, damage: '1d10', mov: 45, glyph: '🐺',
    abilities: [{ name: 'Rastro de sangre', text: 'Siempre sabe dónde está el Reclamado con menos PV.' }, { name: 'Embestida', text: 'Carga de 10 m: +1d6 y derriba.' }],
    habitats: ['arena'], background: 'El Cónclave Escarlata cría estas bestias para que la Criba no se estanque.', loot: [{ tier: 'refinado', chance: 0.4 }] },
  { id: 'mercenario-sombra', name: 'Asesino de las Sombras', rank: 'medio', family: 'Humanoide', pv: 16, def: 14, atq: 4, damage: '1d6+2', mov: 40, glyph: '🗡',
    abilities: [{ name: 'Golpe furtivo', text: 'Desde oculto: daño ×2.' }, { name: 'Desaparecer', text: 'Bomba de humo: se oculta y se mueve 10 m.', recharge: '1/combate' }],
    habitats: ['arena'], background: 'Las Sombras introducen sus propios asesinos para apostar sobre quién muere primero.', loot: [{ tier: 'raro', chance: 0.3 }] },
  { id: 'gusano-sal', name: 'Gran gusano de sal', rank: 'medio', family: 'Bestia', pv: 28, def: 12, atq: 3, damage: '1d10', mov: 20, glyph: '🪱',
    abilities: [{ name: 'Tragar', text: 'Impacto con 19+: engulle al blanco (1d6 por asalto, sale al hacer 8 de daño desde dentro).' }, { name: 'Excavar', text: 'Desaparece bajo tierra y emerge en otro punto.' }],
    habitats: ['arena', 'hundidos'], background: 'Habitan bajo las salinas de casi todas las sedes. Nadie sabe cómo llegan.', loot: [{ tier: 'refinado', chance: 0.3 }] },
  { id: 'mago-perdido', name: 'Mago perdido', rank: 'medio', family: 'Humanoide', pv: 15, def: 12, atq: 3, damage: '1d6', mov: 30, glyph: '🧙',
    abilities: [{ name: 'Bola de fuego', text: '2d6 en área 4 m.', recharge: '5–6' }, { name: 'Delirio', text: 'Habla con el Durmiente: 50 % de atacar a un aliado suyo.' }],
    habitats: ['osario', 'observatorio', 'arena'], background: 'Uno de los mejores magos que entraron a la Brecha. Salió, pero no del todo.', loot: [{ tier: 'raro', chance: 0.5 }] },
  { id: 'tejedora', name: 'Tejedora de catacumba', rank: 'medio', family: 'Bestia', pv: 20, def: 13, atq: 3, damage: '1d6+1 veneno', mov: 35, glyph: '🕷',
    abilities: [{ name: 'Telaraña', text: 'Zona de 4 m: quien entre queda atrapado (Instinto FUE 12).' }, { name: 'Veneno', text: 'Impacto: Envenenado (−2 DEF) hasta antídoto.' }],
    habitats: ['osario', 'jardin', 'hundidos'], background: 'Anidan en las salas que nadie ha pisado en siglos.', loot: [{ tier: 'refinado', chance: 0.4 }] },

  /* ═════════════ JEFES (guardianes de cristal) ═════════════ */
  { id: 'ignavar', name: 'Ignavar, el Yunque Hambriento', rank: 'jefe', family: 'Constructo', pv: 70, def: 15, atq: 5, damage: '2d6+1', mov: 20, glyph: '🔨',
    abilities: [
      { name: 'Martillazo', text: 'Golpe de 2d6+1. Con 17+ derriba.' },
      { name: 'Lluvia de escoria', text: 'Área 6 m: 2d6 fuego, Instinto DES 14 mitad.', recharge: '5–6' },
      { name: 'Forjar esbirros', text: 'Invoca 1d4 Chispas de forja.', recharge: '1/fase' },
    ],
    phases: [
      { at: '50 %', name: 'Al rojo vivo', text: 'Su cuerpo se agrieta: +2 daño, pero DEF −2. El suelo de la sala arde (1 de daño por asalto fuera de las placas frías).' },
      { at: '25 %', name: 'Fundición', text: 'Intenta fundir el cristal en su pecho. Si no muere en 3 asaltos, el cristal se daña y el escuadrón pierde 2 Química.' },
    ],
    weakness: 'Agua (daño doble y apaga la fase Al rojo vivo un asalto)', resist: 'Fuego, veneno, locura', habitats: ['forja'],
    background: 'El yunque donde se forjaron los grilletes del sello. Los enanos lo enterraron cuando empezó a pedir metal por sí solo. La Brecha le dio un cuerpo y hambre de esencia.',
    loot: [{ tier: 'epico', chance: 1 }, { tier: 'legendario', chance: 0.25 }] },
  { id: 'tlaloqua', name: 'Tlaloqua, la Emperatriz Ahogada', rank: 'jefe', family: 'No-muerto', pv: 60, def: 14, atq: 5, damage: '1d10+2', mov: 30, glyph: '👑',
    abilities: [
      { name: 'Tridente imperial', text: 'Ataque con Alcance 3 m: 1d10+2.' },
      { name: 'Decreto', text: 'Ordena a un Reclamado ranamano o salamandra: Instinto CAR 15 o lucha para ella 1 asalto.' },
      { name: 'Pleamar', text: 'La sala se inunda un nivel. A nivel 3, todos sin aletas tiran CON 12 cada asalto o se ahogan 1d6.', recharge: 'cada 2 asaltos' },
    ],
    phases: [
      { at: '50 %', name: 'Corte sumergida', text: 'Se levantan 2 Caballeros ahogados. Ella se vuelve intangible mientras vivan.' },
      { at: '25 %', name: 'Lamento del imperio', text: 'Grita: todos tiran locura. Cura 1d10 por cada Reclamado que falle.' },
    ],
    weakness: 'Fuego y sal (ignora su intangibilidad)', resist: 'Frío, veneno', habitats: ['hundidos'],
    background: 'La última emperatriz del imperio ranamano. Se ahogó en su palacio antes de rendirse a los humanos. La Brecha le prometió devolverle su imperio a cambio de custodiar el cristal.',
    loot: [{ tier: 'epico', chance: 1 }, { tier: 'legendario', chance: 0.25 }] },
  { id: 'madre-espina', name: 'Madre Espina', rank: 'jefe', family: 'Planta', pv: 75, def: 13, atq: 5, damage: '1d8+2', mov: 0, glyph: '🌹',
    abilities: [
      { name: 'Látigos', text: 'Dos ataques de 1d8+2 a blancos distintos a 9 m.' },
      { name: 'Polen', text: 'Área de toda la sala: Instinto CON 13 o Envenenado.', recharge: '5–6' },
      { name: 'Brote', text: 'Al inicio de cada asalto nacen 1d2 Espinas andantes.' },
    ],
    phases: [
      { at: '50 %', name: 'Floración', text: 'Revela 3 corazones (PV 8 cada uno). Mientras viva uno, ella cura 5 PV por asalto.' },
      { at: '25 %', name: 'Raíz profunda', text: 'La sala se invierte: el techo es el suelo. Todos tiran DES 13 o caen (1d6).' },
    ],
    weakness: 'Fuego (daño doble a los corazones)', resist: 'Contundente, veneno', habitats: ['jardin'],
    background: 'Fue la dríada guardiana del bosque élfico donde murió uno de los Héroes Primigenios. Bebió de su sangre durante dos mil años, y la Brecha la pudrió desde la raíz.',
    loot: [{ tier: 'epico', chance: 1 }, { tier: 'legendario', chance: 0.25 }] },
  { id: 'prototipo-cero', name: 'Prototipo Cero', rank: 'jefe', family: 'Constructo', pv: 80, def: 16, atq: 5, damage: '1d10+1', mov: 35, glyph: '🦾',
    abilities: [
      { name: 'Doble protocolo', text: 'Dos ataques por asalto (puños de 1d10+1 o cañón de 20 m de 2d6).' },
      { name: 'Reconfigurar', text: 'Cambia de modo: Asedio (+3 DEF, inmóvil) o Caza (+20 MOV, −2 DEF).', recharge: '1/asalto, acción gratuita' },
      { name: 'Orden prioritaria', text: 'Un Reclamado autónomo debe superar Instinto INT 15 o perder su turno.' },
    ],
    phases: [
      { at: '50 %', name: 'Núcleo expuesto', text: 'Su pecho se abre: un golpe al núcleo (DEF 18) hace daño triple.' },
      { at: '25 %', name: 'Autodestrucción', text: 'Cuenta atrás de 3 asaltos. Si llega a 0, explota: 4d6 a toda la sala. Puede desactivarse con Manipulación 16.' },
    ],
    weakness: 'Agua y rayo (pierde una acción)', resist: 'Veneno, locura, ilusión', habitats: ['observatorio'],
    background: 'El primer autónomo creado por los aerianos, abandonado en el observatorio cuando cayó del cielo. Sigue buscando a su creador para pedirle una orden que nunca llegó.',
    loot: [{ tier: 'epico', chance: 1 }, { tier: 'legendario', chance: 0.25 }] },
  { id: 'eco-primigenio', name: 'El Eco del Primigenio', rank: 'jefe', family: 'Brecha', pv: 65, def: 15, atq: 6, damage: '1d10+2', mov: 35, glyph: '⚜',
    abilities: [
      { name: 'Juramento', text: 'Ataque de 1d10+2. Contra quien use magia prohibida, daño doble.' },
      { name: 'Confusión eterna', text: 'Cree que el escuadrón es el Gran Hechicero. Diálogo con Comunicación 16 lo detiene un asalto.' },
      { name: 'Sacrificio', text: 'Se hace 10 de daño para sellar a un Reclamado: Instinto SAB 14 o queda atrapado hasta romper el sello (10 PV).', recharge: '1/fase' },
    ],
    phases: [
      { at: '50 %', name: 'Memoria del sello', text: 'Muestra la verdadera última batalla. Los Reclamados que la presencien ganan 1 Química y tiran locura.' },
      { at: '25 %', name: 'Descanso', text: 'Si alguien le dice la verdad (el hechicero sigue vivo), deja de luchar y entrega el cristal. Si no, se vuelve Furioso: +2 ATQ.' },
    ],
    weakness: 'La verdad (ver fase 25 %)', resist: 'Armas no mágicas (mitad), locura', habitats: ['osario'],
    background: 'La sombra de uno de los Héroes Primigenios, atrapada en la esencia del sello. Lleva dos mil años luchando la última batalla.',
    loot: [{ tier: 'epico', chance: 1 }, { tier: 'legendario', chance: 0.4 }] },
  { id: 'heraldo-crisalida', name: 'El Heraldo de la Crisálida', rank: 'jefe', family: 'Brecha', pv: 55, def: 14, atq: 5, damage: '1d8+3', mov: 50, glyph: '🦋',
    abilities: [
      { name: 'Alas de esencia', text: 'Vuela. Ataque en picado: 1d8+3 y empuja 6 m.' },
      { name: 'Susurro del Durmiente', text: 'Un Reclamado tira Instinto SAB 14 o cambia de bando 1 asalto.', recharge: '5–6' },
      { name: 'Polvo crisálida', text: 'Todos los minions de Brecha en la zona curan por completo.' },
    ],
    phases: [{ at: '50 %', name: 'Metamorfosis', text: 'Se envuelve en capullo 1 asalto (DEF 20). Si no se rompe, renace con 30 PV.' }],
    weakness: 'Luz, armas sagradas', resist: 'Veneno', habitats: ['arena'],
    background: 'No custodia ningún cristal: vaga por la sede. Es lo primero que la Brecha ha logrado sacar de la prisión. La Cofradía de la Crisálida lo considera un mensajero.',
    loot: [{ tier: 'epico', chance: 1 }] },
]

export const monsterById = (id: string) => MONSTERS.find((m) => m.id === id)
export const monstersBy = (rank: Rank, habitat?: Habitat) =>
  MONSTERS.filter((m) => m.rank === rank && (!habitat || m.habitats.includes(habitat)))

/** Escalado de jefes por tamaño del escuadrón. */
export const scaleBossPv = (pv: number, players: number) => Math.round(pv * Math.max(0.75, players / 4))

/** El jefe final, fuera de la arena. Ficha para la sesión final. */
export const FINAL_BOSS = {
  id: 'gran-hechicero',
  name: 'El Gran Hechicero, el Durmiente',
  pv: 200,
  def: 17,
  atq: 7,
  note: 'Stats provisionales para la sesión final. Los aliados del representante, los cristales y la química del escuadrón definen el combate. Diseño completo pendiente con el autor.',
}
