/**
 * Catacumbas (dungeons) de La Criba: temas, cristales, salas, trampas, puzzles y cerraduras.
 * El generador (shared/gen/dungeon.ts) combina estas piezas con una semilla reproducible.
 */
import type { DungeonTheme } from './monsters'

/* ───────── Cristales Primigenios: fragmentos de la esencia de los héroes ───────── */
export interface Crystal { id: string; name: string; color: string; virtue: string; power: string; lore: string }
export const CRYSTALS: Crystal[] = [
  { id: 'valor', name: 'Cristal del Valor', color: '#ff5a4f', virtue: 'Valor',
    power: 'Quien lo porta tiene ventaja en tiradas de miedo y +1 ATQ. El escuadrón gana 1 Química al reclamarlo.',
    lore: 'Late como un corazón acelerado. Dicen que guarda la esencia del héroe que cargó primero contra el hechicero.' },
  { id: 'memoria', name: 'Cristal de la Memoria', color: '#4fb8ff', virtue: 'Memoria',
    power: 'Quien lo porta ve fragmentos del Cantar verdadero: una vez por día, el DM responde con verdad una pregunta sobre la sede.',
    lore: 'Dentro se mueven imágenes de la última batalla, la verdadera.' },
  { id: 'sacrificio', name: 'Cristal del Sacrificio', color: '#e6d3ff', virtue: 'Sacrificio',
    power: 'Una vez por día, el portador recibe el daño destinado a un aliado. Al final de la Criba, sin él no se puede reforzar el sello.',
    lore: 'Frío al tacto. Es el más pesado de los tres, aunque es el más pequeño.' },
]

/* ───────── Temas de catacumba ───────── */
export interface ThemeDef {
  id: DungeonTheme; name: string; desc: string; palette: [string, string]; bossId: string
  ambience: string[]; hazards: string[]; minionPool: string[]; midPool: string[]
}
export const THEMES: ThemeDef[] = [
  { id: 'forja', name: 'La Forja Sepultada', desc: 'Una ciudadela enana bajo la arena. Los hornos siguen encendidos.', palette: ['#3a1608', '#ff7a2e'], bossId: 'ignavar',
    ambience: ['El suelo está tibio.', 'Golpes de martillo lejanos, a ritmo.', 'Huele a metal y a pelo quemado.', 'Ríos de escoria iluminan las paredes.'],
    hazards: ['Escoria fundida', 'Vapor a presión', 'Yunque que cae'], minionPool: ['chispa-forja', 'rata-brecha'], midPool: ['carcelero-ceniza'] },
  { id: 'hundidos', name: 'Catacumba de los Hundidos', desc: 'El palacio inundado del último imperio ranamano.', palette: ['#06202a', '#2fc6c0'], bossId: 'tlaloqua',
    ambience: ['El agua llega a las rodillas.', 'Coros apagados bajo el agua.', 'Mosaicos de ranas con corona.', 'Algo grande se mueve bajo la superficie.'],
    hazards: ['Corriente', 'Agua profunda', 'Sanguijuelas'], minionPool: ['ranacuajo-ahogado', 'esqueleto-guardian', 'escarabajo-sal'], midPool: ['caballero-ahogado', 'tejedora', 'gusano-sal'] },
  { id: 'jardin', name: 'El Jardín Invertido', desc: 'Un bosque élfico que crece hacia abajo, con el cielo bajo los pies.', palette: ['#0c2410', '#9be36a'], bossId: 'madre-espina',
    ambience: ['Las raíces cuelgan como lámparas.', 'Llueve hacia arriba.', 'Flores que giran para mirarte.', 'Huele a tierra húmeda y a sangre vieja.'],
    hazards: ['Polen soporífero', 'Raíces que atrapan', 'Caída al cielo'], minionPool: ['espina-andante', 'larva-crisalida', 'polilla-esencia'], midPool: ['driada-marchita', 'tejedora'] },
  { id: 'observatorio', name: 'El Observatorio Caído', desc: 'Una torre aeriana que cayó del cielo y se clavó de punta.', palette: ['#0d1030', '#8f7bff'], bossId: 'prototipo-cero',
    ambience: ['La gravedad tira hacia la pared.', 'Mapas estelares que siguen girando.', 'Zumbido eléctrico constante.', 'Autónomos apagados en posición de firmes.'],
    hazards: ['Gravedad alterada', 'Descarga eléctrica', 'Vacío'], minionPool: ['dron-roto', 'sombra-menor', 'polilla-esencia'], midPool: ['centinela-aeriano', 'mago-perdido'] },
  { id: 'osario', name: 'El Osario del Cantar', desc: 'Las criptas bajo la academia, junto a la prisión. Aquí cayeron los héroes.', palette: ['#1a1024', '#d9b3ff'], bossId: 'eco-primigenio',
    ambience: ['Versos del Cantar tallados en cada hueso.', 'Las antorchas arden violeta.', 'Se oye respirar algo enorme bajo el suelo.', 'Frío que no viene de ningún sitio.'],
    hazards: ['Susurros (locura)', 'Suelo de huesos', 'Grietas de la Brecha'], minionPool: ['esqueleto-guardian', 'sombra-menor', 'larva-crisalida'], midPool: ['eco-heroe', 'mago-perdido', 'tejedora'] },
]
export const themeById = (id: DungeonTheme) => THEMES.find((t) => t.id === id)!

