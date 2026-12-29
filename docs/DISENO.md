# La Brecha Crisálida: documento de diseño

Versión 0.1 · 16 de diciembre de 2026 · Base: lore de Meridyan (`meridian-site`) + idea principal del autor.

Esta aplicación **es** la campaña de La Criba, no un gestor genérico. Todo el contenido vive como datos tipados en `shared/` para que el motor, la consola del DM, la pantalla escénica y la hoja del jugador usen exactamente las mismas reglas.

## 1. Premisa

Hace 2000 años, los Héroes Primigenios no vencieron al Gran Hechicero: lo sellaron con su propia esencia, y la academia de magia se construyó encima para vigilarlo. Los académicos inventaron el final del Cantar para ocultarlo. Hoy la prisión se agrieta como una crisálida (la **Brecha**). Los mejores magos entraron y no volvieron. La academia envía emisarios a reclutar en secreto a personas nada honorables (los **Reclamados**), los agrupa al azar y los somete a **La Criba**: un torneo sangriento que elige al escuadrón que entrará a sellar al Durmiente otros cincuenta años.

**Victoria:** llevar los 3 Cristales Primigenios al Altar del centro de la sede, o ser el último escuadrón en pie.

Lore completo: `shared/lore/brecha.ts`. Lore original de Meridyan (razas, clases, facciones y reglas): `shared/lore/meridian-data.ts` y `docs/LORE-MERIDYAN-ORIGINAL.md`.

## 2. Estructura del día

| Fase | Qué ocurre | Pantalla escénica |
|---|---|---|
| Alba | El Cónclave anuncia el evento del día (`ARENA_EVENTS`) | Carta de evento a pantalla completa |
| Escuadrones | Moverse por el mapa, explorar, entrar a catacumbas, combatir | Mapa global, catacumba o combate |
| Representantes | 3 audiencias por representante, favores y misiones | Consejo de gremios |
| Noche | Descanso, heridas y química (Confesión, sobrevivir el día) | Banner de noche |

## 3. Sistemas

### Reglas base (Meridyan, sin cambios)
1d20 + habilidad/atributo (11+), ATQ contra DEF, pifia (1) y crítico (20), rol enfatizado, instintos y locura con el dado de aguante. Fórmulas en `shared/lore/lore.ts` → `deriveStats`.

### Química (`shared/catalog/chemistry.ts`)
El valor diferencial de la campaña. Tiene tres capas:
- **Reserva**: la moneda del escuadrón. Se gana con Gestos (+1), Sacrificios (+2), Confesiones (+1), sobrevivir el día (+1), victorias coordinadas y cristales. Se pierde con Abandono (−3 y −1 nivel de Sintonía), Robo, Traición y Ruptura.
- **Sintonía 0–5**: el total ganado en la edición. No baja al gastar y desbloquea Proezas más fuertes.
- **Vínculos entre pares**: cada Gesto, Sacrificio o Confesión dirigido a alguien suma un punto. Habilitan los Combos; con Pacto de sangre, el combo es crítico automático.

**Proezas:** Sincronía, Respaldo, Escudo humano, Tirada firme, Relevo, Combo, **Golpe asegurado** (el siguiente d20 es un 20 natural; el motor lo aplica de verdad en la siguiente tirada del escuadrón), Último aliento, **Evento Especial** (el DM da un veredicto: Épico = ocurre sin dados; Bueno = con ventaja y se devuelve la mitad; Insuficiente = no se gasta), Formación primigenia y Hazaña legendaria.

### Representante y gremios (`shared/catalog/guilds.ts`)
- 5 gremios con su moneda: Savia (verde, curación), Crisol (naranja, ítems), Cónclave Escarlata (rojo, eventos), Acero Azur (azul, armas) y **Cofradía de la Crisálida** (morado, colabora con la Brecha).
- La reputación va de −100 a 100, en 7 niveles. La **matriz de rivalidades** hace que subir con un gremio baje con sus rivales (Savia ↔ Cónclave, Crisol ↔ Azur, Cofradía contra todos).
- **Audiencias:** se elige mago y acercamiento (7 posibles). Se tira 1d20 + mod ±3 según los gustos del mago, contra su CD.
- **Mácula:** cada trato con la Cofradía corrompe al representante, con 5 umbrales; con 12, puede unirse al Durmiente en la batalla final.
- 15 magos con personalidad y secreto, 21 ventajas y 15 misiones de 3 niveles. Las misiones de nivel 3 dan **aliados para la batalla final** o un final alternativo.

