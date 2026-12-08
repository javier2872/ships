# Bitácora del juego – Ships

Documento vivo con **todas las características del juego**: qué es, cómo se juega y cómo funciona cada sistema.
Se actualiza cada vez que se añade o cambia algo. Las decisiones técnicas detalladas están en [`CLAUDE.md`](../CLAUDE.md).

Leyenda: ✅ hecho · 🛠️ en desarrollo · 📋 planificado

---

## 1. Concepto

| | |
|---|---|
| **Género** | Navegación, comercio y combate naval en 2D |
| **Plataforma** | Móvil (Android / iOS), en horizontal y con controles táctiles |
| **Época** | Expansión y descubrimiento del Mediterráneo antiguo |
| **Escenario** | Por ahora, la costa de Fenicia alrededor de Tiro; más adelante, el Mediterráneo oriental con las ciudades de fenicios, griegos, egipcios y otras civilizaciones de la época |
| **Estilo visual** | Cámara alta e inclinada (tipo *Patrician*), no cenital. Barcos que giran en cualquier dirección y mar vivo |

## 2. Roles del jugador 📋

Al empezar se elige uno de tres caminos:

- **Mercante**: compra y vende los recursos de las distintas ciudades y aprovecha las diferencias de precio entre puertos.
- **Pirata**: asalta barcos mercantes y ataca ciudades.
- **Soldado**: protege mercantes y ciudades, y persigue y destruye piratas.

## 3. Facciones y barcos

| Facción | Barco | Estado |
|---|---|---|
| Fenicios | Barco mercante/de guerra con proa de cabeza de caballo (*hippos*), popa en voluta, vela cuadrada a rayas rojas y blancas, cofa, escudos en la borda, ojos pintados en la proa, 7 remos por banda y dos timones | ✅ |
| Griegos | Trirreme con espolón | 📋 |
| Egipcios | Barco egipcio | 📋 |
| Piratas | Barco pirata | 📋 |

## 4. El mapa ✅

![Mapa de la costa de Fenicia](mapa_fenicia.svg)

- **Costa de Fenicia hacia el 800-600 a.C.**, con la costa real, de Berito (la actual Beirut) a Aco. Unos 112 × 133 km, con mar abierto al oeste.
- **Tiro es una isla**, como en esa época (quedó unida a tierra después de que Alejandro Magno construyera un dique en el 332 a.C.), rodeada de murallas. Enfrente, en tierra firme, está **Ushu**.
- Las ciudades se ven **más grandes de lo real** (unas 4 veces) para que tengan buen tamaño junto al barco; la costa sí es real.
- **No se puede navegar por tierra**: el barco se detiene al tocar la costa.
- El interior tiene relieve: llanura costera con campos y olivos, colinas y, a unos pocos kilómetros de la costa, la **cordillera del Líbano** con montañas en perspectiva, bosques de cedros y **nieve en las cumbres** más altas. Al sur, junto a Aco, el **monte Carmelo**. El relieve es aproximado (generado siguiendo la geografía, sin datos de altura reales).
- **Profundidad del mar**: junto a la costa hay una franja de agua clara y poco profunda, y alrededor de cada puerto una **bahía** amplia de poco fondo, como en los puertos reales; el agua se va oscureciendo hasta el azul del mar abierto.

![Bahía de Aco y monte Carmelo](demo_bajios.png)
![Montañas detrás de Sidón](demo_montanas.png)

| Ciudad | Facción | Distancia a Tiro | Descripción |
|---|---|---|---|
| **Tiro** | Fenicios | – | Reina del mar. Ciudad-isla, capital de la púrpura y madre de Cartago. **Punto de salida** |
| Ushu | Fenicios | 3 km | Tiro de tierra firme: huertos, agua y talleres frente a la isla (sin puerto) |
| Sarepta | Fenicios | 23 km | Pequeño puerto de alfareros y tintoreros, dependiente de Sidón |
| Aczib | Fenicios | 26 km | Puerto fenicio al sur de Tiro, en la frontera con Israel |
| Sidón | Fenicios | 36 km | La gran rival de Tiro: vidrio, púrpura y astilleros |
| Aco | Fenicios | 40 km | Puerto en la bahía, puerta de las caravanas hacia Damasco |
| Berito | Fenicios | 75 km | Puerto del norte junto al cabo, entre Biblos y Sidón |