/* ───────── Tipos de sala ───────── */
export type RoomKind = 'entrada' | 'equipamiento' | 'minions' | 'puzzle' | 'puzzle-legendario' | 'mercader' | 'trampa' | 'jefe' | 'cristal' | 'descanso' | 'medio'
export interface RoomKindDef { id: RoomKind; name: string; icon: string; color: string; desc: string; dmGuide: string }
export const ROOM_KINDS: RoomKindDef[] = [
  { id: 'entrada', name: 'Entrada', icon: '⛩', color: '#9a8f7a', desc: 'Umbral de la catacumba.', dmGuide: 'Describe el ambiente del tema. Aquí no hay combate. Ofrece una pista del jefe.' },
  { id: 'equipamiento', name: 'Sala de equipamiento', icon: '🗃', color: '#5fbf6a', desc: 'Armeros, cofres y cadáveres con equipo.', dmGuide: 'Botín visible a la entrada; el oculto requiere Alerta. Algún cofre puede ser un mimético (opcional).' },
  { id: 'minions', name: 'Sala de minions', icon: '☠', color: '#d9534f', desc: 'Nido o guarnición de criaturas débiles.', dmGuide: 'Combate en oleadas. Si el escuadrón entra en sigilo (Subterfugio), primer asalto con ventaja.' },
  { id: 'medio', name: 'Sala del guardián', icon: '⚔', color: '#e0703a', desc: 'Un enemigo medio custodia el paso.', dmGuide: 'Un rival serio. Suele haber una ventaja ambiental que se descubre explorando.' },
  { id: 'puzzle', name: 'Sala de puzzle', icon: '🧩', color: '#4d8fe0', desc: 'Una prueba bloquea la siguiente puerta.', dmGuide: 'El puzzle abre la puerta principal. Fallar no bloquea para siempre: tiene un coste (daño, tiempo, ruido).' },
  { id: 'puzzle-legendario', name: 'Cámara del enigma', icon: '✶', color: '#ff9a2e', desc: 'Puzzle opcional y difícil. Premio legendario.', dmGuide: 'Sala secreta u opcional. Puzzle de varios pasos. Recompensa: una pieza Legendaria o un Épico a elegir.' },
  { id: 'mercader', name: 'Sala del mercader', icon: '⚖', color: '#c9a227', desc: 'Un comerciante imposible en mitad de la catacumba.', dmGuide: 'Vende y compra con coronas. Puede saber dónde está la cámara del enigma. Neutral: atacarlo trae consecuencias.' },
  { id: 'trampa', name: 'Sala trampa', icon: '⏳', color: '#ff4d6d', desc: 'Se cierra y empieza la cuenta atrás.', dmGuide: 'Al entrar se activa: hay pocos asaltos para escapar. Usa el contador de la escena.' },
  { id: 'descanso', name: 'Santuario', icon: '🕯', color: '#a0d8ef', desc: 'Un rincón seguro bendecido por los héroes.', dmGuide: 'Descanso corto: recuperan 1d4 PV y 1 Química si comparten una historia.' },
  { id: 'jefe', name: 'Sala del jefe', icon: '👑', color: '#a35ee8', desc: 'El guardián del cristal.', dmGuide: 'Combate en fases. La sala tiene una mecánica propia del jefe.' },
  { id: 'cristal', name: 'Relicario', icon: '💎', color: '#ffffff', desc: 'El cristal primigenio, tras el jefe.', dmGuide: 'Reclamar el cristal avisa a toda la sede: el Cónclave lo anuncia. Los demás escuadrones saben quién lo tiene.' },
]
export const roomKind = (id: RoomKind) => ROOM_KINDS.find((r) => r.id === id)!

