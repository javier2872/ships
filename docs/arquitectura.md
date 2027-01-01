# Arquitectura del código

Mapa del código de *Ships* para encontrar rápido de dónde sale cada cosa. Las decisiones técnicas y
el historial están en `CLAUDE.md`. Lo que hace el juego está en `docs/bitacora_juego.md`.

## 1. Cómo funciona un fotograma

```mermaid
flowchart LR
  main["main.js<br/>bucle (requestAnimationFrame)"] --> input["core/input.js<br/>joystick, teclas, pellizco"]
  main --> state["game/state.js<br/>partida (tiempo real)"]
  main --> wind["world/wind.js<br/>viento"]
  main --> ship["ship/physics.js<br/>barco"]
  main --> land["world/land/<br/>costa, colisión, etiquetas"]
  main --> sea["world/sea.js<br/>mar y olas"]
  main --> cam["core/camera.js"]
  main --> model["ship/model3d.js<br/>dibujo del barco"]
  main --> ui["ui/hud.js<br/>interfaz"]
  ui --> panels["brújula, minimapa, mapa de la región,<br/>perfil, ficha, ventana de la ciudad, misiones"]
  panels -. leen y cambian .-> state
```

`main.js` solo crea las piezas, las reúne en un objeto `app` y lleva el bucle. Lo que hacen las
piezas entre sí está en `src/app/` (cada clase recibe `app`): dónde está tu barco y cambiar de barco
(`placement.js`, `Placement`), el hundimiento y el rescate (`sinking.js`, `Sinking`), todos los
avisos con sus textos (`notices.js`, `Notices`) y qué suena (`sound_director.js`, `SoundDirector`).

En cada fotograma, `main.js` hace siempre lo mismo y en este orden:

1. Lee los controles.
2. Hace avanzar la partida con el reloj real (`stepGame`: `state.update()` y `notices.step()`).
3. Actualiza el viento y el barco, y comprueba los choques y el casco (`stepShip`); luego los
   puertos y los demás barcos de la flota (`stepFleet`).
4. Mueve los piratas (`pirates.update`, que devuelve eventos; `notices.pirateEvent` busca su aviso
   en la tabla `PIRATE` o, si le pasa a un barco que te sigue, en `FOLLOWER`) y el sonido.
5. Mueve las olas y la cámara.
6. Dibuja (`draw`), por este orden: el mar, la tierra, los barcos, los piratas y las etiquetas;
   luego la interfaz (`stepUI`).

Antes de empezar, `resolution.frame` (`core/resolution.js`) mira si el juego va lento y, si cambia
la resolución, llama a `resize()`. Cada paso termina con `perf.mark('…')` (`ui/perf_meter.js`): así
se sabe cuánto tarda cada parte (panel de fps con tres toques en la brújula; lo usa también la
prueba `rendimiento`). Si un cambio hace lento el juego, mirar ahí qué parte ha crecido.

Cuando la partida deja un resultado (alguien se va, motín, fin de un viaje), `app/notices.js` lo
avisa una sola vez con `watcher` (cada resultado lleva un número `seq`). Para llevar el barco a un
puerto (naufragio, motín, fin del viaje) se usa siempre `placement.relocate(ciudad)`.

La interfaz no mueve nada del mundo. Lo que hace es leer la partida (`GameState`) y llamar a sus
métodos (comprar, construir, aceptar…). Cada cambio guarda la partida y avisa a quien escuche
(`state.onChange`).

## 2. Carpetas

| Carpeta | Qué hay | Regla |
|---|---|---|
| `src/core/` | Utilidades sin nada del juego: matemáticas, ruido, cámara, controles, `mixin`, ajustes guardados (`prefs.js`) | No importa nada del juego |
| `src/app/` | Lo que une las piezas: dónde está tu barco, hundimiento, avisos y sonido | Recibe `app` (las piezas que crea `main.js`) |
| `src/data/` | Datos fijos: mercancías (precios, recetas, iconos), edificios, mapa generado | Sin estado |
| `src/game/` | La partida: dinero, comercio, producción, misiones, tiempo y guardado | No dibuja ni toca el DOM (página HTML) |
| `src/world/` | El mundo: viento, mar y tierra (costa, ciudades, colisión, etiquetas) | — |
| `src/ship/` | Física y dibujo del barco | — |
| `src/ui/` | Todo lo que va encima del mar (HTML y lienzos de la interfaz) | Lee y cambia la partida por sus métodos |
| `tools/` | Montaje (esbuild), mapa (Python), sprites del barco, este documento | Se ejecutan con `npm run …` |
| `tests/` | Pruebas en el navegador (Playwright) y `tests/unit/` (lógica, sin navegador) | — |

### Clases repartidas en varios ficheros

Dos clases grandes están partidas por temas. Sus métodos se añaden a la clase al final de su
fichero principal con `mixin()` (`core/mixin.js`) u `Object.assign`.

- **`Land`** (`world/land/land.js`): en `terrain.js`, `cities.js`, `labels.js`, `collision.js` y `routes.js`.
- **`GameState`** (`game/state.js`): en los `state_*.js` (tiempo, comercio, producción,
  tripulación, misiones, casco, viajes, bajos fondos, barco, combate, noticias, flota, puerto y
  rutas). La lectura y la comprobación de la partida guardada están en `save.js`. Dos ficheros no
  pueden tener un método con el mismo nombre (el segundo taparía al primero sin avisar):
  `grep -ohE "^  (get )?[a-zA-Z]+\(" src/game/state_*.js | sort | uniq -d` tiene que salir vacío.

## 3. ¿Dónde está…?