- Cada ciudad tiene casas, un templo con estandarte púrpura y un **muelle**, con su nombre en una etiqueta del color de la facción y un **ancla** en el puerto.
- Al acercarte a un puerto aparece el aviso **"⚓ Puerto de …"**.

### 4.1 Atracar y zarpar ✅

![Barco atracado en Sidón](demo_atracado.png)

- Junto a un puerto aparece el botón grande **"⚓ Atracar"** (abajo en el centro).
- Al pulsarlo, el barco **atraca solo**: arría la vela y los remeros lo llevan a remo hasta el costado del muelle, girando poco a poco hasta quedar paralelo y con la proa hacia tierra. Tarda unos 7-12 segundos según el puerto.
- Atracado: se tienden **dos amarras** al muelle, los remeros **recogen los remos** sobre la borda y la verga se gira a lo largo del barco. El aviso dice **"⚓ Atracado en …"**.
- El botón cambia a **"⛵ Zarpar"**: el barco suelta amarras y sale **ciando** (remando hacia atrás) hasta agua libre, en unos 7,5 segundos; después vuelves a tener el control, con la vela arriada para izarla cuando quieras.
- Durante las maniobras el joystick no mueve el barco y la cámara lo sigue.
- Cada puerto tiene dos amarraderos, uno a cada lado del muelle; se usa el más cercano.

### 4.2 Las ciudades y sus mercancías ✅

![Mercancías del juego](mercancias.png)

Hacia el 800-600 a.C. estas ciudades vivían del mar, pero cada una tenía su especialidad. Esto es lo que se sabe por las fuentes antiguas (la Biblia, Homero, textos asirios) y la arqueología; de las ciudades pequeñas hay menos datos.

- **Tiro**: la **púrpura**, el tinte del caracol múrex, carísimo (hacían falta miles de caracoles para teñir un poco de tela), con el que teñía **tejidos de lana** para reyes y sacerdotes. Sobre todo era el **gran mercado intermediario**: Ezequiel (cap. 27) describe su comercio de plata, hierro, estaño y plomo de Tarsis, caballos de Anatolia, marfil y ébano, lana de Damasco, vino y especias. También **joyería**, **marfiles tallados**, cuencos de metal y construcción de barcos. Fundó colonias por todo el Mediterráneo (Cartago, según la tradición hacia el 814 a.C.). Como era una isla, le faltaban **agua, cereales y madera**.
- **Ushu**: la despensa de Tiro en tierra firme: **agua dulce** de sus manantiales, **cereales, huertos** y leña.
- **Sidón**: **púrpura** (se ha encontrado un enorme montón de conchas de múrex junto a la ciudad) y **tejidos bordados** que ya alababa Homero; **objetos de plata labrada** (la *Ilíada* menciona una crátera de plata sidonia) y barcos y marineros. Su fama por el vidrio soplado es posterior (hacia el siglo I a.C.).
- **Sarepta**: las excavaciones hallaron un barrio industrial con **hornos de alfarero** (ánforas y vajilla), instalaciones de **púrpura** y **prensas de aceite**. Famosa por la historia bíblica de Elías y la viuda.
- **Aczib**: pequeño puerto agrícola; sus tumbas, muy ricas, tienen **cerámica fenicia**, figurillas y joyas. Daba salida al **aceite, el vino y el grano** de su comarca.
- **Aco**: puerto natural de Galilea y del valle de Jezreel, la zona más fértil: por allí salían **trigo, aceite y vino**. La **arena del río Belo** se usó para hacer vidrio (la leyenda de Plinio que sitúa allí su invención es muy posterior).
- **Berito**: la menos documentada en esta época (su fama llega con la escuela de derecho romana). Lo razonable para el juego es **madera** de las montañas cercanas y **vino**. El gran puerto del cedro era Biblos, un poco más al norte.

**Materias primas y productos elaborados.** Las mercancías están relacionadas: los productos elaborados se fabrican con materias primas (o con otros productos). Las materias primas salen de la tierra de la ciudad o le llegan por caravana o por mar.

- **Materias primas (8)**: trigo, verduras y fruta, lana, madera de cedro, hierro, plata, marfil y arena.
- **Productos elaborados (7)**:

| Producto | Se hace con | Por qué |
|---|---|---|
| Cerámica y ánforas | Madera | Leña para los hornos de alfarero |
| Aceite de oliva | Cerámica | Ánforas para guardarlo y transportarlo (las aceitunas son de la propia ciudad) |
| Vino | Cerámica | Igual, en ánforas (las uvas son de la propia ciudad) |
| Tejidos | Lana | Lana teñida con la púrpura del múrex local |
| Herramientas | Hierro + Madera | Cabeza de hierro y mango de madera |
| Joyas | Plata + Marfil | Los orfebres fenicios trabajaban plata y marfil |
| Vidrio | Arena + Madera | Cuentas y frasquitos de perfume; leña para los hornos (más adelante, también natrón de Egipto) |

**El vidrio en esta época**: la arena de sílice (como la del río Belo, junto a Aco) se fundía con natrón en hornos muy calientes. Se hacían **cuentas de colores** para collares y amuletos, **frasquitos de perfume** modelados sobre un núcleo de arcilla con franjas en zigzag e **incrustaciones** para muebles y marfiles: objetos pequeños, de lujo. El vidrio soplado llegaría mucho después (siglo I a.C.).

**Qué produce y qué necesita cada ciudad**. Lo que necesita son las materias primas que le faltan para sus productos, más la comida:

| Ciudad | ▲ Produce (se compra barato) | ▼ Necesita (se vende caro) |
|---|---|---|
| Tiro | Joyas, Tejidos | Plata, Marfil, Lana, Trigo |
| Ushu | Trigo, Verduras y fruta, Lana | Herramientas |
| Sarepta | Cerámica, Aceite de oliva, Tejidos | Madera, Lana, Trigo |
| Aczib | Cerámica, Aceite de oliva, Vino | Madera, Joyas |
| Sidón | Plata (llega de Tarsis por mar), Tejidos, Herramientas, Vidrio | Lana, Hierro, Madera, Trigo, Arena |
| Aco | Trigo, Aceite de oliva, Hierro y Marfil (llegan por caravana del interior), Arena | Cerámica, Tejidos |
| Berito | Madera (bosques del Líbano), Vino | Cerámica, Herramientas, Trigo |

**Rutas de comercio que salen de aquí**, por ejemplo: para que Tiro haga joyas hay que llevarle plata de Sidón y marfil de Aco; para que Sidón haga herramientas, hierro de Aco y madera de Berito; para el vidrio de Sidón, arena de Aco.

**En el juego**:
- Debajo del nombre de cada ciudad hay dos filas de **iconos**: **▲ verde** con lo que produce y **▼ ocre** con lo que necesita. Al alejar mucho el zoom solo se ve el nombre.
- **Tocando el nombre** de una ciudad se abre una **ficha** con los nombres de sus mercancías y **de qué se hace cada producto** (p. ej. «Herramientas ← Hierro + Madera»); se cierra tocando fuera.
- Las 15 mercancías tienen iconos dibujados en estilo antiguo (no emojis), para que se vean igual en todos los móviles.
- Más adelante, con el mercado: si a una ciudad le falta una materia prima, dejará de fabricar ese producto y lo que le falta subirá de precio.

![Ficha de Sidón con sus cadenas de producción](demo_ficha_ciudad.png)

![Tiro con sus mercancías](demo_mercancias.png)

## 5. Navegación ✅

### 5.1 Timón
- El jugador marca el **rumbo** con el joystick (o con las flechas o WASD). El barco gira poco a poco hacia ese rumbo y lo mantiene al soltar.
- El barco gira mejor cuanto más rápido va.
- **Sin nadie al timón**: si no se toca el control durante 3 segundos y la vela está izada, el barco se deja llevar por el viento. Va girando hasta tener el viento por la popa y la deriva aumenta. Al volver a usar el joystick, manda el jugador. Con la vela arriada no gira solo.

### 5.2 Velocidad según el viento
- La velocidad depende del ángulo entre el viento y la proa:
  - **Viento a favor (de popa)**: más rápido. Con el viento máximo, **el doble** de la velocidad normal.
  - **Viento de través (de lado)**: velocidad normal.
  - **Viento en contra (de proa)**: más lento. Con el viento máximo, **el barco se para**.