/* ───────── Descubrimiento por sala: capas que se revelan ───────── */
export interface DiscoveryLayer { id: string; name: string; check: string; dc: number; text: string }
export const DISCOVERY_RULE =
  'Cada sala tiene capas. Visible: lo que se ve al entrar. Oculto: requiere Alerta. Arcano: requiere Erudición o un hechicero. Secreto: requiere una acción concreta (mover, empujar, decir algo). El DM revela cada capa en la pantalla escénica.'
export const SECRET_POOL = [
  'Una baldosa suelta esconde un cofre (botín +1 tier).',
  'Un mural del Cantar muestra la debilidad del jefe.',
  'Un pasadizo conecta con otra sala (atajo).',
  'Un cadáver de un mago perdido lleva un diario: pista de la cámara del enigma.',
  'Una runa de la Brecha: tocarla da 1d6 de maná y +1 Mácula al representante.',
  'Un mecanismo que desactiva la trampa de la sala contigua.',
  'Un nido de larvas: si se quema, la siguiente sala de minions tiene la mitad de enemigos.',
  'Inscripciones de otro escuadrón: pasaron por aquí hace poco.',
  'Una fuente bendecida: cura 1d4 una sola vez.',
  'Una grieta por la que se ve la prisión. Quien mire tira locura y gana 1 Química.',
]
export const ARCANE_POOL = [
  'Un glifo de protección: quien lo active gana +2 DEF en esta catacumba.',
  'Residuo mágico: aquí murió un hechicero. Su último hechizo se puede reutilizar una vez.',
  'Un círculo de invocación roto. Reactivarlo trae un aliado temporal… o algo peor.',
  'La pared es una ilusión: detrás hay una sala de equipamiento.',
  'Ecos de la última batalla: +1 a Erudición sobre el jefe.',
]