| Quiero cambiar / entender… | Dónde |
|---|---|
| **Cualquier número del juego** (precios de edificios, sueldos, ritmos, plazos, premios, bodega…) | `game/balance.js` |
| Precio base y receta de cada mercancía | `data/goods.js` (`PRICES`, `RECIPES`) |
| Cómo se calcula el precio en un mercado | `game/market.js` (`priceAt`, `buyPrice`, `sellPrice`) |
| Comprar y vender, la bodega | `game/state_trade.js` |
| Producción de los edificios, almacén | `game/state_production.js` (`produce`; sacar mercancía de tu almacén siempre con `takeStored`); coste y ritmo en `data/buildings.js` (`forGood`) |
| Paso del tiempo mientras se juega y pausa con el juego cerrado o en segundo plano | `game/state_time.js` (`update`, `simulate`, `pause`) |
| Partida guardada (qué se guarda, cómo se comprueba y la copia) | `game/save.js` (`sanitize`, `serialize`, `readSave`, `writeSave`) |
| Generar encargos, plazos y premios | `game/missions.js` (`make`, `refresh`; qué se puede pedir llevar: `buyable`) |
| Aceptar, entregar y que venzan las misiones; influencia | `game/state_missions.js` |
| Obstáculos del mar (rocas, arrecifes, islotes, bajos): dónde están y su dibujo | `world/hazards.js` (`Hazards`, `land.hazards`) |
| Daños del casco en cada fotograma (choques, roces, arrecifes, bajos) | `ship/hull.js` (`Hull.step`), llamado desde `main.js` |
| Vida del casco, naufragio y reparación | `game/state_hull.js` (`damageHull`, `shipwreck`, `repairPlan`, `repair`) |
| Pestaña Muelle (bodega; cargar y descargar con tu almacén) | `ui/city_window/port_tab.js` y `ui/city_window/warehouse_tab.js` (`WarehouseView`) |
| Pestaña Astillero (tu barco: nombre y ampliar; casco, reparación, defensas, armamento y flechas de fuego) | `ui/city_window/dock_tab.js` |
| Piratas: aparecer, IA, disparos, incendio, hundirse, tus andanadas, embestida y abordaje | `world/pirates.js` (`Pirates`: `think`, `course`, `closeIn`, `boarding`); dibujo en `world/pirates_draw.js`; en la partida `game/state_combat.js` (`shoot`, `takeVolley`, `board`); números en `game/balance.js` (`PIRATES`, también cómo navegan) |
| Perder la carga (naufragio, piratas) y animar a la tripulación | `game/state_missions.js` (`loseCargo`), `game/state_crew.js` (`cheer`) |
| Noticias que mueven los precios: cuándo llegan, qué tocan, su texto y su efecto en el precio | `game/news.js` (`makeNews`, `newsText`), `game/state_news.js` (`newsStep`, `applyNews`), `game/market.js` (`priceAt` × `g.news`), números en `balance.js` `NEWS` |
| Rumores de piratas y la zona donde salen más piratas | `game/rumors.js` (`rumorOf`), `game/state_news.js` (`hearRumor`, `pirateZone`), `world/pirates.js` (`zoneAt`, `spawnInZone`), `ui/region_map.js` (`drawRumor`) |
| Música (qué notas suenan y cómo se tocan, ambiente según lo que pasa) | `audio/composer.js` (`MOODS`, `bar`, `chord`, `motif`), `audio/music.js` (`Music`), `app/sound_director.js` (`SoundDirector.mood`) |
| Sonidos del mar, del puerto, de los remos y de la batalla | `audio/sfx.js` (`Sfx`: `scene`, `stroke`, `volley`, `event`), `app/sound_director.js` (`step`, `scene`, `rowSound`) |
| Cómo gira la vela con el viento | `ship/physics.js` (`Ship.yardFor`, `trimSail`), números en `balance.js` (`YARD_*`) |
| Espadas, Flechas, contrabando por tipos (armas, fardos, pasajeros) | `game/balance.js` (`WEAPONS`, `UNDERWORLD.SMUGGLE.KINDS`); cargas especiales en `data/goods.js` (`SPECIAL`, `isCargo`); `game/state_underworld.js` (`smuggleOffer`, `catchChance`) |
| Moral por encima de 100 | `game/state_crew.js` (`moraleTop`, `moraleBonus`, `elated`, `cheer`); números en `balance.js` (`MORALE.ELATED`); se ve en `ui/city_window/crew_tab.js` (`topView`) |
| Velocidad de los piratas (vela o remo con el viento) | `world/pirates.js` (`seaSpeed`), `ship/physics.js` (`sailFactor`, `rowSpeedFor`) |
| Influencia: premio de misiones, producción y precios | `game/state_missions.js` (`rewardOf`), `game/state_production.js` (`perHourAt`), `game/state_trade.js` (`bonus`) |
| Comprar al barco o al almacén | `game/state_trade.js` (`maxBuy`, `buy`, `roomFor`); `ui/city_window/market_tab.js` (`destPicker`) |
| No zarpar con menos de 8 marineros | `game/state_crew.js` (`canSail`, `sailBlock`); `ui/hud.js` (botón Zarpar) |
| Batallas con decisiones: embestida, remos partidos, cortar los cabos, órdenes, fuego y agua | `world/pirates.js` (`closeIn`, `ramFactor`, `breakOars`, `boardState`, `cutLines`, `giveOrder`); `game/state_combat.js` (`board`, `surrender`, `stealPart`, `burnStep`, `douse`); botones en `ui/board_bar.js`; flecha de aviso en `world/pirates_draw.js` (`drawRamWarn`) |
| Amarres por puerto y ampliarlo (muelle alargado, dársena) | `game/state_port.js` (`portFree`, `portPlan`, `upgradePort`); números en `balance.js` (`PORT`); muelles y amarraderos de cada nivel en `world/land/cities.js` (`makePort`, `setPortLevel`); «Puerto lleno» en `ui/hud.js` (`portFull`); fila en `ui/city_window/build_tab.js` (`portRow`) |
| Rutas comerciales de los capitanes | `game/state_route.js` (`cleanRoute`, `startRoute`, `routeStep`, `tradeAt`, `stopRoute`); números en `balance.js` (`ROUTE`); ventana en `ui/route_window.js` (`RouteWindow`); en el mapa, `ui/region_map.js` (`drawRoute`) |
| Navegar en grupo (los que te siguen: cuña, estela, atracar, piratas) | `world/convoy.js` (`Convoy`); los piratas contra tu grupo en `world/pirates.js` (`preyCtx`, `stateFor`, `defend`); «Seguirme» en `ui/profile_panel.js`; `state_fleet.js` (`followBlock`, `setFollow`, `followers`) |
| Flota: varios barcos, el seleccionado, comprar, cambiar de barco | `game/state_fleet.js` (`fleet`, `sel`, `SHIP_KEYS`, `withShip`, `buyShip`, `selectShip`); guardado en `game/save.js` (`fleetOf`); los demás barcos en el mar en `world/fleet_view.js` (`FleetView`); fichas en `ui/fleet_bar.js` (`FleetBar`); cambiar en `app/placement.js` (`switchShip`, `switchBlock`) |
| Ficha del barco en el mapa («Ver barco») | `ui/ship_card.js` (`ShipCard`); barra del casco en `ui/hud.js` (`syncHull`) |
| Qué produce y necesita cada ciudad como metrópolis (y su comprobación) | `tools/map/build_map.py` (`GOODS`) → `data/maps/fenicia.js` (`c.trade`); prueba en `tests/unit/improvements.test.mjs` |
| Escoltar a un mercante | `game/state_escort.js` (`escortOffer`, `acceptEscort`, `escortGo`, `escortProgress`, `escortStep`, `escortAttack`, `escortClear`, `escortDone`, `escortLost`, `escortTarget`), números en `balance.js` (`ESCORT`); su barco y su camino en `world/escort.js` (`Escort`); sus piratas en `world/pirates.js` (`spawnEscort`, `dropEscort`); avisos en `app/notices.js` (`escortEvent`, `escortWatchers`); oferta en `ui/city_window/missions_tab.js` (`escortView`); guardado en `game/save.js` (`escortOf`) |
| Talleres de las ciudades que gastan sus materias | `game/market.js` (`make`, `inputsHere`, `stalled`); «parado: falta …» en `ui/city_window/market_tab.js` (`stalledText`) |
| Mapa (costa, ciudades, versión y desplazamiento de las partidas de antes) | `tools/map/build_map.py` → `src/data/maps/fenicia.js` (`MAP.version`, `MAP.shiftY`); `game/save.js` (`movedMap`) |
| Asedios de piratas y griegos | `game/state_siege.js` (`siegeStep`, `startSiege`, `siegeAttack`, `siegeDefense`, `resolveSiege`, `siegeWon`, `siegeLost`, `siegeSunk`), `shrinkCity` en `state_city.js`, números en `balance.js` (`SIEGE`); sus barcos en `world/pirates.js` (`besiege`, `spawnSiege`, `dropSiege`); avisos en `app/notices.js` (`siegeWatchers`); textos en `ui/format.js` (`siegeLine`, `siegeNews`); recuadro en `ui/city_window/defense_tab.js` (`siegeBanner`); marca en `ui/region_map.js` (`drawSiege`); guardado en `game/save.js` (`siegeOf`) |
| Cartas del rey, favor y prisión | `game/state_royal.js` (`letterOffer`, `acceptLetter`, `royalDone`, `royalFailed`, `takeLetter`, `jail`, `prisonStep`, `bribe`), números en `balance.js` (`ROYAL`); los que van a por la carta en `world/pirates.js` (`hunt`, `spawnHunters`) y la trirreme en `pirates_draw.js` (`GREEK`); pestaña en `ui/city_window/palace_tab.js`; soborno en `underworld_tab.js`; aviso y puerto de la prisión en `app/notices.js` (`jailCity`) |
| Defensa de las ciudades: armero, granero, murallas, torre y guarnición | `game/state_defense.js` (`giveDefense`, `defenseInfo`, `defenseStep`, `forgeArms`, `worksPlan`, `buildWork`), números en `balance.js` (`DEFENSE`); pestaña en `ui/city_window/defense_tab.js`; guardado en `game/save.js` (`cityDefenseOf`) |
| Ciudades que crecen (pueblo, villa, ciudad, metrópolis): qué produce y necesita según su tamaño, crecer, avisos y dibujo | `game/city_level.js` (`bindCity`: getters `produce`, `needs`, `size`, `level`; `levelName`), `ui/format.js` (`sizeText`: «Villa · 120/350»), `game/state_city.js` (`growCity`, `cityInfo`), nivel de cada mercancía en `data/goods.js` (`TIER`), números en `balance.js` (`CITY_LEVELS`, `NEEDS_BY_SIZE`); el mercado abre lo nuevo en `game/market.js` (`sync`); el aviso en `app/notices.js` (`grewText`); casas en `world/land/cities.js` (`rebuildCity`, `CITY_R`, `CITY_HOUSES`); en la interfaz, `ui/city_window/build_tab.js` (`growthRow`), `market_tab.js` (`nothingYet`) y `ui/city_card.js` |
| Pruebas exploratorias de las misiones y del combate | `tools/qa/fuzz_missions.mjs`, `tools/qa/fuzz_combat.mjs` (`npm run test:fuzz`, corto: `test:fuzz:quick`) |
| El más cercano (puerto, pirata) | `core/math.js` (`MathX.nearest`); `Land.portNear` y `Land.berthNear` en `world/land/cities.js` |
| Botones de combate (Flechas, Fuego, Lanzas) | `ui/combat_bar.js` (`CombatBar`), en `main.js` |
| Niveles del barco (marineros, bodega, largo), ampliar, nombre, defensas y flechas de fuego | `game/state_ship.js`; números en `game/balance.js` (`SHIP`) |
| Largo del barco y defensas en el dibujo | `ship/model3d.js` (`st.len`, `gear`, `st.lead`); los choques con el largo en `world/land/collision.js` y `ship/hull.js` |
| Pestaña Tripulación (caras, moral, motín, capitán, contratar y paga; ventana «Elegir capitán») | `ui/city_window/crew_tab.js` |
| Qué pestañas hay y la línea de «para qué sirve» de cada una | `ui/city_window/city_window.js` (`CityWindow.TABS`, `intro`) |
| Moral de cada marinero, nombres, lo que dice, candidatos a capitán | `game/crew.js` (`Crew.step`, `Crew.talk`, `Crew.captains`); las frases, en `game/sayings.js` |
| Moral por remar mucho | `game/state_crew.js` (`setRowing`, `rowersExhausted`, `crewStep`), llamado desde `main.js` |
| Contratar / despedir, capitán, paga, sueldos, deserción al atracar | `game/state_crew.js` (`hire`, `fire`, `hireCaptain`, `setPay`, `crewStep`, `arrive`) |
| Caras de los marineros y capitanes (SVG) | `ui/faces.js` (`faceSVG`) |
| Misiones que se le piden al capitán (viaje con tu barco) | `game/state_voyage.js` (`voyagePlan`, `startVoyage`, `voyageStep`); botón en `ui/city_window/missions_tab.js`; panel `UI.showVoyage`; atraque en el destino en `app/placement.js` (`dockAt`) y aviso en `app/notices.js` |
| Espacio que ocupa cada mercancía (bodega 60, almacén 150) | `data/goods.js` (`SIZE`, `size`, `space`); `game/state_trade.js` (`cargoUsed`, `fitsInShip`), `game/state_production.js` (`storedUsed`) |
| Motín (8 marineros con la moral media < 10 al atracar) | `game/state_crew.js` (`mutinyRisk`, `mutiny`, `resetAll`); aviso en `app/notices.js` y `ui/city_window/crew_tab.js` |
| Bajos fondos: préstamos, perista, contrabando, ronda y dados | `game/state_underworld.js`; pestaña `ui/city_window/underworld_tab.js`; números en `game/balance.js` (`UNDERWORLD`) |
| Carga bloqueada de un transporte y deuda si falla | `game/state_trade.js` (`locked`, `free`), `game/missions.js` (`debt`) |
| Viento en un punto del mar | `world/wind.js` (`sample`) |
| Velocidad, timón, vela, remos del barco | `ship/physics.js` (`update`; remar: `stroke`, `rowSpeed`) |
| Iconos de los botones grandes | `ui/button_icons.js` |
| Atracar y zarpar | `ship/physics.js` (`dock`, `undock`, `maneuver`); camino que bordea la costa en `world/land/routes.js` (`dockRoute`); muelles y amarraderos en `world/land/cities.js` |
| Choques con la costa y los muelles | `world/land/collision.js` (`collide`) |
| Dónde se coloca la etiqueta de una ciudad | `world/land/labels.js` (`labelSide`) |
| Dibujo del barco | `ship/model3d.js` |
| Mar, olas, estela | `world/sea.js` |
| Relieve, texturas, montañas, bajíos | `world/land/terrain.js` |
| Costa y ciudades del mapa | `tools/map/build_map.py` → `data/maps/fenicia.js` (generado: no editar a mano) |
| Aviso del puerto, botones Atracar / Zarpar / Entrar | `ui/hud.js` (`updatePort`) |
| Ventana de la ciudad y sus pestañas | `ui/city_window/` |
| Ficha de la ciudad | `ui/city_card.js` |
| Mapa de la región, columna de iconos y panel por secciones (casa, barcos, ciudades, misiones, noticias, ajustes) | `ui/region_map.js`, `ui/profile_panel.js` |
| Arrastrar el mapa de la región con el dedo | `ui/region_map.js` (`listenDrag`, `drag`, `scrollTo`, `centerOnShip`, `drawScrollBar`; `VIEW_SPAN`) |
| Dibujo guardado de los barcos quietos de la flota | `world/fleet_view.js` (`drawCached`; `BOX`, `SPRITE_MS`, `SPRITE_MAX`) |
| El registro de la partida (copiar desde Ajustes) | `core/trace.js` (`TRACE`, `traceMethods`), `game/state.js` (`TRACED`), `ui/city_window/city_window.js` (`act`), `ui/profile_panel.js` (`traceAct`, `copyTrace`) |
| Exportar e importar la partida (Ajustes) | `game/save_code.js` (`exportCode`, `readCode`), `ui/save_panel.js` (`SavePanel`), `game/state.js` (`replaceSave`), `core/clipboard.js` |
| Que un doble toque no acepte dos misiones | `ui/city_window/city_window.js` (`ONE_SHOT`), `ui/city_window/missions_tab.js` (`acceptKeepingRow`) |
| La fecha de la versión en Ajustes | `tools/build/build.mjs` (`SHIPS_BUILT`), `ui/profile_panel.js` (`ajustes`) |
| El minimapa que sigue al barco | `ui/minimap.js` (`follow`; `VIEW_H`, `EAST`, `EDGE`) |
| Tormentas, remolinos y los islotes mar adentro | `world/storms.js` (`Storms`), `world/whirlpools.js` (`Whirlpools`), `world/hazards.js` (`whirls`, `seaIslets`, `whirlNear`, `inTheWay`), `BALANCE.STORM` / `WHIRL` / `SEA_K` |
| Cómo notan y esquivan los demás barcos las tormentas y los remolinos | `world/pirates.js` (`clear`, `heading`, `weather`), `world/convoy.js` (`open`, `weather`), `world/escort.js` (`place`, `look`), `game/state_hull.js` (`weatherHull`), `game/state_escort.js` (`escortWeather`), `world/land/routes.js` (`routeFree`) |
| Dónde y cuándo aparecen los piratas | `world/pirates_spawn.js` (`SpawnMethods`) |
| Icono del APK | `tools/icon/build_icon.py` (`npm run icon`) → `mobile/res/`, que copia `.github/workflows/android.yml` |
| Qué produce y necesita cada ciudad | `tools/map/build_map.py` (`GOODS`, `npm run map`) → `src/data/maps/fenicia.js` (`trade`) |
| Corrientes traicioneras (tiran hacia un islote) | `world/currents.js` (`Currents`), `world/hazards.js` (`pickCurrents`, `currentNear`), `main.js` (`seaPerils`), `BALANCE.CURRENT`, `HAZARDS.currents` |
| Que los piratas no pasen por encima de la costa, los muelles ni tu barco | `world/pirates.js` (`advance`, `keepGap`), `world/land/collision.js` (`bump`, `hullHits`) |
| Abordar tú a un pirata | `ui/combat_bar.js` (`board`, `can`), `world/pirates.js` (`canBoard`, `boardNow`), `app/notices.js` (`boardYou`) |
| Tamaño de las ciudades al empezar y para crecer | `game/state.js` (`startGrowth`), `BALANCE.CITY_START` / `CITY_LEVELS` |
| Casco dañado más lento | `ship/hull.js` (`speedFactor`), `BALANCE.HULL_SLOW_MIN`, `ui/city_window/dock_tab.js` (`damageText`) |
| Del mar a la pantalla | `core/view.js` (`screenOf`) |
| Los iconos de las mercancías | `data/goods_icons.js` (`goodsIcon`) |
| El toque fantasma al abrir una ventana con un botón (`press`) | `ui/press.js` (`press`, `{ swap }`, `ghost`, `GHOST_MS`) |
| Tu nombre y tu facción, y la pantalla de inicio de la primera partida | `game/state_merchant.js` (`setMerchant`, `merchantName`, `cleanName`), `game/save.js` (`merchantOf`), `ui/intro.js` (`Intro`), `ui/profile_panel.js` («Casa de …») |
| El tutorial de la primera partida y los consejos sueltos (pasos, textos, saltar, repetir) | `ui/tutorial.js` (`Tutorial`), `ui/tutorial_steps.js` (`STEPS`, `TIPS`), `game/state_missions.js` (`tutorialOffer`), `ui/profile_panel.js` (`onTutorial`) |
| Dónde van los avisos (debajo del minimapa) y las fichas de la flota en la pantalla del mar | `ui/notice_bar.js` (`place`), `ui/fleet_bar.js` (`place`) |
| Empuje de la vela según el viento (con el viento de proa, menos) | `ship/physics.js` (`Ship.sailFactor`; `SAIL_HEAD_K` en `balance.js`) |
| Buscar una ciudad por su id | `Land.city(id)` (`world/land/land.js`), `state.cityById(id)` (`game/state_voyage.js`) |
| Textos comunes (moneda, «13 min», hora, «parado: …») | `ui/format.js` |
| Iconos de mercancías / de la interfaz | `data/goods.js` (`DRAW`) / `ui/icons.js` |
| Estilos | `src/styles.css` |
| APK de Android | `.github/workflows/android.yml`, `mobile/MainActivity.java`, `capacitor.config.json` |