- El barco **nunca acelera ni frena de golpe**: tarda unos segundos en ganar o perder velocidad, como un barco real.
- Con viento de costado el barco **deriva** un poco de lado.

### 5.3 Vela
- **Izar o arriar** con el botón grande de abajo a la derecha (o con Espacio). La vela se recoge y se despliega poco a poco.
- **Con la vela izada**, la verga gira sobre el mástil para recibir el viento lo mejor posible (hasta ±60°, el límite de una vela cuadrada) y la vela:
  - se **hincha** hacia donde sopla el viento, más cuanto más fuerte sopla;
  - **cuelga** con calma;
  - **flamea** (ondea sin llenarse) con el viento en contra.
- **Con la vela arriada**, el barco **se queda quieto**. Solo con viento fuerte o temporal deriva muy despacio en la dirección del viento, hasta **0,1 nudos** como máximo.

### 5.4 Remos ✅
- Con la vela arriada el barco **vira a remo**, en el sitio y sin avanzar.
- Al girar, los remeros se ponen a remar: la banda exterior del giro **rema** hacia delante y la interior **cía** (rema hacia atrás), como se hacía para virar.
- Cada remo hace su palada completa: entra en el agua, empuja, sale y vuelve por el aire. Las palas **salpican** al entrar.
- Al terminar el giro, los remos vuelven a quedarse quietos.

### 5.5 Comportamiento del barco en el mar
- **Escora** (se inclina) con el viento de través.
- **Cabecea** con el viento de proa.
- **Sube y baja** con el oleaje, más cuanto más fuerte es el viento.
- **Ola de proa** y **estela** más largas cuanto más rápido va.
- El casco se ve **dentro del agua**: la parte sumergida se transparenta, hay espuma en la línea de flotación y los remos salpican.

## 6. Viento ✅

- **Al azar**: cada partida empieza con un viento distinto.
- **Distinto en cada zona del mar**: el mar está dividido de forma natural en grandes zonas de viento con fuerza y dirección propias. **Al alejarse de la posición inicial el viento cambia poco a poco**; si te quedas en la misma zona, apenas cambia.
- **Cambia muy despacio con el tiempo**: la dirección rola lentamente y la fuerza sube o baja en ciclos de varios minutos.
- **Rachas**: encima del viento de la zona hay rachas pequeñas y suaves que se desplazan con el viento.
- **Abrigo de la costa**: como en una costa real, la tierra frena el viento. Pegado a la costa sopla al **60 %** de su fuerza y la recupera poco a poco hasta unos **12 km** mar adentro. Por eso, con el viento máximo en contra, junto a la costa el barco **sigue avanzando despacio** (al 40 % de su velocidad) en lugar de pararse; cerca de la costa también hay olas más pequeñas.
- **Fuerzas**: de calma a temporal. Mar adentro, con temporal en contra el barco se para y con temporal a favor va al doble.

## 7. El mar ✅

- **Olas** cuyas crestas van perpendiculares al viento local y se mueven en la dirección del viento. Con más viento, más grandes, más rápidas y con **borreguitos** (espuma blanca).
- **Color del agua**: más oscura donde sopla fuerte y más clara en calma, así se ven las zonas de viento.
- **Líneas de viento** sobre el agua cuando sopla con fuerza.
- Junto a la costa, **bajíos** de agua turquesa (más amplios en los puertos), la **rompiente** y la **playa**.

## 8. Interfaz (móvil, horizontal) ✅

| Zona de la pantalla | Elemento |
|---|---|
| Arriba centro | **Aviso de puerto** («⚓ Puerto de …», «Atracando en …», «Atracado en …», «Zarpando de …») |
| Abajo centro | Botón grande **⚓ Atracar** (junto a un puerto) / **⛵ Zarpar** (atracado) |
| Arriba izquierda | **Brújula**: silueta de **tu barco** apuntando hacia su rumbo y **flecha del viento** que indica hacia dónde sopla donde está el barco (más grande y más roja cuanto más fuerte). Debajo, la **velocidad real en nudos** |
| Arriba derecha | **Minimapa** con la costa, las ciudades, el viento del mar, el barco y la zona que estás viendo. Al tocarlo, la cámara va allí |
| Derecha, bajo el minimapa | **Centrar** la cámara en el barco y **zoom** (− / +) |
| Abajo izquierda | **Joystick** para el rumbo |
| Abajo derecha | Botón grande **Arriar / Izar vela** |