/* ───────── Trampas ───────── */
export interface Trap { id: string; name: string; detect: number; disarm: number; save: string; effect: string; themes: DungeonTheme[] | 'todas'; timed?: number }
export const TRAPS: Trap[] = [
  { id: 'placa-dardos', name: 'Placa de dardos', detect: 12, disarm: 12, save: 'DES 12', effect: '1d6 y Envenenado.', themes: 'todas' },
  { id: 'foso', name: 'Foso oculto', detect: 13, disarm: 10, save: 'DES 13', effect: 'Caída: 2d6 y queda separado del grupo.', themes: 'todas' },
  { id: 'hoja-pendulo', name: 'Hoja péndulo', detect: 11, disarm: 14, save: 'DES 14', effect: '2d6. Si falla por 5+, pierde un objeto.', themes: ['forja', 'osario', 'observatorio'] },
  { id: 'chorro-escoria', name: 'Chorro de escoria', detect: 12, disarm: 13, save: 'DES 13', effect: '2d6 fuego y la armadura de cuero se destruye.', themes: ['forja'] },
  { id: 'compuerta', name: 'Compuerta de inundación', detect: 14, disarm: 14, save: 'CON 12 por asalto', effect: 'La sala se llena en 4 asaltos.', themes: ['hundidos'], timed: 4 },
  { id: 'esporas', name: 'Nube de esporas', detect: 13, disarm: 12, save: 'CON 13', effect: 'Duerme 1d4 asaltos.', themes: ['jardin'] },
  { id: 'raices', name: 'Raíces estranguladoras', detect: 12, disarm: 13, save: 'FUE 13', effect: 'Atrapado: 1d4 por asalto hasta liberarse.', themes: ['jardin'] },
  { id: 'gravedad', name: 'Inversión gravitatoria', detect: 14, disarm: 15, save: 'DES 14', effect: 'Todos caen al techo: 1d6 y objetos sueltos se pierden.', themes: ['observatorio'] },
  { id: 'arco-voltaico', name: 'Arco voltaico', detect: 13, disarm: 14, save: 'DES 13', effect: '2d6; armaduras de metal tienen desventaja.', themes: ['observatorio', 'forja'] },
  { id: 'coro-susurros', name: 'Coro de susurros', detect: 15, disarm: 15, save: 'SAB 13', effect: 'Tirada de locura y ataca al aliado más cercano 1 asalto.', themes: ['osario'] },
  { id: 'paredes', name: 'Paredes que se cierran', detect: 13, disarm: 16, save: 'FUE 15 para frenar', effect: 'Aplastamiento: 4d6 si no salen antes del final.', themes: 'todas', timed: 5 },
  { id: 'sello-brecha', name: 'Sello de la Brecha', detect: 16, disarm: 16, save: 'SAB 14', effect: 'Se abre una grieta: aparecen 1d4 minions de Brecha cada asalto hasta cerrarla.', themes: ['osario', 'jardin', 'observatorio'], timed: 3 },
]

/* ───────── Salas trampa: cuenta atrás para escapar ───────── */
export interface TimedRoom { id: string; name: string; rounds: number; setup: string; escape: string; failure: string }
export const TIMED_ROOMS: TimedRoom[] = [
  { id: 'arena-reloj', name: 'El reloj de arena', rounds: 5, setup: 'Las puertas se sellan y la arena cae del techo.', escape: 'Encontrar la palanca (Alerta 13) y girarla (FUE 12 entre dos).', failure: 'Enterrados: 3d6 y salen por un pozo a la sala de la entrada.' },
  { id: 'camara-gas', name: 'Cámara de gas', rounds: 4, setup: 'Vapor verde brota de las rejillas.', escape: 'Taponar las 3 rejillas o forzar la puerta (Manipulación 14).', failure: 'Envenenados y 2d6.' },
  { id: 'techo-pinchos', name: 'El techo de pinchos', rounds: 5, setup: 'El techo baja un palmo por asalto.', escape: 'Detener el engranaje (Manipulación 14) o calzarlo con un arma (se pierde).', failure: '4d6 a todos los que sigan dentro.' },
  { id: 'inundacion', name: 'La inundación', rounds: 4, setup: 'El agua entra a chorro por cuatro bocas.', escape: 'Bucear hasta la reja (CON 12) y abrirla (FUE 13).', failure: 'Ahogo: 1d6 por asalto adicional hasta salir.' },
  { id: 'colapso', name: 'Colapso', rounds: 3, setup: 'Las columnas crujen. La sala se viene abajo.', escape: 'Correr: cada uno gasta todo su MOV. Quien no llegue tira DES 14.', failure: '3d6 y queda atrapado bajo escombros.' },
  { id: 'eco-hechicero', name: 'El eco del Durmiente', rounds: 4, setup: 'Una voz recita los nombres de los Reclamados. Cada nombre, alguien olvida quién es.', escape: 'Gritar más fuerte: recitar juntos su propio pacto (Comunicación 13 en grupo).', failure: 'Locura para todos y −2 Química.' },
]

