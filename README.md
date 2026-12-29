# La Brecha Crisálida

Dungeon Master Manager para **La Criba**, la campaña de Meridyan tipo Hunger Games. Tiene tres pantallas sincronizadas en tiempo real:

| Ruta | Quién | Qué |
|---|---|---|
| `/dm` | DM | Consola completa: escena, mapa, escuadrones, combate, catacumbas, representante, química, eventos y dados |
| `/escena` | TV/proyector | Pantalla escénica limpia: mapa con fichas, catacumba explorada, combate, gremios, eventos, dados volando y resultados |
| `/jugar` | Cada jugador | Entra con código de sala, elige su Reclamado y ve su hoja en vivo en el celular |
| `/catalogo` | Todos | Lore, equipo, hechizos, bestiario, catacumbas, gremios, química y arena |

## Arrancar

```bash
npm install
npm run dev:server   # API + WebSocket en :3030 (imprime la URL del DM con su clave)
npm run dev:web      # Vite en :5174
```

O ambos a la vez con `npm run dev`. La primera ejecución crea una partida de ejemplo en `data/state.json`: un escuadrón de jugadores, 3 escuadrones NPC y las 3 catacumbas de la sede. La clave del DM queda en `data/dm-key.txt` (o en la variable `DM_KEY`).

Para jugar en la mesa: abre `/escena` en la TV (doble clic = pantalla completa) y comparte con los jugadores `http://<IP-de-tu-laptop>:5174/jugar` junto con el código de sala.

**Producción** (un solo proceso que sirve la web y el WebSocket): `npm run build && npm start` en Railway, Fly, Render o la propia laptop.

## Scripts

- `npm test`: pruebas del motor (generación reproducible, conectividad de catacumbas, competencias de clase, dados, química, gremios, filtrado de secretos y combate).
- `npm run typecheck`: TypeScript estricto en cliente, servidor y `shared/`.

## Dónde está cada cosa

- Diseño completo y decisiones pendientes: [`docs/DISENO.md`](docs/DISENO.md)
- Contenido editable: `shared/catalog/*.ts` y `shared/lore/*.ts`
- Reglas y comandos: `shared/game/engine.ts`