### Catacumbas (`shared/catalog/dungeons.ts` + `shared/gen/dungeon.ts`)
- 3 cristales, 5 temas con su propio jefe y 11 tipos de sala: entrada, equipamiento, minions, guardián, puzzle, cámara del enigma (legendaria), mercader, sala trampa con cuenta atrás, santuario, jefe y relicario.
- **Descubrimiento por sala:** una capa visible, una oculta (Alerta, CD), una arcana (Erudición, CD) y una secreta (una acción concreta). El DM revela cada capa y la escena la anima.
- 6 tipos de cerradura, 12 trampas, 6 salas con cuenta atrás, 11 puzzles (3 legendarios) y 4 mercaderes.
- **Generador con semilla:** la misma semilla da la misma catacumba. Garantiza entrada, al menos un puzzle-puerta, un guardián, una sala trampa, el jefe y el relicario sellado. Cada sala tiene su plano de casillas (pilares, cofres, enemigos, trampas ocultas, puertas).

### Bestiario (`shared/catalog/monsters.ts`)
12 minions, 10 medios y 6 jefes con fases al 50 % y al 25 %, debilidades y trasfondo. Están calibrados para PV 9–12. Los jefes escalan con el tamaño del escuadrón.

### Equipo (`shared/catalog/equipment.ts`)
- 5 tiers.
- 35 piezas base: las del reglamento, más armas de fuego (pólvora enana con mecanismos aerianos), focos arcanos, grimorios e instrumentos.
- Cada base se genera en Común, Refinado y Raro. Hay además 13 piezas Épicas y 11 Legendarias (incluida la Lágrima Primigenia), accesorios y consumibles: 147 objetos en total.
- **La categoría decide qué clase lo usa** (`CLASS_PROFICIENCY`): un guerrero no aprovecha un bastón arcano.
- Hechizos: 19 en 8 escuelas (4 de ellas prohibidas). El POD del equipo potencia la tirada, y la afinidad del foco duplica el escalado.

### Escuadrones NPC (`shared/gen/squad.ts`)
La dificultad (Fácil, Normal, Difícil, Élite o Legendario) decide el nivel, la tirada de atributos (3d6, 4d6 o heroica), el tier del equipo, la química inicial, los vínculos y las tácticas. La composición garantiza una vanguardia y, desde Difícil, un apoyo. El trasfondo y el crimen se generan como punto de partida editable.

### Arena (`shared/catalog/arena.ts` + `shared/gen/arena.ts`)
4 sedes (una por edición), 10 biomas con coste y efecto y 18 eventos en 8 tipos. El mapa es hexagonal, con regiones coherentes, el Altar central, 3 entradas de catacumba y puntos de inicio.

## 4. Arquitectura

```
shared/        lore, catálogos, generadores, motor (applyCommand) y proyecciones por rol
server/        Hono + WebSocket /ws; estado en memoria, persistido en data/state.json
src/pages/     DmConsole · ScenePage · PlayerPage · CatalogPage · Home
```

- **Autoridad única:** el DM envía comandos, el servidor los aplica una vez y difunde a cada rol su proyección: `dmView` lo ve todo; `sceneView` oculta notas, salas sin descubrir, escuadrones ocultos y tokens; `playerView` añade la hoja propia.
- **Efectos transitorios** (dados, daño, proezas, movimiento) viajan aparte como `fx` y la escena los anima.
- **Roles:**
  - DM: clave en `data/dm-key.txt` o en `DM_KEY`.
  - Escena: pública y sin secretos.
  - Jugador: código de sala + reserva exclusiva de personaje, con un token guardado en su navegador.


## 4b. Fase 1 · Mesa jugable (17 de diciembre de 2026)

- **Acciones declaradas desde el celular** (`shared/game/actions.ts`, pestaña Acción de `/jugar`):
  - El jugador elige el tipo de acción: Atacar, Hechizo, Objeto o Prueba.
  - Al atacar elige con qué arma y cómo: Normal, Poderoso (−2/+2), Preciso (+2/−2) o Defensivo (+2 DEF hasta su próximo turno). Después elige objetivo y puede describir su plan.
  - Cada elección aparece en la escena al instante (barra de plan y retícula sobre el objetivo), y **nada se resuelve hasta pulsar «Tirar»**.
  - El servidor tira contra la DEF efectiva, aplica el daño del arma, el crítico (daño máximo +1) y la pifia (guardia abierta), y avanza el turno.
  - La escena recibe el nuevo estado cuando los dados ya cayeron (ataque → daño → resultado).
- **Reglas de turno:**
  - En combate el jugador solo tira en su turno; el DM puede permitir tirar fuera de turno o pausar las acciones.
  - El DM fija la CD y la ventaja de cada plan, y puede tirar por cualquier unidad, criaturas incluidas.