/* ───────── Puzzles ───────── */
export interface Puzzle { id: string; name: string; difficulty: 1 | 2 | 3; legendary?: boolean; setup: string; solution: string; hints: string[]; failure: string; themes: DungeonTheme[] | 'todas' }
export const PUZZLES: Puzzle[] = [
  { id: 'estatuas', name: 'Las estatuas que miran', difficulty: 1, setup: 'Cuatro estatuas de los Héroes Primigenios. La puerta se abre cuando todas miran al mismo punto.', solution: 'Todas deben mirar a la grieta del suelo, no a la puerta: los héroes miraban al hechicero.', hints: ['Una estatua llora hacia abajo.', 'El Cantar dice: «miraron al abismo hasta el final».'], failure: 'Las estatuas golpean: 1d6 al que las mueva.', themes: 'todas' },
  { id: 'placas-peso', name: 'Las placas de pesaje', difficulty: 1, setup: 'Tres placas en el suelo con símbolos de raza. Una balanza al fondo.', solution: 'Peso total equilibrado: un enano, un elfo y un objeto pesado; o el ranamano tras usar Glotón Voraz.', hints: ['La balanza tiene marcas: «uno de piedra, uno de hoja, uno de hierro».'], failure: 'Se abre un foso bajo la placa equivocada (2d6).', themes: ['forja', 'hundidos'] },
  { id: 'cantar-incompleto', name: 'El verso perdido', difficulty: 2, setup: 'Una puerta con el Cantar tallado y el último verso en blanco. Hay un cincel.', solution: 'Escribir la verdad («no lo vencieron, lo encerraron»). El final académico activa una trampa.', hints: ['Otros versos están tachados y corregidos a mano.', 'Un esqueleto aprieta un papel: «mentimos».'], failure: 'Escribir el final falso: trampa Coro de susurros.', themes: ['osario'] },
  { id: 'reflejos', name: 'Sala de los reflejos', difficulty: 2, setup: 'Espejos y un haz de luz. Hay que llevar la luz a un ojo de cristal.', solution: 'Girar 4 espejos (cada giro 1 MOV). El DM describe el ángulo; los jugadores dibujan.', hints: ['Un espejo está roto: la luz lo atraviesa.'], failure: 'El haz quema: 1d6 al que esté en su camino.', themes: ['observatorio', 'osario'] },
  { id: 'raices-musicales', name: 'Las raíces cantoras', difficulty: 2, setup: 'Raíces que emiten notas al tocarlas. Una flor cerrada en el centro.', solution: 'Tocar la melodía del himno élfico (un bardo o Erudición 13 la conoce).', hints: ['Los pétalos tienen marcas en orden.', 'Un elfo con Sabiduría Ancestral la recuerda.'], failure: 'La flor escupe esporas (dormir).', themes: ['jardin'] },
  { id: 'mareas', name: 'Las compuertas de marea', difficulty: 2, setup: 'Tres compuertas y tres depósitos de agua. Hay que dejar el central lleno.', solution: 'Secuencia: abrir 1, cerrar 1, abrir 3, abrir 2, cerrar 3.', hints: ['Marcas de humedad en las paredes muestran niveles antiguos.'], failure: 'La sala se inunda (sala trampa de 4 asaltos).', themes: ['hundidos'] },
  { id: 'forja-runica', name: 'La forja rúnica', difficulty: 2, setup: 'Un yunque con tres runas apagadas y un horno.', solution: 'Forjar la llave con metal de un arma del escuadrón (se pierde) y la runa del clan correcto.', hints: ['Retratos de clanes enanos; uno está tachado.'], failure: 'El metal estalla: 1d6 al herrero.', themes: ['forja'] },
  { id: 'interrogatorio', name: 'El juez de piedra', difficulty: 1, setup: 'Una cabeza de piedra pregunta a cada uno: «¿Por qué te reclamaron?».', solution: 'Solo pasan los que dicen la verdad sobre su crimen (rol). Mentir con Manipulación 15 también funciona.', hints: ['Los ojos de la cabeza brillan ante una mentira.'], failure: 'El mentiroso descubierto queda encerrado hasta que otro confiese por él (+1 Química si lo hacen).', themes: 'todas' },
  // Legendarios
  { id: 'constelacion', name: 'La constelación de los Primigenios', difficulty: 3, legendary: true, setup: 'Un techo estrellado con siete estrellas apagadas. Siete pedestales con objetos de héroe.', solution: 'Colocar cada objeto bajo su estrella según el orden del Cantar. Requiere haber descubierto 3 secretos de la catacumba.', hints: ['Cada secreto de la catacumba muestra un héroe.', 'La séptima estrella no es un héroe: es el hechicero.'], failure: 'Las estrellas caen: 3d6 en área y el puzzle se reinicia.', themes: 'todas' },
  { id: 'ajedrez-sangre', name: 'El tablero de sangre', difficulty: 3, legendary: true, setup: 'Un tablero gigante: el escuadrón son las piezas. El rival es la catacumba.', solution: 'Tres victorias en mini-combates en casillas concretas, moviéndose como piezas.', hints: ['Las piezas enemigas repiten patrones.'], failure: 'Cada derrota: 2d6 a la pieza perdedora.', themes: 'todas' },
  { id: 'nombre-verdadero', name: 'El nombre del Durmiente', difficulty: 3, legendary: true, setup: 'Una puerta sin cerradura que pide un nombre.', solution: 'El nombre nunca registrado del Gran Hechicero. Solo se obtiene de la Cofradía de la Crisálida o del Cristal de la Memoria.', hints: ['La puerta se abre un dedo cuando alguien menciona a la Cofradía.'], failure: 'Decir un nombre falso: +1 Mácula al representante y 2d6 de daño psíquico.', themes: ['osario'] },
]