## 4. Normas del código

- **Un número del juego va en `game/balance.js`**, con un comentario que diga qué es. Los datos de
  las mercancías van en `data/goods.js`.
- **La partida solo se cambia con sus métodos** (`state.buy`, `state.build`…). Cada método
  comprueba lo que recibe y devuelve cuánto se hizo de verdad (0 si nada); nunca deja monedas,
  existencias ni carga en negativo (la única excepción son las monedas: una deuda por un
  transporte fallido las deja en negativo). Al final llama a `changed()`, que guarda y avisa.
- **El texto que va al HTML se escapa** (`escapeHTML` en `ui/format.js`) si viene de la partida
  guardada; la página lleva una CSP (Content Security Policy) que solo deja ejecutar su propio código, por su
  huella SHA-256 (la pone `build.mjs`): nada de `onclick="…"` en el HTML ni de otra etiqueta `<script>`, no funcionarían.
- **Funciones cortas**: como mucho 10 caminos (complejidad ciclomática; antes 12 y 15), 60 líneas (antes 80), 5 parámetros y 4 niveles de anidación. ESLint lo comprueba en `src/` (`npm run lint`). Si una función crece, se parte en pasos con nombre (como `Compass.draw` → `drawDial` / `drawWind` / `drawShip`, o `voyagePlan` → `voyageBlock` / `purchasePlan` / `voyageMinutes`); si recibe muchos datos, un objeto con nombre (`labelSide(c, L, view)`). Las acciones de una pestaña (`data-act`) van en una tabla `ACTIONS` con una función por acción (Mercado, Misiones) en lugar de una cadena de `if`. Las únicas excepciones, marcadas con su motivo, son el dibujo del barco (`model3d.js`) y los picos (`drawPeaks`), que se ejecutan cientos de veces por fotograma.
- **Ajustes que se recuerdan en el móvil** (sonido, panel de fps, sección del mapa, desplegable de
  avisos): siempre con `core/prefs.js` (`PREFS`, `readFlag` / `writeFlag`, `readJSON` / `writeJSON`),
  nunca con `localStorage` directamente: si el móvil no deja guardar, el juego sigue. La partida
  va aparte, en `game/save.js`.