## 9. Cámara ✅

- Sigue al barco mirando un poco por delante de la proa.
- **Arrastrar el mar** con el dedo mueve la vista para mirar alrededor. Vuelve sola al barco a los 4 segundos o al pulsar «Centrar».
- **Zoom** pellizcando con dos dedos, con la rueda del ratón o con los botones.

## 10. Controles

| Acción | Móvil | Ordenador |
|---|---|---|
| Rumbo | Joystick | Flechas / WASD |
| Arriar / izar vela | Botón abajo a la derecha | Espacio |
| Mirar alrededor | Arrastrar el mar | Arrastrar con el ratón |
| Zoom | Pellizcar o botones − / + | Rueda o botones |
| Centrar cámara | Botón «Centrar» | C |
| Atracar / zarpar | Botón abajo en el centro | Clic en el botón |
| Ver las mercancías de una ciudad | Tocar su nombre | Clic en su nombre |
| Ir a una zona | Tocar el minimapa | Clic en el minimapa |

## 11. Probar en el móvil ✅

- Cada versión subida a GitHub genera automáticamente un **APK de Android** en unos 5 minutos.
- Descarga: **https://github.com/javier2872/ships/releases/latest** → `ships.apk`. La primera vez hay que permitir instalar apps de orígenes desconocidos.
- Las nuevas versiones se instalan encima de la anterior.
- La app se abre en horizontal y a pantalla completa.

## 12. Planificado 📋

- Barcos de otras facciones (trirreme griega, barco egipcio, pirata).
- Ampliar el mapa: Biblos y Dor, después Chipre, Egipto y Grecia, con las ciudades de cada civilización.
- Comercio en los puertos: al atracar se abrirá el mercado, con precios según lo que cada ciudad produce y necesita y según tenga o no las materias primas de sus productos.
- Elección de rol (mercante, pirata o soldado) y su jugabilidad: comercio, abordajes, escoltas y combate.
- Elección del motor definitivo y publicación en Google Play y App Store (de momento hay APK de pruebas para Android).

## 13. Historial de versiones

| Fecha | Cambios |
|---|---|
| 2026-12-08 | Barco fenicio en 16 direcciones con cámara estilo Patrician y casco dentro del agua |
| 2026-12-08 | Viento por zonas, brújula, velocidad ×0..×2 con inercia, vela dinámica, olas y balanceo según el viento, mar con islas, cámara libre, zoom y minimapa |
| 2026-12-08 | Viento estable en el tiempo y ligado a zonas, barco a la deriva sin timón, brújula simplificada, nueva distribución de la interfaz |
| 2026-12-08 | Con la vela arriada el barco se queda quieto (solo deriva hasta 0,1 nudos con temporal); la brújula muestra la velocidad real |
| 2026-12-08 | Remos animados: con la vela arriada se vira a remo (una banda rema y la otra cía); la brújula muestra tu barco |
| 2026-12-08 | App Android: APK generado automáticamente en GitHub en cada versión |
| 2026-12-08 | Mapa real de la costa de Fenicia: Tiro como isla y las ciudades de Sarepta, Aczib, Sidón, Aco y Berito, con puertos, aviso de puerto y minimapa |
| 2026-12-08 | Aviso de puerto solo con el nombre; abrigo de la costa: junto a tierra el viento es más flojo y con viento en contra se avanza despacio |
| 2026-12-08 | Atracar y zarpar: botón en los puertos, maniobra automática a remo, amarras y remos recogidos |
| 2026-12-08 | Atraque y salida 1,5 s más rápidos; bajíos junto a la costa y bahías en los puertos; costa uniforme; montañas del Líbano con nieve y monte Carmelo |
| 2026-12-08 | Mercancías: lo que produce y necesita cada ciudad, con iconos bajo su nombre y ficha al tocarlo |
| 2026-12-08 | Cadenas de producción (materias primas y productos elaborados), vidrio, iconos nuevos; se quita el agua dulce |