/* ───────── Cerraduras de puertas ───────── */
export type LockKind = 'abierta' | 'puzzle' | 'llave' | 'prueba' | 'sellada' | 'secreta'
export const LOCKS: Record<LockKind, { name: string; icon: string; desc: string }> = {
  abierta: { name: 'Abierta', icon: '▯', desc: 'Sin obstáculo.' },
  puzzle: { name: 'Cerrada por puzzle', icon: '🧩', desc: 'Se abre al resolver el puzzle de la sala.' },
  llave: { name: 'Con llave', icon: '🗝', desc: 'Llave en otra sala, o Manipulación 14 con herramientas.' },
  prueba: { name: 'Prueba', icon: '⚖', desc: 'Una prueba de atributo para cada miembro (FUE para empujar, SAB para resistir un susurro).' },
  sellada: { name: 'Sello del jefe', icon: '🔒', desc: 'Solo se abre al derrotar al guardián de la sala anterior.' },
  secreta: { name: 'Puerta secreta', icon: '◌', desc: 'No aparece en el mapa hasta descubrirla (Alerta 14).' },
}

/* ───────── Mercader de catacumba ───────── */
export const MERCHANTS = [
  { id: 'nilo', name: 'Nilo el Sin Prisa', race: 'ranamano', quirk: 'Acepta pagos en secretos además de coronas.', discount: 'Si le cuentas un secreto de otro escuadrón, −20 %.' },
  { id: 'brasa', name: 'Madre Brasa', race: 'enana', quirk: 'Solo vende armas y repara equipo.', discount: 'A los enanos les hace precio de clan (−25 %).' },
  { id: 'eco', name: 'El Eco Comerciante', race: 'desconocida', quirk: 'Vende cosas que pertenecieron a Reclamados muertos de esta edición.', discount: 'Compra cadáveres… o lo que llevaban.' },
  { id: 'vela', name: 'Vela', race: 'autónomo', quirk: 'Cobra en coronas y en baterías. Habla demasiado.', discount: 'Si un autónomo del escuadrón lo «actualiza», regala una poción.' },
] as const