- **Otro barco de la flota**: `state.withShipId(id, fn)` hace `fn` con ese barco seleccionado un
  momento; si el barco ya no está, no hace nada (devuelve `undefined`).
- **Formato automático**: Prettier (`.prettierrc.json`, ancho 140). `npm run format` lo aplica.
- **Lo que viene de fuera se comprueba**: la partida guardada (`save.js`) y los toques (pellizco
  con los dedos juntos, punteros que ya no existen).
- **Cada fotograma cuesta poco**: no se crean objetos ni se lee el DOM (la página HTML) en cada
  fotograma si se puede evitar; lo que cambia despacio se recalcula cada cierto tiempo (olas,
  color del mar, mapa de la región).
- **Cada fichero empieza con un comentario** que dice qué hace. Quién usa a quién está en la tabla
  del apartado 5.
- **Comprobaciones**:
  - `npm run lint`: ESLint (revisión automática del código).
  - `npm run format:check`: el formato de Prettier.
  - `npm run typecheck`: tipos de todo `src/` (lógica, mundo, barco, interfaz y `main.js`; globales en
    `src/globals.d.ts`) con TypeScript sobre el JavaScript (`jsconfig.json`), sin cambiar el
    código. Los campos de cada clase se declaran en su constructor uno a uno (no con
    `Object.assign(this, …)`, que TypeScript no ve); los métodos que se añaden con mixins se
    llaman a través de `self` (`any`), y la interfaz y `main.js` guardan la partida y la tierra como `any`.
  - `npm run test:unit`: lógica del juego, sin navegador, en segundos.
  - `npm run test:fuzz`: pruebas exploratorias de las misiones y de las batallas (miles de partidas y batallas al azar con invariantes); `npm run test:fuzz:quick`, la versión corta (~2 s), va en GitHub.
  - `python3 tests/run_all.py`: el juego entero en Chromium, en 5 tamaños de pantalla (sección
    `rendimiento`: presupuesto de cálculo por fotograma y resolución adaptable).