- **Deshacer todo:**
  - Cada cambio, del DM o de un jugador, guarda una instantánea: 60 pasos que sobreviven a reinicios.
  - Ctrl+Z, botón Deshacer, o volver directamente a cualquier punto del historial.
  - Cubre acciones, días, consumibles, combates y partidas nuevas o importadas. Los jugadores conectados no pierden su acceso.
- **Respaldos:** exportar e importar la partida en JSON y copia automática cada 10 minutos en `data/backups`.
- **Creador de personajes:**
  - Atributos 3d6, a mano o tirados, con su modificador efectivo.
  - 2 talentos de raza y 1 de clase validados en el servidor (el elfo ladrón recibe los tres; el hechicero, los de su raza).
  - Kit filtrado por competencias, hechizos (las escuelas prohibidas desde nivel 6), crimen y trasfondo.
  - **Retrato por URL** (solo http/https), con el glifo como respaldo si la imagen falla.
- **Consumibles y hechizos automatizados:** curación, maná, purga, resurrección y humo; los hechizos de ataque, curación y efecto descuentan maná.
- **Botín** de las criaturas derrotadas, pendiente de repartir al ganar un combate.
- **Ciclo del día:** descanso (PV + nivel, maná lleno), +1 Química por sobrevivir juntos y evento del alba opcional.
- **Victoria automática:** los tres cristales en el Altar o el último escuadrón en pie.

## 4c. Pulido del motor (16 de diciembre de 2026)

Lista completa en `docs/PULIR.md`. Archivos nuevos: `shared/game/conditions.ts` (estados y duraciones) y `shared/game/talents.ts` (qué hace el motor con cada talento).

**Reglas que tuve que decidir porque el reglamento no las fija (revisar):**
1. **Posición por filas** en lugar de metros: vanguardia y retaguardia. Cuerpo a cuerpo solo entre vanguardias; Alcance (y armas arrojadizas) llega una fila más; a distancia y hechizos llegan a todo. La retaguardia queda expuesta si su vanguardia cae. Cambiar de fila: una vez por asalto.
2. **Duraciones** en turnos de la unidad afectada: envenenado 3 (−2 DEF y 1 de daño por turno), quemado 2 (1 de daño), aturdido 1, dormido 3, cegado/aterrado 2, maldito 3, escudo rúnico 3, formación 1.
3. **Socorrer**: Supervivencia contra CD 11. Con éxito, el incapacitado queda estable (deja de contar), pero sigue a 0 PV.
4. **La cuenta de muerte** (10 asaltos) solo corre en combate; las criaturas mueren al llegar a 0.
5. **Talentos**: los que no fijan usos son ilimitados (cuestan la acción). Excepciones: Arenga 1/día (regla), Vendas del Módulo 3/día (regla), Aliento nébulo 1/combate (decisión mía). Regeneración vívida cura 1d5 al terminar cada combate (cantidad decidida). La salamandra del Leviatán: 25 PV, ATQ +10 (regla), DEF 13 y 1d10 (decisión).
6. **Escape de serpiente**: 1–2 recibe el daño completo, 3–8 recibe lo que marque el dado, 9–10 lo esquiva; después pierde su turno.
7. **Combo** usa las armas equipadas de los dos. **Sincronía** solo repite la última acción resuelta (si después pasó otra cosa, no se puede).
8. **Terreno con efecto automático**: pantano (+1 ranamanos y salamandras), pantano y lago (+3 Adaptación anfibia), ruinas (+2 DEF a la retaguardia contra disparos), bioma tóxico (Instinto CON 13 cada turno). Los demás biomas se muestran como texto.

## 5. Decisiones pendientes del autor

1. **Nombres propuestos:** «La Criba», «Academia del Sello», «el Durmiente» y «Reclamados». Están todos en `BRAND` y se cambian en un solo lugar.
2. **Ediciones:** el texto dice que la sede cambia en cada edición, pero el lore sugiere que esta es la primera Criba. Hoy hay 4 sedes como catálogo. ¿Ediciones anteriores de prueba o solo la actual?
3. **El Gran Hechicero:** sus estadísticas son provisionales (`FINAL_BOSS`). Falta diseñar la batalla final con aliados, cristales y química.
4. **Representante:** hoy se modela como nombre + modificador social. ¿Debe tener una ficha completa de mago jugador?
5. **Reglas ambiguas** heredadas del plan de Meridyan (XP, maná/POD, salud mental) se mantienen como en el reglamento.

## 6. Siguientes pasos sugeridos

- Editor de catálogos desde la consola (hoy se editan en `shared/catalog/*.ts`).
- Acciones de combate guiadas («atacar a X» → tirada + daño aplicado en un paso).
- Mapa global con niebla de guerra por escuadrón y rutas con coste de bioma.
- Retratos e ilustraciones propias para jefes, magos y Reclamados.
- Sonido ambiental por escena y efectos de dados.