- **Botones y letra**: todo lo que se toca, al menos 44 px de alto; ningún texto por debajo de 11 px.
- **Prueba con jugadores**: guion en `docs/prueba_usabilidad.md`.
  - `npm run test:mutation`: pruebas de mutación (Stryker) de la lógica: cambia el código a
    propósito y mira si las pruebas unitarias lo detectan. Tarda unos minutos; no va en GitHub.
  - En GitHub se ejecutan todas menos la de mutación antes de compilar el APK.

## 5. Quién usa a quién

Esta tabla se genera con `npm run deps` a partir de los `import`.

<!-- deps -->
| Módulo | Usa | Lo usan |
|---|---|---|
| `app/notices.js` | `game/sayings.js`, `data/goods.js`, `ui/format.js` | `main.js` |
| `app/placement.js` | — | `main.js` |
| `app/sinking.js` | `game/balance.js` | `main.js` |
| `app/sound_director.js` | `core/math.js`, `ship/physics.js` | `main.js` |
| `audio/composer.js` | `core/noise.js` | `audio/music.js` |
| `audio/music.js` | `audio/composer.js`, `audio/sfx.js`, `audio/voice.js`, `core/prefs.js` | `main.js` |
| `audio/native_tts.js` | — | `main.js` |
| `audio/sfx.js` | — | `audio/music.js` |
| `audio/voice.js` | — | `audio/music.js` |
| `core/camera.js` | `core/math.js` | `main.js` |
| `core/clipboard.js` | — | `ui/profile_panel.js`, `ui/save_panel.js` |
| `core/icon_canvas.js` | — | `data/goods_icons.js`, `ui/icons.js` |
| `core/input.js` | `core/view.js` | `main.js` |
| `core/math.js` | — | `app/sound_director.js`, `core/camera.js`, `game/market.js`, `main.js`, `ship/hull.js`, `ship/physics.js`, `ui/profile_panel.js`, `ui/region_map.js`, `world/convoy.js`, `world/currents.js`, `world/hazards.js`, `world/land/cities.js`, `world/land/collision.js`, `world/land/land.js`, `world/land/routes.js`, `world/land/terrain.js`, `world/pirates.js`, `world/sea.js`, `world/storms.js`, `world/whirlpools.js`, `world/wind.js` |
| `core/mixin.js` | — | `game/state.js`, `world/pirates.js` |
| `core/noise.js` | — | `audio/composer.js`, `game/crew.js`, `game/market.js`, `game/missions.js`, `game/rumors.js`, `game/state_escort.js`, `game/state_underworld.js`, `world/hazards.js`, `world/land/cities.js`, `world/land/terrain.js`, `world/wind.js` |
| `core/prefs.js` | — | `audio/music.js`, `core/trace.js`, `ui/notice_bar.js`, `ui/perf_meter.js`, `ui/profile_panel.js`, `ui/save_panel.js`, `ui/tutorial.js` |
| `core/resolution.js` | — | `main.js` |
| `core/trace.js` | `core/prefs.js` | `game/state.js`, `main.js`, `ui/city_window/city_window.js`, `ui/hud.js`, `ui/press.js`, `ui/profile_panel.js`, `ui/tutorial.js` |
| `core/view.js` | — | `core/input.js`, `main.js`, `ship/model3d.js`, `world/escort.js`, `world/fleet_view.js`, `world/hazards.js`, `world/land/labels.js`, `world/land/land.js`, `world/land/terrain.js`, `world/pirates_draw.js`, `world/sea.js`, `world/storms.js` |
| `data/buildings.js` | `data/goods.js`, `game/balance.js` | `game/state_production.js`, `main.js`, `ui/city_card.js`, `ui/city_window/build_tab.js`, `ui/city_window/market_tab.js`, `ui/city_window/warehouse_tab.js`, `ui/profile_panel.js` |
| `data/goods.js` | `data/goods_icons.js` | `app/notices.js`, `data/buildings.js`, `game/city_level.js`, `game/market.js`, `game/missions.js`, `game/news.js`, `game/save.js`, `game/state_missions.js`, `game/state_production.js`, `game/state_route.js`, `game/state_trade.js`, `game/state_underworld.js`, `game/state_voyage.js`, `main.js`, `ui/city_card.js`, `ui/city_window/build_tab.js`, `ui/city_window/defense_tab.js`, `ui/city_window/dock_tab.js`, `ui/city_window/market_tab.js`, `ui/city_window/missions_tab.js`, `ui/city_window/port_tab.js`, `ui/city_window/underworld_tab.js`, `ui/city_window/warehouse_tab.js`, `ui/format.js`, `ui/hud.js`, `ui/notice_bar.js`, `ui/profile_panel.js`, `ui/region_map.js`, `ui/route_window.js`, `ui/ship_card.js`, `ui/tutorial.js` |
| `data/goods_icons.js` | `core/icon_canvas.js` | `data/goods.js` |
| `data/maps/fenicia.js` | — | `game/save.js`, `main.js` |
| `game/balance.js` | — | `app/sinking.js`, `data/buildings.js`, `game/city_level.js`, `game/crew.js`, `game/market.js`, `game/missions.js`, `game/news.js`, `game/rumors.js`, `game/save.js`, `game/state.js`, `game/state_city.js`, `game/state_combat.js`, `game/state_crew.js`, `game/state_defense.js`, `game/state_escort.js`, `game/state_fleet.js`, `game/state_hull.js`, `game/state_merchant.js`, `game/state_missions.js`, `game/state_news.js`, `game/state_port.js`, `game/state_production.js`, `game/state_route.js`, `game/state_royal.js`, `game/state_ship.js`, `game/state_siege.js`, `game/state_time.js`, `game/state_trade.js`, `game/state_underworld.js`, `game/state_voyage.js`, `main.js`, `ship/hull.js`, `ship/physics.js`, `ui/board_bar.js`, `ui/city_window/crew_tab.js`, `ui/city_window/defense_tab.js`, `ui/city_window/dock_tab.js`, `ui/city_window/missions_tab.js`, `ui/city_window/palace_tab.js`, `ui/city_window/port_tab.js`, `ui/city_window/underworld_tab.js`, `ui/format.js`, `ui/hud.js`, `ui/intro.js`, `ui/profile_panel.js`, `ui/route_window.js`, `ui/ship_card.js`, `ui/wreck_dialog.js`, `world/convoy.js`, `world/currents.js`, `world/escort.js`, `world/hazards.js`, `world/land/cities.js`, `world/land/routes.js`, `world/pirates.js`, `world/pirates_draw.js`, `world/pirates_spawn.js`, `world/storms.js`, `world/whirlpools.js` |
| `game/city_level.js` | `data/goods.js`, `game/balance.js` | `game/market.js`, `game/state.js`, `game/state_city.js`, `ui/city_window/build_tab.js`, `ui/city_window/market_tab.js`, `world/land/land.js` |
| `game/crew.js` | `core/noise.js`, `game/balance.js`, `game/sayings.js` | `game/save.js`, `game/state_crew.js`, `game/state_fleet.js`, `ui/city_window/crew_tab.js` |
| `game/market.js` | `data/goods.js`, `core/noise.js`, `core/math.js`, `game/balance.js`, `game/city_level.js` | `game/state.js` |
| `game/missions.js` | `data/goods.js`, `core/noise.js`, `game/balance.js` | `game/rumors.js`, `game/state.js`, `game/state_city.js`, `game/state_crew.js`, `game/state_escort.js`, `game/state_missions.js`, `game/state_news.js`, `game/state_royal.js`, `game/state_time.js`, `game/state_trade.js`, `game/state_underworld.js`, `game/state_voyage.js`, `ui/city_card.js`, `ui/city_window/missions_tab.js`, `ui/format.js`, `ui/profile_panel.js`, `ui/tutorial.js` |
| `game/news.js` | `data/goods.js`, `game/balance.js` | `game/save.js`, `game/state_news.js`, `ui/format.js` |
| `game/rumors.js` | `core/noise.js`, `game/balance.js`, `game/missions.js` | `game/state_news.js` |
| `game/save.js` | `data/goods.js`, `game/balance.js`, `game/crew.js`, `game/state_ship.js`, `game/state_merchant.js`, `game/news.js`, `game/state_fleet.js`, `game/state_route.js`, `data/maps/fenicia.js` | `game/save_code.js`, `game/state.js` |
| `game/save_code.js` | `game/save.js` | `ui/save_panel.js` |
| `game/sayings.js` | — | `app/notices.js`, `game/crew.js`, `main.js` |
| `game/state.js` | `core/mixin.js`, `game/balance.js`, `game/market.js`, `game/missions.js`, `game/save.js`, `game/state_time.js`, `game/state_trade.js`, `game/state_production.js`, `game/state_crew.js`, `game/state_missions.js`, `game/state_hull.js`, `game/state_voyage.js`, `game/state_underworld.js`, `game/state_ship.js`, `game/state_combat.js`, `game/state_merchant.js`, `game/state_news.js`, `game/state_fleet.js`, `core/trace.js`, `game/state_port.js`, `game/state_route.js`, `game/state_city.js`, `game/state_defense.js`, `game/state_royal.js`, `game/state_siege.js`, `game/state_escort.js`, `game/city_level.js` | `main.js`, `ui/city_window/dock_tab.js`, `ui/profile_panel.js` |
| `game/state_city.js` | `game/balance.js`, `game/city_level.js`, `game/missions.js` | `game/state.js` |
| `game/state_combat.js` | `game/balance.js` | `game/state.js`, `game/state_siege.js` |
| `game/state_crew.js` | `game/balance.js`, `game/crew.js`, `game/missions.js` | `game/state.js` |
| `game/state_defense.js` | `game/balance.js` | `game/state.js` |
| `game/state_escort.js` | `game/balance.js`, `game/missions.js`, `core/noise.js` | `game/state.js` |
| `game/state_fleet.js` | `game/balance.js`, `game/crew.js` | `game/save.js`, `game/state.js` |
| `game/state_hull.js` | `game/balance.js` | `game/state.js` |
| `game/state_merchant.js` | `game/balance.js` | `game/save.js`, `game/state.js`, `game/state_ship.js`, `ui/intro.js` |
| `game/state_missions.js` | `game/balance.js`, `game/missions.js`, `data/goods.js` | `game/state.js` |
| `game/state_news.js` | `game/balance.js`, `game/news.js`, `game/rumors.js`, `game/missions.js` | `game/state.js` |
| `game/state_port.js` | `game/balance.js` | `game/state.js` |
| `game/state_production.js` | `data/buildings.js`, `data/goods.js`, `game/balance.js` | `game/state.js` |
| `game/state_route.js` | `game/balance.js`, `data/goods.js` | `game/save.js`, `game/state.js` |
| `game/state_royal.js` | `game/balance.js`, `game/missions.js` | `game/state.js` |
| `game/state_ship.js` | `game/balance.js`, `game/state_merchant.js` | `game/save.js`, `game/state.js` |
| `game/state_siege.js` | `game/balance.js`, `game/state_combat.js` | `game/state.js` |
| `game/state_time.js` | `game/balance.js`, `game/missions.js` | `game/state.js` |
| `game/state_trade.js` | `game/balance.js`, `game/missions.js`, `data/goods.js` | `game/state.js` |
| `game/state_underworld.js` | `game/balance.js`, `data/goods.js`, `game/missions.js`, `core/noise.js` | `game/state.js` |
| `game/state_voyage.js` | `game/balance.js`, `game/missions.js`, `data/goods.js` | `game/state.js` |
| `main.js` | `core/trace.js`, `core/math.js`, `core/camera.js`, `core/input.js`, `data/goods.js`, `data/maps/fenicia.js`, `world/wind.js`, `world/sea.js`, `world/land/land.js`, `ship/physics.js`, `ship/model3d.js`, `ship/hull.js`, `ui/hud.js`, `ui/press.js`, `ui/combat_bar.js`, `ui/board_bar.js`, `ui/wreck_dialog.js`, `ui/fleet_bar.js`, `world/fleet_view.js`, `world/convoy.js`, `world/escort.js`, `ui/route_window.js`, `world/pirates.js`, `world/pirates_draw.js`, `world/storms.js`, `world/whirlpools.js`, `world/currents.js`, `game/state.js`, `game/balance.js`, `game/sayings.js`, `core/resolution.js`, `ui/perf_meter.js`, `ui/tutorial.js`, `ui/intro.js`, `audio/music.js`, `audio/native_tts.js`, `data/buildings.js`, `app/placement.js`, `app/sinking.js`, `app/notices.js`, `app/sound_director.js`, `core/view.js` | — |
| `ship/hull.js` | `game/balance.js`, `ship/physics.js`, `core/math.js` | `main.js`, `ui/city_window/dock_tab.js` |
| `ship/model3d.js` | `core/view.js` | `main.js`, `ui/city_window/port_tab.js`, `ui/minimap.js`, `ui/ship_card.js`, `world/escort.js`, `world/fleet_view.js`, `world/hazards.js`, `world/land/cities.js`, `world/land/labels.js`, `world/land/land.js`, `world/land/terrain.js`, `world/pirates_draw.js`, `world/sea.js`, `world/storms.js` |
| `ship/physics.js` | `game/balance.js`, `core/math.js` | `app/sound_director.js`, `main.js`, `ship/hull.js`, `ui/compass.js`, `ui/ship_card.js`, `world/convoy.js`, `world/escort.js`, `world/fleet_view.js`, `world/land/routes.js`, `world/pirates.js`, `world/sea.js` |
| `ui/board_bar.js` | `game/balance.js` | `main.js` |
| `ui/button_icons.js` | — | `ui/city_window/build_tab.js`, `ui/hud.js`, `world/land/labels.js` |
| `ui/city_card.js` | `data/goods.js`, `data/buildings.js`, `game/missions.js`, `ui/icons.js`, `ui/format.js` | `ui/hud.js` |
| `ui/city_window/build_tab.js` | `data/goods.js`, `data/buildings.js`, `ui/format.js`, `ui/button_icons.js`, `ui/city_window/dock_tab.js`, `game/city_level.js` | `ui/city_window/city_window.js` |
| `ui/city_window/city_window.js` | `ui/icons.js`, `ui/format.js`, `core/trace.js`, `ui/city_window/port_tab.js`, `ui/city_window/dock_tab.js`, `ui/city_window/market_tab.js`, `ui/city_window/build_tab.js`, `ui/city_window/crew_tab.js`, `ui/city_window/underworld_tab.js`, `ui/city_window/missions_tab.js`, `ui/city_window/defense_tab.js`, `ui/city_window/palace_tab.js` | `ui/hud.js` |
| `ui/city_window/crew_tab.js` | `game/balance.js`, `game/crew.js`, `ui/format.js`, `ui/faces.js` | `ui/city_window/city_window.js` |
| `ui/city_window/defense_tab.js` | `data/goods.js`, `game/balance.js`, `ui/format.js`, `ui/city_window/dock_tab.js` | `ui/city_window/city_window.js` |
| `ui/city_window/dock_tab.js` | `game/balance.js`, `data/goods.js`, `game/state.js`, `ui/format.js`, `ui/city_window/port_tab.js`, `ship/hull.js` | `ui/city_window/build_tab.js`, `ui/city_window/city_window.js`, `ui/city_window/defense_tab.js` |
| `ui/city_window/market_tab.js` | `data/goods.js`, `data/buildings.js`, `game/city_level.js`, `ui/format.js` | `ui/city_window/city_window.js` |
| `ui/city_window/missions_tab.js` | `game/balance.js`, `data/goods.js`, `game/missions.js`, `ui/format.js` | `ui/city_window/city_window.js` |
| `ui/city_window/palace_tab.js` | `game/balance.js`, `ui/format.js` | `ui/city_window/city_window.js` |
| `ui/city_window/port_tab.js` | `data/goods.js`, `ship/model3d.js`, `ui/format.js`, `game/balance.js`, `ui/city_window/warehouse_tab.js` | `ui/city_window/city_window.js`, `ui/city_window/dock_tab.js` |
| `ui/city_window/underworld_tab.js` | `game/balance.js`, `data/goods.js`, `ui/format.js` | `ui/city_window/city_window.js` |
| `ui/city_window/warehouse_tab.js` | `data/goods.js`, `data/buildings.js`, `ui/format.js` | `ui/city_window/port_tab.js` |
| `ui/combat_bar.js` | — | `main.js` |
| `ui/compass.js` | `ship/physics.js` | `ui/hud.js` |
| `ui/faces.js` | — | `ui/city_window/crew_tab.js` |
| `ui/fleet_bar.js` | `ui/format.js` | `main.js` |
| `ui/format.js` | `data/goods.js`, `ui/icons.js`, `game/news.js`, `game/missions.js`, `game/balance.js` | `app/notices.js`, `ui/city_card.js`, `ui/city_window/build_tab.js`, `ui/city_window/city_window.js`, `ui/city_window/crew_tab.js`, `ui/city_window/defense_tab.js`, `ui/city_window/dock_tab.js`, `ui/city_window/market_tab.js`, `ui/city_window/missions_tab.js`, `ui/city_window/palace_tab.js`, `ui/city_window/port_tab.js`, `ui/city_window/underworld_tab.js`, `ui/city_window/warehouse_tab.js`, `ui/fleet_bar.js`, `ui/hud.js`, `ui/intro.js`, `ui/notice_bar.js`, `ui/profile_panel.js`, `ui/route_window.js`, `ui/save_panel.js`, `ui/ship_card.js`, `ui/tutorial.js`, `ui/wreck_dialog.js` |
| `ui/hud.js` | `core/trace.js`, `ui/press.js`, `ui/compass.js`, `ui/city_card.js`, `ui/minimap.js`, `ui/notice_bar.js`, `ui/region_map.js`, `ui/city_window/city_window.js`, `data/goods.js`, `ui/ship_card.js`, `ui/profile_panel.js`, `ui/button_icons.js`, `ui/format.js`, `game/balance.js` | `main.js` |
| `ui/icons.js` | `core/icon_canvas.js` | `ui/city_card.js`, `ui/city_window/city_window.js`, `ui/format.js`, `ui/intro.js`, `ui/profile_panel.js`, `ui/region_map.js`, `world/land/labels.js` |
| `ui/intro.js` | `game/balance.js`, `game/state_merchant.js`, `ui/format.js`, `ui/icons.js` | `main.js` |
| `ui/minimap.js` | `ship/model3d.js` | `ui/hud.js` |
| `ui/notice_bar.js` | `data/goods.js`, `ui/format.js`, `ui/profile_panel.js`, `core/prefs.js` | `ui/hud.js` |
| `ui/perf_meter.js` | `core/prefs.js` | `main.js` |
| `ui/press.js` | `core/trace.js` | `main.js`, `ui/hud.js` |
| `ui/profile_panel.js` | `data/goods.js`, `data/buildings.js`, `game/missions.js`, `game/state.js`, `core/math.js`, `game/balance.js`, `ui/format.js`, `ui/ship_card.js`, `core/prefs.js`, `core/trace.js`, `core/clipboard.js`, `ui/save_panel.js`, `ui/icons.js` | `ui/hud.js`, `ui/notice_bar.js` |
| `ui/region_map.js` | `data/goods.js`, `core/math.js`, `ui/icons.js` | `ui/hud.js` |
| `ui/route_window.js` | `game/balance.js`, `data/goods.js`, `ui/format.js` | `main.js` |
| `ui/save_panel.js` | `core/prefs.js`, `core/clipboard.js`, `game/save_code.js`, `ui/format.js` | `ui/profile_panel.js` |
| `ui/ship_card.js` | `data/goods.js`, `game/balance.js`, `ship/model3d.js`, `ship/physics.js`, `ui/format.js` | `ui/hud.js`, `ui/profile_panel.js` |
| `ui/tutorial.js` | `core/prefs.js`, `core/trace.js`, `data/goods.js`, `game/missions.js`, `ui/format.js`, `ui/tutorial_steps.js` | `main.js` |
| `ui/tutorial_steps.js` | — | `ui/tutorial.js` |
| `ui/wreck_dialog.js` | `game/balance.js`, `ui/format.js` | `main.js` |
| `world/convoy.js` | `ship/physics.js`, `core/math.js`, `game/balance.js`, `world/whirlpools.js`, `world/currents.js` | `main.js` |
| `world/currents.js` | `game/balance.js`, `core/math.js` | `main.js`, `world/convoy.js`, `world/hazards.js`, `world/pirates.js` |
| `world/escort.js` | `game/balance.js`, `ship/physics.js`, `ship/model3d.js`, `core/view.js` | `main.js` |
| `world/fleet_view.js` | `ship/physics.js`, `ship/model3d.js`, `core/view.js` | `main.js` |
| `world/hazards.js` | `core/noise.js`, `core/math.js`, `game/balance.js`, `ship/model3d.js`, `world/whirlpools.js`, `world/currents.js`, `core/view.js` | `world/land/land.js` |
| `world/land/cities.js` | `game/balance.js`, `core/noise.js`, `core/math.js`, `ship/model3d.js` | `world/land/land.js` |
| `world/land/collision.js` | `core/math.js` | `world/land/land.js` |
| `world/land/labels.js` | `ship/model3d.js`, `ui/icons.js`, `ui/button_icons.js`, `core/view.js` | `world/land/land.js` |
| `world/land/land.js` | `core/math.js`, `ship/model3d.js`, `world/land/terrain.js`, `world/land/cities.js`, `game/city_level.js`, `world/land/labels.js`, `world/land/collision.js`, `world/land/routes.js`, `world/hazards.js`, `core/view.js` | `main.js` |
| `world/land/routes.js` | `core/math.js`, `game/balance.js`, `ship/physics.js` | `world/land/land.js` |
| `world/land/terrain.js` | `core/math.js`, `core/noise.js`, `ship/model3d.js`, `core/view.js` | `world/land/land.js` |
| `world/pirates.js` | `game/balance.js`, `core/math.js`, `core/mixin.js`, `world/whirlpools.js`, `world/currents.js`, `ship/physics.js`, `world/pirates_spawn.js` | `main.js` |
| `world/pirates_draw.js` | `ship/model3d.js`, `game/balance.js`, `core/view.js` | `main.js` |
| `world/pirates_spawn.js` | `game/balance.js` | `world/pirates.js` |
| `world/sea.js` | `core/math.js`, `ship/physics.js`, `ship/model3d.js`, `core/view.js` | `main.js` |
| `world/storms.js` | `game/balance.js`, `core/math.js`, `ship/model3d.js`, `core/view.js` | `main.js` |
| `world/whirlpools.js` | `game/balance.js`, `core/math.js` | `main.js`, `world/convoy.js`, `world/hazards.js`, `world/pirates.js` |
| `world/wind.js` | `core/noise.js`, `core/math.js` | `main.js` |
<!-- /deps -->
