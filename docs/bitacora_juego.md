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
| **Época** | Mediterráneo antiguo, hacia el 350-333 a.C. (Fenicia bajo los persas, antes del asedio de Tiro por Alejandro). Se busca ser **lo más fiel posible a la historia** |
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
| Fenicios | Barco mercante/de guerra con proa de cabeza de caballo (*hippos*), popa en voluta, vela cuadrada a rayas rojas y blancas, cofa, escudos en la borda (si los compras), ojos pintados en la proa, un remo por marinero y dos timones. Cuatro tamaños, del gaulo pequeño al gran gaulo (ver «Tu barco») | ✅ |
| Griegos | Trirreme con espolón | 📋 |
| Egipcios | Barco egipcio | 📋 |
| Piratas | Lembos (barca ligera), hemiolia y gran hemiolia: casco y vela oscuros, roda sencilla y espolón de bronce (sin la cabeza de caballo fenicia) | ✅ |

## 4. El mapa ✅

![Mapa de la costa de Fenicia](mapa_fenicia.svg)

- **Costa de Fenicia hacia el 350-333 a.C.** (bajo el Imperio persa, poco antes de que Alejandro Magno asediara Tiro en el 332 a.C.; antes estaba en el 800-600 a.C., pero entonces no había monedas: Tiro acuñó las suyas desde mediados del siglo V a.C.), con la costa real, de Biblos (al norte de la actual Beirut) a Dor (al sur del monte Carmelo). Unos 112 × 200 km, con mar abierto al oeste. Hasta el 2026-12-20 iba de Berito a Aco (112 × 133 km).
- **Tiro es una isla**, como en esa época (quedó unida a tierra después de que Alejandro Magno construyera un dique en el 332 a.C.), rodeada de murallas. Enfrente queda la costa de tierra firme (la antigua Ushu, que no tenía puerto propio).
- Las ciudades se ven **más grandes de lo real** (unas 4 veces) para que tengan buen tamaño junto al barco; la costa sí es real.
- **No se puede navegar por tierra**: el barco se detiene al tocar la costa.
- El interior tiene relieve: llanura costera con campos y olivos, colinas y, a unos pocos kilómetros de la costa, la **cordillera del Líbano** con montañas en perspectiva, bosques de cedros y **nieve en las cumbres** más altas. Al sur, junto a Aco, el **monte Carmelo**. El relieve es aproximado (generado siguiendo la geografía, sin datos de altura reales).
- **Profundidad del mar**: junto a la costa hay una franja de agua clara y poco profunda, y alrededor de cada puerto una **bahía** amplia de poco fondo, como en los puertos reales; el agua se va oscureciendo hasta el azul del mar abierto.

![Bahía de Aco y monte Carmelo](img/demo_bajios.png)
![Montañas detrás de Sidón](img/demo_montanas.png)

| Ciudad | Facción | Distancia a Tiro | Descripción |
|---|---|---|---|
| **Tiro** | Fenicios | – | Reina del mar. Ciudad-isla, capital de la púrpura y madre de Cartago. **Punto de salida** |
| Sarepta | Fenicios | 23 km | Pequeño puerto de alfareros y tintoreros, dependiente de Sidón |
| Aczib | Fenicios | 26 km | Puerto fenicio al sur de Tiro, en la frontera con Israel |
| Sidón | Fenicios | 36 km | La gran rival de Tiro: púrpura, pesca y astilleros |
| Aco | Fenicios | 40 km | Puerto en la bahía, puerta de las caravanas hacia Damasco |
| Berito | Fenicios | 75 km | Puerto del norte junto al cabo, entre Biblos y Sidón |

- Cada ciudad tiene casas, un templo con estandarte púrpura y un **muelle**, con su nombre en una etiqueta del color de la facción y un **ancla clásica** en el puerto.
- En el mar, cada ciudad muestra **solo su nombre**, **fijo junto al muelle**: no se mueve con el barco ni con la cámara, y con el barco atracado se lee sin quedar debajo de ningún botón.
- Delante del nombre de cada ciudad va el **símbolo fenicio**, la letra **alef** (la primera del alfabeto fenicio): en el mar, en el mapa y en la ficha. Cada facción tendrá el suyo.
- **Ficha del barco** ✅: en el mapa de la región, en «Tus barcos» del perfil, el botón **«Ver barco»** abre encima del mapa una ficha con una **escena pequeña que se mueve**: si navega, el barco surcando el mar con su estela (con la vela, los escudos… que lleve de verdad); si está atracado, junto al muelle. Al lado, dónde está (y a cuántos nudos), el casco, la bodega, el armamento y las defensas. Atracado, **«Entrar en …»** cierra el mapa y abre esa ciudad en el Muelle.
- **Ficha de la ciudad** (tocando la ciudad en el mapa de la región o el panel de recursos bajo el aviso del puerto; el nombre de la ciudad en el mar es solo un nombre y no se toca): dos columnas. A la izquierda, **▲ Produce** y debajo cada mercancía en su línea (con su receta), y **▼ Necesita** con las suyas. A la derecha, **la ciudad**: su **tamaño** (Metrópoli: Tiro y Sidón; Ciudad: Aco y Berito; Puerto menor: Sarepta y Aczib), **tu influencia** (número, nivel y barra), **tus edificios** allí y, si tienes almacén, **«Ver almacén»**, que abre una ventana con lo que guardas.
- **Recursos del puerto**: al acercarte sale arriba el aviso «Puerto de Sarepta» con un ancla clásica dibujada, un **rótulo de pergamino con un marco de trenza dorada sobre púrpura de Tiro** (motivo típico fenicio; es solo texto, no un botón), y, justo debajo, lo que la ciudad **▲ produce** y **▼ necesita**. Se mantiene mientras atracas, mientras estás atracado y al zarpar; al alejarte desaparece. Tocarlo abre la ficha de la ciudad (o la ventana de la ciudad si estás atracado).
- El **muelle es sólido**: el barco choca con él igual que con la costa y no lo puede atravesar.
- Al acercarte a un puerto aparece el aviso **"Puerto de …"** con el ancla clásica (con cepo).
- **El juego es de ciudades con puerto**: todas las ciudades del mapa tienen puerto y muelle.

### 4.1 Atracar y zarpar ✅

![Barco atracado en Sidón](img/demo_atracado.png)

- Junto a un puerto (a menos de **~3 km**) aparece el aviso del puerto y el botón grande **"Atracar"** (abajo en el centro), con el icono de un **noray con el cabo enrollado** (el poste del muelle donde se amarra). «Zarpar» lleva el mismo noray con el cabo **desenrollándose** hacia fuera.
- Al pulsarlo, el barco **atraca solo**: arría la vela y los remeros lo llevan a remo hasta el costado del muelle, girando poco a poco hasta quedar paralelo y con la proa hacia tierra. Si el camino directo pasa por tierra o por otro muelle, **bordea la costa** (va por mar abierto y entra alineado con el muelle). Tarda unos 7-12 segundos según el puerto.
- Atracado: se tienden **dos amarras** al muelle, los remeros **recogen los remos** sobre la borda y la verga se gira a lo largo del barco. El aviso dice **"Atracado en …"** con el noray; al salir, **"Zarpando de …"** con el cabo suelto.
- El botón cambia a **"Zarpar"** (icono del casco con una flecha): el barco suelta amarras y sale **ciando** (remando hacia atrás) hasta agua libre, en unos 7,5 segundos; después vuelves a tener el control, con la vela arriada para izarla cuando quieras.
- Durante las maniobras el joystick no mueve el barco y la cámara lo sigue.
- Cada puerto tiene dos amarraderos, uno a cada lado del muelle; se usa el más cercano.

### 4.2 Las ciudades y sus mercancías ✅

![Mercancías del juego](img/mercancias.png)

Estas ciudades vivían del mar desde hacía siglos (y así seguían hacia el 350-333 a.C.), pero cada una tenía su especialidad. Esto es lo que se sabe por las fuentes antiguas (la Biblia, Homero, textos asirios) y la arqueología; de las ciudades pequeñas hay menos datos.

- **Tiro**: la **púrpura**, el tinte del caracol múrex, carísimo, con el que teñía **telas de lana** para reyes y sacerdotes; y la **pesca**: la Biblia (Nehemías 13) cuenta que los de Tiro vendían pescado en Jerusalén. Era además el **gran mercado intermediario** del Mediterráneo (Ezequiel 27) y fundó colonias por todo el Mediterráneo (Cartago, según la tradición hacia el 814 a.C.). Pagaba tributo en **plata** a Asiria. Como era una isla, le faltaban **cereales, frutas** y tierra para pastos.
- **Sidón**: su nombre viene de «pesca». **Púrpura** (se ha encontrado un enorme montón de conchas de múrex junto a la ciudad) y **telas bordadas** que ya alababa Homero; trabajo de los metales (plata de Tarsis y **bronce**: sus cuencos de bronce grabados se han encontrado por todo el Mediterráneo); herreros, astilleros y marineros. En el juego hace **bronce** con el **cobre** que venden Tiro y Berito.
- **Sarepta**: las excavaciones hallaron un barrio industrial con **hornos de alfarero** (ánforas y vajilla), instalaciones de **púrpura** y **prensas de aceite**; huertos al pie de las montañas. Famosa por la historia bíblica de Elías y la viuda.
- **Aczib**: puerto agrícola y ganadero junto a las colinas de Galilea: **cerámica** fenicia de calidad (aparece en sus tumbas), **aceite, vino**, y rebaños de cabras y ovejas (**lana, carne y cuero**).
- **Aco**: puerto natural de Galilea y del valle de Jezreel, la zona más fértil: **trigo, aceite**, ganado (**carne y cuero**), **sal** de las salinas de la bahía, y **hierro** que llegaba por las caravanas del interior.
- **Berito**: la menos documentada en esta época. En el juego vende el **cobre** (casi todo el de la época llegaba de Chipre, que todavía no está en el mapa), **trigo**, **sal**, **cerámica**, **aceite** y **herramientas** (reparto del 2027-01-01).
- **Biblos** (desde el 2026-12-20): la más antigua de las ciudades fenicias, al norte de Berito. Exportaba la **madera de cedro** del Líbano (y la resina) a Egipto desde hacía siglos, y **vino**; le faltaban **trigo**, **cobre** para sus bronces y **telas** de lujo. Su diosa era la Señora de Biblos (Baalat Gebal); su rey cuando llegó Alejandro, Aynel.
- **Dor** (desde el 2026-12-20): puerto del sur, al otro lado del monte Carmelo, que el Gran Rey persa dio a Sidón. Excavaciones con talleres de **púrpura** y **salinas** en la costa; necesitaba **madera**, **aceite** y **herramientas**.

**Materias primas y productos elaborados.** Las mercancías están relacionadas: los productos elaborados se fabrican con materias primas. Las materias primas salen de la tierra de la ciudad o le llegan por caravana o por mar.

- **Materias primas (11)**: trigo, lana, madera, hierro, cobre, carne, cuero, sal, frutas, púrpura y cerámica (hecha con la arcilla de la propia ciudad).
- **Productos elaborados (6)**:

| Producto | Se hace con | Por qué |
|---|---|---|
| Aceite de oliva | Cerámica | Ánforas para guardarlo y transportarlo (las aceitunas son de la propia ciudad) |
| Vino | Cerámica | Igual, en ánforas (las uvas son de la propia ciudad) |
| Telas | Lana | Lana teñida con la púrpura del múrex local |
| Herramientas | Hierro + Madera | Cabeza de hierro y mango de madera |
| Pescado salado | Sal | El pescado se conservaba con la sal de las salinas |
| Bronce | Cobre | Cobre fundido con un poco de estaño, que llegaba de muy lejos (en el juego no se cuenta). Sustituye a la plata (2026-12-20) |

- Las ciudades que tienen ganado producen a la vez **carne y cuero**.

**Qué produce y qué necesita cada ciudad** cuando es una **metrópolis** (antes es más pequeña y solo tiene una parte: ver «Las ciudades crecen» más abajo). Lo que necesita son las materias primas que le faltan para sus productos, más la comida:

| Ciudad | ▲ Produce (se compra barato) | ▼ Necesita (se vende caro) |
|---|---|---|
| Biblos | Madera, Frutas, Carne, Cuero, Vino | Trigo, Sal, Aceite de oliva, Herramientas |
| Berito | Trigo, Sal, Cobre, Cerámica, Aceite de oliva, Herramientas | Madera, Frutas, Vino, Bronce, Telas |
| Sidón | Pescado salado, Bronce, Telas, Púrpura | Sal, Cobre, Lana, Madera, Trigo, Vino, Aceite de oliva |
| Sarepta | Lana, Madera, Cerámica, Vino | Frutas, Sal, Pescado salado, Herramientas, Bronce |
| Tiro | Cobre, Aceite de oliva, Vino, Herramientas, Púrpura | Madera, Hierro, Trigo, Lana, Frutas, Bronce, Telas, Carne, Cuero |
| Aczib | Frutas, Madera, Carne, Cuero, Vino | Trigo, Sal, Pescado salado, Cerámica, Herramientas, Púrpura |
| Aco | Trigo, Hierro, Carne, Cuero, Herramientas | Madera, Frutas, Lana, Sal, Aceite de oliva, Púrpura |
| Dor | Sal, Lana, Pescado salado, Púrpura | Trigo, Madera, Hierro, Herramientas, Vino |

**Todo cerca** (2026-12-26, pedido por Javier: había que cruzar todo el mapa, por ejemplo de Dor a Berito o Biblos para conseguir madera): todo lo que necesita cada ciudad lo produce otra a **55 km o menos** (antes, 13 cosas pasaban de 60 km: la madera de Dor estaba a 154 y el trigo de Biblos a 144), y todas necesitan algo básico, así que pueden crecer aunque sean pueblos. Cambios: **Dor** produce madera (los robledales del monte Carmelo) y necesita trigo; **Aco** fabrica herramientas con su hierro; **Sidón** (su llanura costera) y **Biblos** producen trigo; **Berito** produce lana y hierro de los montes del Líbano; **Biblos** necesita frutas; **Aco** ya no compra bronce ni **Biblos** telas (estaban a 77 y 67 km). Desde el 2026-12-27, para que crezcan con **dos cosas básicas** desde el principio, **Biblos** y **Aczib** necesitan sal y **Aco** y **Dor** lana; **Berito** sigue creciendo solo con trigo (lo venden tres ciudades), porque ya produce todo lo demás básico.

**Reparto nuevo** (2027-01-01, pedido por Javier: «parece que Sidón produce todo»): cada ciudad empieza vendiendo **de 2 a 4 cosas** (con su tamaño de partida) y como metrópolis **de 4 a 6**. **Sidón**, la metrópolis, vive del mar y de sus talleres (pescado salado, bronce, telas y púrpura) y compra todo lo demás; **Tiro** vende cobre, aceite, vino, herramientas y púrpura, y compra casi toda su comida, como la isla que era; **Berito** pasa a ser la del trigo, la sal, el cobre, la cerámica, el aceite y las herramientas; **Sarepta** y **Aczib** venden madera, y **Biblos**, **Aczib** y **Aco** carne y cuero. Siguen las reglas de antes: lo que necesita cada ciudad lo vende otra a **55 km o menos** (también al empezar) y todas pueden crecer desde el principio con **dos cosas básicas** (ahora también Berito, con madera y frutas). Los edificios que ya tenías de algo que la ciudad deja de producir siguen produciendo. En el tutorial, el primer encargo pasa a ser llevar **5 de madera de Sarepta a Tiro** (antes frutas, que Sarepta ya no vende).

**Las ciudades crecen** ✅ (2026-12-20): empiezan con tamaños distintos (desde el 2026-12-26: **Sidón metrópolis, Tiro ciudad, Biblos y Aco villas** y las demás pueblos; en las partidas de antes, todas pueblos) y crecen con lo que les llevas. Cada mercancía tiene un nivel y una ciudad solo la produce o la necesita desde ese tamaño:

| Tamaño | Puntos | Mercancías de su nivel |
|---|---|---|
| Pueblo | 0 | Básicas: madera, trigo, frutas, lana, sal |
| Villa | 60 | Medias: hierro, cobre, cerámica, carne, cuero, pescado salado |
| Ciudad | 210 (150 más) | Altas: aceite, vino, herramientas, bronce |
| Metrópolis | 510 (300 más) | De lujo: telas, púrpura |

- Cada unidad que le vendes de lo que necesita (también tus capitanes en sus rutas), que le entregas en un encargo de llevar o que le llevas en un **transporte** suma **un punto** (desde el 2026-12-26 hace falta un 40 % menos para crecer). Nunca baja de tamaño.
- Aco necesita madera y Aczib trigo para que, siendo pueblos, puedan crecer.
- Al crecer produce y necesita más cosas, su mercado mueve más mercancía (necesita ×0,6 de pueblo, ×0,8 de villa, ×1,1 de ciudad y ×1,5 de metrópolis), pide encargos mayores y se dibuja más grande (9, 20, 38 y 60 casas; el templo, desde villa). Sale el aviso «Tiro ya es una villa» con lo nuevo.
- Se ve en la **ficha** de la ciudad (tamaño, puntos y lo que tendrá al crecer, en gris), en la pestaña **Ciudad** (casitas, barra y cuánto le falta) y en el **Mercado**.
- Solo se construyen edificios de lo que la ciudad produce ahora; los de lo que producirá al crecer salen **desactivados**, con un candado y el tamaño que le falta. Los que ya tenías siguen produciendo. En las partidas de antes, las ciudades pasan a ser pueblos y la plata pasa a ser bronce.
- Como Sidón ya empieza siendo metrópolis, sus **herramientas** y **telas** (ampliar puertos, forro de plomo, barcos nuevos) se pueden comprar desde el principio; el **aceite** (flechas de fuego) llega cuando Sarepta, Aczib o Aco sean ciudades.

**Todo lo que se produce lo compra alguna otra ciudad, y todo lo que se necesita se produce en otra** ✅ (el generador del mapa no deja crear un mapa que no lo cumpla y una prueba lo vigila). El **vino** y el **aceite** no tenían comprador; ahora los compran las grandes ciudades (Tiro y Sidón) y Berito el aceite, como en Ezequiel 27, donde Tiro recibía aceite de Judá e Israel y vino de Helbón por Damasco.

**Rutas de comercio que salen de aquí**, por ejemplo: para que Tiro haga telas hay que llevarle lana de Aczib; para que Sidón haga herramientas, hierro de Aco y madera de Berito; para el pescado salado de Tiro y Sidón, sal de Aco o de Berito.

**En el juego**:
- Debajo del nombre de cada ciudad hay dos filas de **iconos**: **▲ verde** con lo que produce y **▼ ocre** con lo que necesita. Al alejar mucho el zoom solo se ve el nombre.
- En la **ficha** de cada ciudad se ven los nombres de sus mercancías y **de qué se hace cada producto**.
- Las 17 mercancías tienen iconos dibujados en estilo antiguo (no emojis), para que se vean igual en todos los móviles.
- Más adelante, con el mercado: si a una ciudad le falta una materia prima, dejará de fabricar ese producto y lo que le falta subirá de precio.

![Ficha de Sidón con sus cadenas de producción](img/demo_ficha_ciudad.png)

### 4.3 Mapa de la región ✅

- **Columna de iconos** a la izquierda (pensada para cuando haya varios barcos y ciudades): **Casa** (con tus monedas a la vista), **Barcos**, **Ciudades**, **Misiones** (con cuántas llevas), **Noticias** y **Ajustes**. Tocar un icono abre su panel al lado; tocar otra vez el mismo lo **pliega** y el mapa se agranda. Se recuerda la última sección.
  - Arriba del panel, siempre: **monedas** y lo que **ganas** (producción) y **gastas** (mantenimiento y sueldos) **por hora**.
  - **Casa**: el resumen de tu casa comercial. **Barcos**: dónde está cada uno, bodega, marineros, armas y «Ver barco». **Ciudades**: almacenes y edificios de cada ciudad (y si alguno está parado); tocar una abre su ficha. **Misiones**: con el tiempo que queda y el premio. **Noticias**: las que mueven los precios y el rumor de piratas que hayas oído.
  - **Ajustes**: encender y apagar el sonido, **repetir el tutorial** e idioma (por ahora español; más idiomas, más adelante).
- **Tocar tu barco en el mapa** (lleva un halo amarillo): si está atracado, **entras en esa ciudad** (en el Muelle); si navega o va de viaje con el capitán, se abre su ficha. La **etiqueta** de una ciudad siempre abre su ficha, aunque tu barco esté atracado allí.
  - Si tienes un **préstamo**, arriba del panel se ve cuánto debes, en qué ciudad se devuelve y cuánto tiempo te queda (en rojo si ha vencido).
- Las ciudades siguen con su etiqueta: nombre y lo que **▲ producen** y **▼ necesitan**.
- Las ciudades donde tienes **almacén** llevan una pequeña **ánfora** en la esquina de su etiqueta.

![Mapa de la región](img/mapa_region.png)

- Se abre **tocando el minimapa** (ya no hay botón «Mapa»).
- El mapa está **limpio**: sin título ni leyenda. Empieza arriba del todo.
- El mapa ocupa **toda la pantalla**, sin leyenda: todo lo de cada ciudad está en su ficha.
- **Se arrastra con el dedo** (desde el 2026-12-21; en cualquier dirección desde el 2026-12-23): se ven unos 85 km de costa de norte a sur y, arrastrando el dedo, el resto. Al abrirlo sale centrado en tu barco; unas barritas a la derecha y abajo indican qué parte estás viendo.
- En **Ajustes** se ve la **versión** (fecha y hora en que se hizo), para saber si tienes el APK más nuevo.
- En **Ajustes** está también el **registro**: lo último que ha pasado en la partida (lo que tocas, lo que compras, aceptas o entregas, cuándo atracas o zarpas y los avisos). Si algo falla, «Copiar registro» y pegárselo a Claude.
- En **Ajustes**, **«Tu partida»** (2026-12-26): **«Exportar partida»** la copia como un texto para guardarlo en una nota o mandártelo, y **«Importar partida»** la recupera en otro móvil o tras reinstalar el juego. Antes de cargarla dice qué trae (fecha, monedas y barcos) y qué partida sustituye; si está copiada a medias, avisa y no la carga.
- En pantallas anchas muestra algo más de tierra adentro y de mar; en las estrechas, más costa al sur. En una tableta u ordenador las etiquetas de las ciudades se ven más grandes.
- Bajo el mapa, en una franja de pergamino dentro de su marco y en negrita: «Toca una ciudad para ver su ficha» (no tapa ninguna ciudad). Ninguna etiqueta tapa el punto de otra ciudad.
- Muestra toda la costa con las ciudades **dibujadas encima**: cada una con su punto y, al lado, su nombre y los iconos de ▲ produce y ▼ necesita. Las etiquetas se alternan a izquierda (mar) y derecha (tierra) para que no se pisen, unidas con una línea a su ciudad. La flecha amarilla es tu barco.
- **Tocando una ciudad** (o su etiqueta) se abre su ficha; la ficha se cierra con su ✕ o tocando el mapa de fondo, y vuelves al mapa.
- Es una pantalla **bloqueada**: tocar fuera no la cierra; solo se sale con la **✕**.

### 4.4 La ciudad: muelle, astillero, tripulación, mercado, edificios y misiones ✅

![Pestaña Muelle de Tiro: bodega y almacén](img/ciudad_muelle.png)
![Pestaña Astillero: casco, armamento y reparación](img/ciudad_astillero.png)
![Pestaña Tripulación](img/ciudad_tripulacion.png)
![Pestaña Mercado de Tiro](img/ciudad_mercado.png)

- Con el barco **atracado** aparece, junto a «Zarpar», el botón **«Entrar en …»**. Es la única forma de entrar (el nombre de la ciudad no se toca). Se abre la **ventana de la ciudad**, con pestañas y una ✕ para volver al mar.
- **Cada pestaña responde a una pregunta** y lo dice en su primera línea (p. ej. «Muelle: carga y descarga tu barco»), como en un puerto de verdad:
  - **Muelle** («¿qué llevo y qué subo o bajo?»): el barco con su bodega y, si tienes almacén en la ciudad, **cargar y descargar** ahí mismo. Sin almacén, solo un aviso de que no tienes almacén en esa ciudad (se compra en Ciudad).
  - **Astillero** («¿cómo está mi barco?»): tu barco (nombre y ampliarlo), el casco y su reparación, las **defensas**, el **armamento** y las flechas de fuego. (En la Antigüedad los barcos se reparaban en el astillero; «dársena» es una palabra árabe medieval.)
  - **Tripulación** («¿cómo está mi gente?»): marineros, capitán, contratar y despedir, y la paga.
  - **Mercado** («¿qué compro y qué vendo?»), **Ciudad** (tu almacén y tus edificios), **Misiones** y **Bajos fondos**.
- Pestaña **Astillero**: el barco, el **estado del casco** (barra y una frase con los daños) y su **reparación**: cada **madera** repara 10 puntos y la mano de obra cuesta 15 monedas por cada 10. Botones «Reparar 10 puntos» y «Reparar todo», con el coste a la vista. La madera sale primero de **tu bodega**, después de **tu almacén** en esa ciudad y, si falta, se **compra en el mercado**, solo donde la ciudad produce madera (ahora, **Berito**). Sin madera no se puede reparar, y la pestaña lo explica. La **barra del casco** está dentro de la sección «Casco y reparación», junto a los botones, para ver cómo sube mientras reparas.
- Pestaña **Tripulación** ✅: la **cara de cada marinero** con su nombre (cada uno con su piel, pelo y barba) y su **ánimo**: contento (aro oliva), tranquilo, triste (con una lágrima) o furioso (aro rojizo). Debajo, cuántos hay de cada ánimo y la moral media; al tocar a un marinero sale su ficha con su moral (0-100), **lo que dice** (una frase con gracia según lo que más le pesa y su ánimo: «Si Baal hubiera querido que remáramos tanto, nos habría dado cuatro brazos», «Ya hablo con los peces. Y me contestan», «¿Paga? ¿Qué paga? Ah, esa leyenda que contaban los viejos», «Con Elissa al timón, hasta las tormentas piden permiso»…), los datos en corto («42 min en el mar · remando sin parar · paga baja · sin capitán») y, en rojo, si se va a ir o puede desertar.
  - **La moral depende de tres cosas**, y a cada marinero le afecta cada una de forma distinta (unos lo llevan peor que otros, entre la mitad y el doble):
    - **Tiempo seguido en el mar**: los primeros 15 min no afectan; después baja 1 punto cada 2 min. **Atracado** se recupera 2 puntos por minuto.
    - **Remar**: el primer minuto y 40 segundos seguidos remando no cuenta; después baja 1 punto por minuto a ritmo normal (unos 2 remando rápido, 0,4 a ritmo lento) y quedarse agotados quita 3 de golpe. Al dejar de remar, el margen se recupera al mismo ritmo. Con 12 marineros, de Tiro a Sarepta, Aczib o Sidón no cuesta nada; a Berito, unos −2,5.
    - **La paga**: **baja** (×0,6 del sueldo, la moral baja 3 puntos por hora), **normal** (×1) o **generosa** (×1,5, sube 3 por hora). Una **paga sin cobrar** (monedas a 0 o en negativo) quita 10 puntos de golpe.
    - **El capitán**: frena las bajadas y marca el tope de moral. Sin capitán la moral puede llegar a 100; **aprendiz** ★ (90 monedas, sueldo 2 cada 5 min) un 20 % menos y tope 85; **veterano** ★★ (220, sueldo 4) un 40 % menos y tope 95; **maestro** ★★★ (480, sueldo 7) un 60 % menos, tope 100 y **nadie deserta**. Si contratas un capitán con un tope más bajo que la moral de la tripulación, la moral baja poco a poco (medio punto por minuto) hasta su tope. Además, con capitán **el casco se daña menos** (choques, roces, arrecifes y bajos): aprendiz −15 %, veterano −30 %, maestro −50 %.
  - **Consecuencias**: con la moral media por debajo de 50 reman al 90 %; al **atracar**, cada marinero con menos de 25 puede **desertar** (uno de cada dos; con capitán maestro, no); con la **moral a 0 el marinero se va** de la tripulación (en puerto en ese momento, en el mar al llegar), aunque haya maestro. Se llevan sus armas. Con 8 marineros (el mínimo) no se va nadie, aunque la moral esté baja.
  - **Sin 8 marineros no se zarpa** ✅: si te quedan menos de 8 (por los piratas), el botón **«Zarpar» sale apagado** y al tocarlo avisa: «Necesitas 8 marineros para zarpar y tienes 6. Contrata más en la pestaña Tripulación». La pestaña Tripulación lo dice también en rojo.
  - **Entusiasmados: moral por encima de 100** ✅: lo máximo de lo máximo. El tope de la moral (100, o el del capitán) sube hasta **120** con: una **victoria reciente** contra los piratas (+10, que se va perdiendo en una hora), **todos con espada y escudo** (+5) y **al menos 2 defensas** en el barco (+5). La moral no llega sola: hay que ganársela (puerto, ronda, dados, victorias; ganar una batalla sube la moral +10). Con la moral media por encima de 100 los marineros salen con un **aro dorado**, reman un **5 % más rápido** y luchan un **10 % mejor** en un abordaje. La pestaña Tripulación dice la moral máxima y qué la sube (✓ lo que ya tienes).
  - **Motín** ✅: con **8 marineros** (el mínimo) y la **moral media por debajo de 10**, al **llegar a puerto** se amotinan: se llevan **toda la carga del barco, todo lo de tus almacenes y todos tus edificios** (los almacenes y las monedas se quedan; los transportes que llevabas fallan con su deuda) y su moral sube a 50. **Si no tienes nada que darles, pierdes**: la partida empieza de cero en Tiro. Aviso en rojo en la pestaña Tripulación con la moral media por debajo de 20, y los marineros lo dicen («Como esto siga, el barco y lo que lleva será nuestro»).
  - **Elegir capitán**: ventana con **3 candidatos** de la ciudad (uno de cada nivel, con su cara con gorro púrpura, sus años de mar, lo que hace y su sueldo); cambian cada 15 min. Se puede despedir.
  - **Misiones con el capitán** ✅: en la pestaña Misiones, debajo de cada misión aceptada, el botón **«Pedírselo al capitán»** con lo que tardará y la probabilidad de cumplirla (o por qué no puede). El capitán **se lleva tu barco** y tú esperas en el puerto: un panel muestra lo que lleva, adónde y cuánto le queda; puedes entrar en la ciudad, pero no comprar, vender, cargar ni zarpar, y la carga del barco no aparece (la cabecera, el Puerto, el Mercado y el Almacén avisan de que el barco está de viaje). Según su experiencia: el **aprendiz** solo hace transportes; el **veterano** y el **maestro**, también encargos de llevar. **La carga tiene que estar toda en el barco o en tu almacén de esa ciudad** (si está en el almacén, el capitán la sube al barco al salir); si falta, no acepta la misión. Mientras viaja, en el minimapa y en el mapa de la región se ve tu barco **por su ruta**, para saber dónde está. Tarda unos 3 min más 1 min por cada 6 km (aprendiz ×1,3, maestro ×0,8) y no acepta si no llega a tiempo. Sale bien el 80 % (aprendiz), 92 % (veterano) o 99 % (maestro) de las veces; si falla, la misión falla con su castigo y el casco vuelve con daño. Al acabar tu barco queda **atracado en el destino** (con el juego cerrado el viaje se queda en pausa).
  - **Contratar y despedir** se hace aquí (antes, en Puerto): contratar cuesta 25 (llega contento, moral 75) y **despedir echa al más descontento**.
- Arriba se ven tus **monedas** y la **bodega** ocupada. La moneda se llama simplemente «monedas», porque habrá más facciones.
- **Muelle** ✅: tu barco dibujado y su **bodega** de **60 de espacio** (60 huecos con el icono de cada mercancía; cada carga dice cuánto ocupa). **Encima de las casillas, la lista** de lo que llevas y cuánto («Telas 8 (🔒5 de misión) · Pescado salado 3»), porque las casillas cuentan espacio y no unidades.
  - **Cada mercancía ocupa según su tamaño** ✅: púrpura ½; hierro, cobre, bronce, sal, cuero, telas y herramientas 1; aceite, vino, carne, frutas y pescado salado 1½; trigo, lana y cerámica 2; madera 3. Un ánfora de vino no ocupa lo mismo que un saco de trigo: en la bodega caben 120 de púrpura pero solo 20 de madera. El mercado dice lo que ocupa cada una, y las misiones de transporte necesitan sitio para toda la carga.
  - **Marineros**: empiezas con 12, entre un mínimo de 8 y un **máximo de 20** (las armas que sobran al despedir se revenden a mitad de precio). Cada marinero cobra 1 moneda cada 5 minutos **mientras juegas** con la paga normal. Se contratan y despiden en la pestaña Tripulación.
  - **Armamento** (en el Astillero): **espadas** (18; para luchar en cubierta: +1 cada una en un abordaje), **lanzas** (15; se lanzan de cerca y se gastan; las que te queden, +0,5 en el abordaje), **escudos** (12; +0,5) y **Arcos** (22; arco y aljaba, se compran una vez y no se gastan: disparan de lejos; las **flechas se gastan**, una por arco en cada andanada, y se compran por **haces de 50** a 25 monedas, cada haz ocupa ½ de bodega), como mucho **una de cada por marinero**; se revenden a mitad de precio. Las **flechas de fuego** van justo debajo, con el arco en llamas en el icono: también se disparan con los arcos, así que **sin arcos no se puede lanzar ninguna flecha**.
- **Mercado** ✅: se **compra lo que produce** la ciudad y se **vende lo que necesita**.
  - Lo que produce sale barato (unos 0,7 × su precio base) y lo que necesita se paga caro (1,4 ×). Con pocas existencias sube hasta ×1,5 y con muchas baja hasta ×0,5. Comprar cuesta un 5 % más y vender se paga un 5 % menos.
  - **Cada unidad cambia el precio**: si compras mucho de algo, se encarece; si vendes mucho, se abarata.
  - Botones +1 / +5 para comprar y −1 / Todo para vender; un aviso dice lo comprado o vendido y cuánto ha costado.
  - **Comprar al almacén** ✅: si tienes almacén en la ciudad, arriba sale «Llevar lo que compres a: **Barco** | **Almacén**» (con el espacio de cada uno). Lo comprado va a donde elijas; al almacén también se puede comprar con el barco de viaje con el capitán.
  - **Las ciudades grandes necesitan más** ✅: lo que una ciudad necesita y consume va según su tamaño: ×0,7 las pequeñas (Sarepta, Aczib), ×1 las medianas (Aco, Berito) y ×1,5 las grandes (Tiro, Sidón). En las grandes se vende más sin hundir el precio y sus encargos de llevar piden más.
  - Precios base: trigo 8, lana 10, madera 9, hierro 16, cobre 14, bronce 38, carne 10, cuero 12, sal 6, frutas 7, cerámica 8, aceite 22, vino 24, púrpura 30, telas 60, herramientas 36, pescado salado 16.
- **Ciudad** ✅: comprar tu **almacén** en la ciudad y construir **edificios propios**, uno por cada mercancía que esa ciudad produce. Producen para ti **en tiempo real mientras juegas** y lo dejan en tu almacén, como en *Patrician*.
  - Sin almacén no se puede construir. El almacén cuesta 400 monedas, guarda hasta **150 de espacio** (las mercancías ocupan según su tamaño, como en la bodega) y su mantenimiento es de 5 monedas por hora.
  - **Materias primas** (granja de trigo, rebaño de ovejas, aserradero, minas de hierro y cobre, granja de ganado, curtiduría, salinas, huerto, alfarería, pesquería de múrice): cuestan 20 × precio base + 150 (p. ej. pesquería de múrice 750).
  - **Talleres** (almazara, lagar, taller de tintes, herrería, saladero): gastan de tu almacén una unidad de cada materia de su receta por unidad (la herrería, hierro + madera). Si falta alguna se paran y la ficha del edificio lo avisa («parado: falta hierro»). Cuestan 15 × precio base + 200.
  - **Producción por hora acorde con el precio**: cada edificio produce en **unas 4 horas** lo que cuesta (a precio base): unidades por hora = coste ÷ (4 × precio base). Una granja de trigo (310) hace ~9,7 por hora y una pesquería de múrice (750), ~6,3. El **mantenimiento** es el 15 % de lo que produce, cada hora (pesquería de múrice, 28/hora). La **fundición de bronce** es un taller: gasta cobre de tu almacén.
  - Cuando el almacén (150) se llena, se paran: con un edificio tarda unas 10-16 h de juego, con tres unas 4-5 h. Sin monedas también se paran. Con el juego cerrado la partida está en pausa: ni producen ni se cobra el mantenimiento.
  - Como mucho **3 edificios iguales** por ciudad. Cada edificio dice si está produciendo o por qué está parado (falta una materia, almacén lleno o sin monedas).
- **Misiones** ✅: encargos de cada ciudad que dan monedas e **influencia**.

![Misiones en Tiro](img/ciudad_misiones.png)

  - Cada ciudad ofrece **3 encargos** que se reponen **cada 15 minutos** (un encargo sin aceptar dura 45 min). Puedes tener **3 misiones** a la vez. Los plazos son en **tiempo real** y empiezan al aceptarla: **transportar**, 10-20 min según la distancia (el viaje dura 1-3 min); **llevar**, 20-40 min, porque antes hay que ir a comprarlo.
  - **Premios** según el valor de la mercancía: llevar = N × precio base × 1,6 + 30; transportar = 40 + 2 × N + 15 por cada 10 km.
  - **Llevar**: la ciudad necesita algo (p. ej. «Llevar 15 de trigo a Tiro»); lo compras donde se produce y se lo entregas antes del plazo.
  - **Transportar**: la ciudad te da una carga de lo que produce para llevarla a otra ciudad **que la necesita** (desde el 2026-12-26; antes, a una que no la necesitaba), y al entregarla esa ciudad crece (p. ej. «Transportar 15 de madera de Berito a Sarepta»). Si lo que produce no lo necesita nadie, ofrece encargos de llevar. Hace falta sitio en la bodega. La carga va **bloqueada** mientras dura la misión (con un candado en la bodega, el mercado y el almacén): no se puede vender, ni dejar en el almacén, ni usar para otro encargo. Es de la ciudad que te la dio, así que pone de quién es («🔒5 del encargo de Aco») y, en la bodega, cuántos huecos ocupa. La mercancía de un encargo de **llevar** no se bloquea: es tuya.
  - Se entregan en la pestaña Misiones de la ciudad de destino, con la mercancía en la bodega. Pagan monedas e influencia (en un transporte, también +2 en la ciudad de destino).
  - Si vence el plazo, la misión falla: pierdes 5 de influencia en la ciudad que te la encargó. En los transportes, la carga **se desbloquea** (ya es tuya) y te queda una **deuda** de 2 × su precio base (p. ej. 5 de púrpura: 300 monedas). Así nunca compensa quedársela, porque venderla da menos. Las monedas pueden quedar en **negativo** (en rojo): con deuda no se puede comprar ni construir, y los sueldos no la aumentan ni la perdonan.
- **Panel de misiones** (quitado el 2026-12-13): las misiones aceptadas se ven en el perfil del mapa de la región («Misiones (n/3)», con el tiempo que queda en naranja si es poco).
- **Influencia** ✅ (0-100 en cada ciudad): Desconocido (0), Conocido (20), Respetado (50) e Ilustre (80). Sube cumpliendo misiones y vendiendo a la ciudad lo que necesita (+1 por cada 10 unidades). **Con más influencia en una ciudad**: sus **misiones pagan más** (hasta +50 % con 100), **tus edificios allí producen más** (hasta +20 %) y **compras más barato y vendes más caro** (hasta un 15 %). La pestaña Misiones dice cuánto tienes ahora de cada cosa. (El contrabando no cambia.)
- **Almacén** ✅: con almacén en la ciudad, el **Muelle** muestra a la derecha lo guardado y lo que producen tus edificios cada hora, y permite **cargar en el barco** y **dejar en el almacén** (+1, +5, Todo). (Antes era una pestaña aparte.)

- **Bajos fondos** ✅: pestaña oscura en todas las ciudades para cuando te quedas sin dinero (o te hace falta moral), con iconos dibujados:
  - **El prestamista**: préstamo **pequeño** (200 monedas, devuelves 240) o **grande** (600, devuelves 750), con **60 min** para pagar y solo uno a la vez. Si no pagas a tiempo, la deuda sube un **10 % cada 15 min** y sus **matones** te quitan 5 de influencia en la ciudad donde lo pediste. **Solo se le devuelve a él**, en la ciudad donde lo pediste ✅.
  - **El perista**: compra **cualquier mercancía** de tu bodega (menos la de las misiones) al **60 % de su precio base**, aunque la ciudad no la necesite.
  - **Piratas en la taberna**: un encargo de **contrabando** cada 15 min por ciudad, a otra ciudad, con un premio **2,5 veces** el de un transporte. Sale en Misiones marcado «Contrabando». Hay cuatro tipos ✅: **mercancía** de la ciudad (5-15; 25 % de que te pillen), **cajas de armas** (4-12; ocupan 1 cada una; premio ×1,4; 35 %), **fardos sin marcar** («nadie te dice qué llevan»; 3-8; ocupan 2; premio ×1,8; 45 %) y **pasajeros** (gente que no quiere que la vean; 3-8; ocupan 1; premio ×1,6; 30 %). Las armas, los fardos y los pasajeros no se venden ni se dejan en el almacén; si el encargo **falla**, los piratas se llevan su carga (los pasajeros se bajan) y te queda la deuda.
  - **Ronda para la tripulación**: **invitar a vino** (3 monedas por marinero, +15 de moral a todos, una vez por hora) y **dados** con los marineros (20 monedas, +5 a +20 de moral al azar, cada 10 min).

![Edificios en Sidón](img/ciudad_edificios.png)
- **Tiempo real, sin fecha**: el juego no tiene principio ni fin y dura tanto como quieras. No hay fecha: todo va con el reloj real. Los **mercados** se recuperan en unos **15 minutos** (la ciudad vuelve a producir lo suyo y a consumir lo que necesita), los edificios producen por hora y las misiones tienen plazos en minutos. En el registro de misiones sale la hora («19:32: Misión cumplida…»).
- **Partida guardada**: todo (monedas, carga, marineros, armas, mercados, almacenes, edificios, influencia y misiones) se guarda en el móvil en cuanto cambia. Se guarda también una **copia** de la anterior: si la última se estropea, se recupera la copia. Si el móvil no deja guardar (sin espacio), sale un aviso.

### 4.4.1 Defensa de las ciudades ✅

Pestaña **Defensa** de la ciudad (2026-12-20): prepara la ciudad para aguantar un asedio. Los asedios están en el apartado siguiente.

- **Armero**: le llevas **hierro o cobre** y **madera o cuero**, y él hace las armas de la ciudad (cada arma, 1 de metal y 1 de madera o cuero): 10 por hora un pueblo, 12 una villa, 16 una ciudad y 24 una metrópolis.
- **Granero**: le llevas **trigo, carne, vino, frutas o pescado salado**; cada unidad es una ración.
- **Cuánto necesita** según su tamaño: arsenal de 20, 50, 100 o 200 armas y granero de 30, 80, 150 o 300 raciones. La ciudad pone una cuarta parte por su cuenta; el resto se lo llevas tú.
- **Se gasta**: lo que le llevas pierde un 2 % cada hora (las armas) y un 4 % (el granero), así que siempre hay algo que llevar.
- **No te pagan**: la ciudad apunta qué parte es tuya y, cuando resista un asedio, te lo agradecerá con influencia según esa parte.
- **Murallas y soldados**: muralla (800 monedas + 40 madera, defensa +30), torre (600 + 20 madera + 10 hierro, +20) y guarnición (500 monedas y 10 monedas/hora de sueldo, +25). Una de cada por ciudad.
- Se entrega con un botón por mercancía («Entregar n»), primero de la bodega y luego de tu almacén, y nunca más de lo que le falta.
- Con 8 pestañas, en los móviles estrechos la fila de pestañas se desliza con el dedo.

### 4.5 Noticias de la costa ✅

![Noticias en el Mercado de Tiro: la fiesta de Melqart sube el vino y una buena cosecha abarata el pescado](img/noticias_mercado.png)

- **Cada 12-20 minutos** llega una noticia a una ciudad y **cambia un precio** durante 25-45 minutos (como mucho 3 a la vez; la primera, a los 5 minutos de empezar).
- **Suben lo que la ciudad necesita** (te pagan más al vender): **escasez** (sequía, langosta, mala cosecha: comida ×1,7), **fiesta** de su dios (Melqart en Tiro, Eshmún en Sidón, Astarté, Baal; o las bodas del rey: vino, aceite, frutas, carne ×1,8), **la flota del Gran Rey** se aprovisiona (Fenicia es persa en esta época: trigo, madera, hierro, herramientas… ×1,6) y **gran encargo** de los talleres (lana, púrpura, cobre, bronce, cerámica… ×1,5).
- **Abaratan lo que produce** (compras más barato): **buena cosecha** (×0,6) y **almacenes llenos** o una gran caravana (×0,65).
- Se ven en el aviso **«Noticias de la costa»** al llegar, **arriba del Mercado** con un rollo de papiro y en la fila de la mercancía con su etiqueta (▲ verde si sube, ▼ azul si baja, con el tiempo que le queda), y en el **perfil del mapa de la región**, para planear el viaje.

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
- **Izar o arriar** con el botón grande de abajo a la derecha (o con Espacio). El icono es una **vela cuadra fenicia** y muestra cómo quedará al pulsar: desplegada en «Izar vela», recogida en la verga en «Arriar vela». La vela se recoge y se despliega poco a poco. El botón es de pergamino con letras marrones, como el aviso del puerto, para que se vea bien sobre el mar.
- **Con la vela izada**, la verga gira sobre el mástil como la giraría un marinero: **la mitad del ángulo del viento** (recta con viento de popa, unos 23° por la aleta, unos 45° de través y hasta 60°, el límite de una vela cuadrada, con el viento de proa). Gira poco a poco según cambia el viento y no salta de un lado a otro ✅ (arreglado el 2026-12-14: antes se quedaba quieta en 60° y saltaba al otro lado al pasar el viento de través). Y la vela:

![La vela antes y después del arreglo, con el viento cada vez más de proa](img/vela_antes_despues.png)

  - se **hincha** hacia donde sopla el viento, más cuanto más fuerte sopla;
  - **cuelga** con calma;
  - **flamea** (ondea sin llenarse) con el viento en contra.
- **Con la vela arriada**, el barco **se queda quieto**. Solo con viento fuerte o temporal deriva muy despacio en la dirección del viento, hasta **0,1 nudos** como máximo.

### 5.4 Remos ✅
- **Remar** ✅: con la vela arriada se puede avanzar a remo con el botón **«Remar»** (a la izquierda de la vela; icono del casco de un *hippos* con los remos en el agua). Es un pulsador: **cada toque es una palada** de todos los remeros a la vez, para que el jugador sienta que rema él también (en el ordenador, tecla **R**).
  - **Cuanto más deprisa tocas, más rápido va**: cada toque es una palada, también a mitad de la anterior, y el ritmo de los últimos toques marca la velocidad. Un toque cada **1,2 s** = velocidad normal; cada **0,5 s** o menos = **×1,4**; cada **2 s** o más = ×0,6. **Los marineros cuentan mucho**: a ritmo normal 8 dan ~2,2 nudos, 12 ~2,7 y 20 ~3,5 (a ritmo rápido 3,1, 3,8 y 4,9), así que 8 remando rápido no alcanzan a 20 remando normal. Las paladas se ven más rápidas al acelerar el ritmo. Dos toques casi a la vez (menos de 0,35 s) cuentan como uno. Al dejar de remar, el barco sigue por inercia y se frena en unos segundos.
  - **Los remeros se cansan**, pero poco a poco: cada palada gasta algo de fuerza, mucho más cuanto más rápida. Remando muy deprisa (un toque cada 0,5 s) la barra baja visiblemente cada ~10 paladas y se vacía en unos 25 s. **Descanso activo**: mientras reman también se recuperan un poco, así que a un toque cada ~0,8 s la barra se mantiene y a ritmo normal (cada 1,2 s) o más despacio **sube** aunque sigas remando. Sin tocar «Remar» se recuperan antes (de agotados a descansados en ~11 s). Cansados reman más despacio (agotados, a la mitad), y **con la barra vacía dejan de remar**: el botón se apaga y los toques no cuentan hasta que recuperan el 30 % (~4 s parados). El botón muestra la **barra de fuerza**, que baja y pasa de **oliva** (descansados) a **bronce** y **óxido rojizo** (agotados).
  - **Con el viento fuerte de proa, remando se va más rápido que a vela** (desde el 2026-12-21): una vela cuadra no ciñe, así que con el viento a menos de 60° de la proa empuja mucho menos; con el viento máximo de proa junto a la costa, a vela ~0,2 nudos y remando ~1,9.
  - **Remando se gobierna mejor**: durante 2 s tras cada palada el barco gira hasta **~32° por segundo** aunque vaya despacio, y el viento no lo desplaza de lado.
  - Con la vela izada el botón está apagado; si izas la vela, se deja de remar y **los remeros recogen los remos** a lo largo de la borda (al arriarla los vuelven a sacar). Con la vela izada el barco gira peor que a remo: de ~9°/s casi parado a ~23°/s a buena velocidad. Atracado no se ve. En móviles estrechos solo se ve el icono.
  - **Un remo por marinero, siempre par** (la mitad en cada banda): 8 marineros = 8 remos, 9 = 8, 12 = 12, 20 = 20. El barco **dibuja todos sus remos**.
  - **Velocidad a remo** según los remos: ~2,6 nudos con 8, ~3,0 con 12 (al empezar) y ~3,5 con 20. Crece con la raíz cúbica de los remeros, porque la resistencia del agua crece mucho más deprisa que la velocidad. Es más lento que la vela (5 nudos de través, hasta 10 a favor) pero **no depende del viento**: sirve para avanzar con viento en contra y maniobrar junto a la costa. El viento de proa frena hasta un 25 % y el de popa ayuda hasta un 25 %.
  - **Historia**: los fenicios llamaban *hippoi* («caballos») a sus barcos por la cabeza de caballo de la roda. Eran barcos de costa, a vela y remo; en el relieve de Khorsabad (Sargón II, finales del s. VIII a.C.) se ven pocos remeros por banda transportando madera. Como referencia, una trirreme con 170 remeros iba de crucero a 5-7 nudos.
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

### 5.6 Tu barco: tamaño, nombre, defensas y flechas de fuego ✅

![Astillero: tu barco, el casco y las defensas](img/ciudad_astillero.png)

- **Cuatro tamaños** que se compran en el **Astillero** (es inmediato, con el barco atracado y sin viaje del capitán). Cada uno tiene más bancos de remo (marineros como máximo), más bodega y un casco más largo, que se ve en el dibujo (solo crece la parte central: la cabeza de caballo, la voluta, el mástil y la vela no cambian):

| Nivel | Barco | Marineros (máx.) | Bodega | Largo | Ampliar cuesta |
|---|---|---|---|---|---|
| 1 | Gaulo pequeño | 8 | 40 | 102 u | barco inicial |
| 2 | Gaulo | 12 | 60 | 120 u | 600 monedas + 10 de madera |
| 3 | Gaulo grande | 16 | 80 | 138 u | 1.500 monedas + 20 de madera |
| 4 | Gran gaulo | 20 | 100 | 156 u | 3.000 monedas + 30 de madera |

- La partida empieza con el **gaulo pequeño** y 8 marineros. No se contrata por encima de los bancos de tu barco. Un barco más largo choca antes con la costa, las rocas y el muelle. Las partidas de antes pasan al nivel donde caben sus marineros y su carga (con 12 marineros y bodega de 60, el gaulo).
- La madera (y el cuero o el aceite de las defensas y las flechas) sale primero de **tu bodega**, después de **tu almacén** en esa ciudad y, si falta, se **compra en el mercado** si la ciudad la produce.
- **Nombre**: un nombre fenicio al azar («Hija de Tiro», «Estrella de Astarté», «Melqart», «Elisa», «Púrpura del Mar», «Ojo de Eshmún», «Caballo de Yam», «Viento de Biblos»), que se cambia con «Cambiar nombre». Sale en el Astillero, en el perfil del mapa de la región y en los avisos («El «Melqart» navega hacia Sidón»).
- **Defensas** de los mercantes de la época (una vez cada una; se ven en el barco):
  - **Escudos en la borda** (150 monedas): colgados en el costado contra flechas y piedras, como en los relieves asirios de barcos fenicios. Menos bajas cuando haya piratas.
  - **Pieles mojadas** (200 monedas + 10 de cuero): un toldo de cueros empapados, cosidos a dos aguas sobre la cubierta, contra las flechas de fuego (como en el asedio de Tiro). Tu barco no arde cuando haya piratas.
  - **Forro de plomo** (600 monedas + **10 herramientas**, la mejora más cara: las herramientas se hacen en Sidón): planchas de plomo bajo el agua (como el pecio de Kyrenia, hacia el 300 a.C.). **Ya funciona**: el casco se daña un 30 % menos, pero el barco va un 5 % más lento. Se ve una franja gris de plomo en la línea de flotación (y el casco gris bajo el agua).
- **Flechas de fuego** (cajas de 20: 60 monedas + 1 de aceite; cada caja ocupa ½ en la bodega): estopa con aceite en la punta. Hacen el doble de daño que las normales (2 frente a 1) y pueden incendiar el barco enemigo (un 20 % de las veces). Solo con arcos. Se usarán cuando haya combate con piratas.
- **Sin catapultas**: no existían en esta época (la primera es del 399 a.C., en Siracusa) y un mercante no las llevaba; tampoco espolón, que era de los barcos de guerra.

### 5.6.1 Tu flota: varios barcos ✅

- **Construir un barco** en el **Astillero** de cualquier ciudad (sección «Construir un barco»), hasta **5 barcos**. Siempre se construye un **gaulo pequeño**, que luego se amplía como el tuyo. Cuesta **1.500 monedas + 20 de madera + 10 herramientas + 10 telas** (las telas para la vela), más 8 marineros nuevos (8 × 25 = 200 monedas).

- El barco nuevo queda atracado en esa ciudad con 8 marineros y un nombre que no repite el de otro barco tuyo. Los materiales salen de la bodega de tu barco, del almacén de esa ciudad o del mercado si la ciudad los produce.
- **Fichas de la flota** bajo la barra del casco: una por barco (número, casco y su vida). Tocar otra ficha → **manejas ese barco** («Manejas el «X»»). No se puede cambiar atracando o zarpando, hundiéndose ni con piratas persiguiéndote.
- **Cada barco es suyo**: casco, bodega, tripulación (con su moral), capitán, armas, flechas, defensas y viaje con el capitán. Las monedas, los almacenes, los edificios, la influencia y las misiones son de tu casa comercial. Los sueldos se pagan por todos los barcos.
- **Los barcos que no manejas se quedan donde los dejaste**: atracados en su amarradero (en tus amarres del puerto) o fondeados en el mar. Se ven en el mar, en el minimapa y en el mapa de la región (círculos numerados; con raya discontinua si están de viaje con su capitán). Fondeados en el mar, su tripulación lo cuenta como estar en el mar.
- **Mapa de la región → Barcos**: la lista de tu flota con dónde está cada uno; «Ver barco» en el que manejas y «Manejar» en los demás; tocar un barco en el mapa también lo selecciona.
- **Transportes**: la carga va en el barco que aceptó la misión; para entregarla hay que llegar con ese barco. Varios barcos pueden estar de viaje con su capitán a la vez.
- **Hundimiento con varios barcos**: si no pagas el rescate se pierden el barco y su tripulación (con un solo barco, como antes: gaulo pequeño con 8 marineros nuevos). Un **motín** sin nada que llevarse, con varios barcos, se lleva ese barco.
- **Amarres por puerto**: en cada ciudad tienes **2 amarres** para tus barcos (los del muelle). Si están ocupados por tus barcos, el botón dice **«Puerto lleno»**: no se puede atracar (fondea en el mar), no se puede comprar un barco allí y el capitán no acepta un viaje a ese puerto. Un barco que llega de viaje con el puerto lleno queda fondeado junto a él. Se amplía en la pestaña **Ciudad** («Tu puerto»), con almacén en esa ciudad:

| Mejora | Amarres | Coste | Mantenimiento |
|---|---|---|---|
| Muelle alargado (el muelle sale más mar adentro, con 2 amarres en la punta) | 4 | 2.000 monedas + 30 de madera + 10 herramientas | 8 monedas/hora |
| Dársena propia (un muelle más corto al lado) | 5 | 5.000 monedas + 50 de madera + 25 herramientas | 15 monedas/hora |

  Al atracar, el barco no pasa por encima de los tuyos amarrados (a los amarres de dentro se entra en diagonal). Tiro tenía de verdad dos puertos, el «sidonio» y el «egipcio».
- **Navegar en grupo**: en el mapa de la región → Barcos, **«Seguirme»** en un barco con capitán que esté cerca (a menos de ~5 km o en tu mismo puerto); **«Dejar de seguir»** lo deja donde esté. Los que te siguen:
  - Salen de sus amarres detrás de ti cuando zarpas, uno detrás de otro.
  - Navegan en **cuña** detrás de ti (dos a cada lado, en filas); junto a la costa, donde su sitio caería en tierra, van **por tu estela**, y si hay un muelle en medio lo rodean.
  - Cuando atracas, **atracan también** en tus amarres libres de ese puerto; si no hay, fondean junto a él.
  - Los **piratas** pueden ir a por cualquiera del grupo: el que te sigue **se defiende solo** (su capitán dispara lanzas, flechas de fuego o flechas, defiende la carga en el abordaje y apaga el fuego). Si se hunde, se pierde con su tripulación y su carga.
  - Si pasas a manejar otro barco del grupo, el que dejas pasa a seguirte (tiene capitán); los que quedan lejos dejan el grupo.
  - Despedir a su capitán o mandarlo de viaje lo saca del grupo. Sus fichas llevan borde verde y un cabo.
- **Rutas comerciales**: en el mapa de la región → Barcos, **«Ruta»** en un barco con capitán (que no manejas y que esté atracado). Se eligen de **2 a 4 ciudades**, que recorre en bucle, y en cada una hasta 4 **órdenes**:
  - **Descargar** a tu almacén, **vender** (solo lo que la ciudad necesita), **cargar** de tu almacén y **comprar** (solo lo que produce), con una cantidad (vacía = todo lo que se pueda). Las cumple en ese orden.
  - **Tu dinero**: no compra si te dejaría por debajo de la **reserva mínima** (500 monedas al empezar) ni gasta más del **límite por parada** (1.000).
  - Cada trayecto dura y sale bien **como un viaje con el capitán** (80 / 92 / 99 % según su experiencia); si sale mal, daños en el casco y los piratas se llevan la mitad de la carga. Con el casco por debajo de 30 el capitán no zarpa y la ruta se para.
  - La ventana dice por dónde va, lo ganado y lo que hizo en sus últimas paradas; en el mapa se ve su ruta (línea verde discontinua) y el barco por ella.
  - **«Detener ruta»**: se queda en la ciudad donde esté o a la que llegue. Mientras está en ruta no se puede manejar ni hacer que te siga.

### 5.7 Piratas y combate ✅

![Combate con una hemiolia pirata: le has prendido fuego](img/piratas_combate.png)

- **Tres barcos piratas**, de los que usaban los piratas de la época:
  - **Lembos pirata** ★: barca ligera y rápida, vela parda, 8 remos, casco 40. Flechas normales.
  - **Hemiolia pirata** ★★: el barco pirata típico del siglo IV a.C., vela negra y roja, 14 remos, escudos y espolón, casco 70. Flechas normales.
  - **Gran hemiolia** ★★★: la del jefe pirata, más larga, 20 remos, casco 100. Flechas normales y **de fuego** (una andanada de cada dos).
- **Navegan con el viento** ✅ (desde el 2027-01-01; antes iban siempre a la misma velocidad): a vela como tu barco o a remo, lo que vaya más deprisa. Con el viento de popa, a vela, no te alcanzan; con el viento de proa, remando (sus remeros son mejores que los tuyos), sí. Se les ve la vela izada o los remos.
- **En el agua** ✅: ni al empujarlos tu barco ni al engancharse a tu costado acaban en la playa; si detrás tienen la costa, los dos barcos se quedan chocados.
- **Van armados** ✅: cada barco pirata sale **mal armados** (palos y cuchillos), **armados** (algunas espadas, lanzas y escudos) o **armados hasta los dientes** (casi todos con espada y escudo). Los lembos suelen ir mal armados y las grandes hemiolias, bien armadas. Sus armas valen lo mismo que las tuyas en un abordaje (espada +1, lanza +0,5, escudo +0,5): un pirata mal armado vale 1,2, uno armado 1,5 y uno armado hasta los dientes 2,25. Los bien armados dejan más botín (×1,4; los mal armados ×0,8). Se ve en su rótulo, en verde, amarillo o rojo, y **al avistarlos un marinero tuyo lo grita**: «¡Por Baal! ¡Vienen armados hasta los dientes!», «Esos no llevan ni un escudo. ¡Traen más hambre que bronce!»…

![Piratas mal armados, armados y armados hasta los dientes, y el grito del vigía](img/piratas_armados.png)

- **Rumores de piratas** ✅: en la taberna (pestaña **Bajos fondos**) un **viejo marinero** sabe dónde rondan los piratas; si le invitas a un vino (5 monedas) te lo cuenta: «Cuidado con Aczib, patrón: hay piratas armados hasta los dientes». Cambia cada 15 minutos y **no siempre es verdad** (4 de cada 5 veces sí). Si es cierto, a menos de ~25 km de ese puerto salen **el doble de piratas**, de **un barco más grande** y armados como dice el rumor. Una vez oído, se ve en el perfil y como una **zona roja** en el mapa de la región.

![El rumor de piratas en el perfil y la zona roja en el mapa de la región](img/noticias_rumor_mapa.png)

- **Su nivel depende del tamaño de tu barco**: con el gaulo pequeño solo salen lembos; con el gaulo, lembos y hemiolias; con el gaulo grande, sobre todo hemiolias y alguna gran hemiolia; con el gran gaulo, sobre todo grandes hemiolias.
- **Aparecen** cada minuto y medio o dos y medio navegando, en mar abierto y nunca cerca de un puerto. Patrullan y, si te ven (el lembos a ~4,5 km, la gran hemiolia a ~6,5 km), te **persiguen** con el aviso «¡Piratas!». Van a remo a velocidad constante: con buen viento a favor puedes escapar; si te refugias junto a un puerto, se retiran. Te pierden de vista al doble de distancia.
- **Disparan** cada 5 s cuando estás a tiro (~2,8 km en el juego): dañan tu casco y **matan marineros** (los **escudos en la borda** reducen a la mitad el daño y las bajas). El fuego de la gran hemiolia **incendia tu barco**, salvo que tengas **pieles mojadas**: arde unos 14 s y **cada segundo quema más**. Sale el botón **«Agua»** (un cubo, con un aro rojo que late): cada toque quita 5 s de fuego, hay que esperar 1,5 s para el siguiente cubo y, mientras los marineros llevan cubos, reman un 25 % más despacio. Con dos o tres cubos lo apagas. Puedes quedarte con menos de 8 marineros: remas más despacio y en puerto tendrás que contratar.
- **Botones de combate** (redondos, encima de la vela, solo cuando te persigue un pirata): **Flechas** (dispara un marinero por arco y gasta una flecha cada uno; daño 1 cada flecha; recarga 4 s; la pastilla dice cuántas flechas te quedan), **Fuego** (gasta flechas de fuego; daño 2 y prende el barco pirata un 20 % de las veces; recarga 5 s) y **Lanzas** (solo a poca distancia, ~1,2 km; daño 3 y matan más; **cada lanza se usa una vez**; recarga 6 s). Cada botón dice cuántos te quedan y tiene un anillo que se llena mientras recarga; se apaga si no tienes con qué o si el pirata está lejos. Disparan al pirata más cercano.
- **Barco ardiendo**: llamas y humo sobre la cubierta; pierde 2 de casco por segundo durante 8 s.
- **Hundir un pirata**: botín (lembos 120, hemiolia 300, gran hemiolia 600 monedas), +5 de influencia en el puerto más cercano y +10 de moral a la tripulación.
- **Si te hunden** (en combate o por el fuego): el barco **se hunde ardiendo** y después eliges si pagas el **rescate** (ver 5.8, «Hundimiento y rescate»).
- Los piratas se ven en el minimapa como puntos rojos. No se guardan: al volver a abrir el juego, el mar está despejado.
- **Se lanzan a por ti** tras disparar un rato (el lembos a los 8 s, la hemiolia a los 14 s, la gran hemiolia a los 20 s): reman más deprisa directos a ti.
- **Espolón** (hemiolia y gran hemiolia; el lembos no lo tiene): cuando cargan de frente contra ti sale el aviso **«¡Van a embestir!»** con una **flecha roja que late** junto a tu barco, señalando de dónde viene el golpe. Te **embisten** una vez por carga: **de costado**, el golpe entero (−18 la hemiolia, −26 la gran hemiolia); si giras a tiempo y te pillan **de proa o de popa, solo te rozan** (una cuarta parte). Salpicadura en el golpe y aviso «¡Embestida!» o «¡Solo te ha rozado!».
- **Romper sus remos** (táctica de la época): si pasas **pegado a su costado, en paralelo y deprisa** (a vela o remando rápido), les partes los remos: durante 20 s van a un tercio de su velocidad (se ven sin remos) y no pueden embestir. Es el momento de huir o de rematarlos.
- **Abordarlos tú** (2026-12-26): con un pirata al lado sale el botón redondo **«Abordar»** (un garfio): tus marineros saltan a su barco y se lucha con lo que llevéis (espadas, lanzas, escudos), con la orden «¡Al ataque!». Así se puede pelear aunque solo tengas espadas. A un pirata ya vencido no se le puede volver a abordar: un solo botín.
- Los piratas **ya no pasan por encima de la costa, los muelles ni tu barco**: chocan como tú.
- **Abordaje**: si se quedan pegados a ti 2 s, te **enganchan con garfios** (cabos entre los dos barcos, tu barco casi no se mueve). Si te alejas antes de que te enganchen, te libras.
  - **«¡Cortad los cabos!»**: arriba en el centro sale un botón grande con el tiempo que queda (2,5 s). Si lo tocas a tiempo te sueltas, y tardan 8 s en volver a intentarlo: aléjate o dispara.
  - **Lucha en cubierta** (4 s, con la barra «¡Abordaje!»): eliges tu **orden**: **«¡Defended la carga!»** (si perdéis, solo se llevan la mitad), **«¡Al ataque!»** (un 15 % más de fuerza y todo el botín si ganáis, pero más bajas) o **«¡Rendíos!»** (les das la mitad de tu carga libre —no la de las misiones— y se van sin luchar; nadie muere). Sin orden, se lucha como siempre.

![Las órdenes del abordaje](img/piratas_ordenes.png)
  - **Tu fuerza**: cada marinero 1, cada **lanza** que te quede +0,5, cada **escudo** +0,5 y el **capitán** +2 por nivel. **La suya**: cada pirata 1 (lembos), 1,1 (hemiolia) o 1,25 (gran hemiolia). La suerte cambia cada fuerza hasta un 25 %. Si has lanzado tus lanzas antes, te faltarán aquí.
  - **Si ganas**: huyen y dejan **la mitad del botín**; tu tripulación se anima. **Si pierdes**: se llevan **toda la carga** (también las flechas de fuego; los transportes fallan con su deuda) y se van. Los dos bandos pierden marineros (quien gana, un 15 %; quien pierde, un 40 %).

![Abordaje de una hemiolia: cabos, garfios y la lucha en cubierta](img/piratas_abordaje.png)

### 5.8 Casco, obstáculos y naufragio ✅
- **Barra de vida del casco** (0-100) bajo la brújula, como en los juegos de rol: icono del casco con **el nombre de tu barco debajo**, barra con marcas cada 25 % y el número. **Es un botón** (▸): al tocarla se abre el **resumen de tu barco**, en el mar o en puerto: nombre, tipo, casco, marineros y moral; la **bodega** con cuánto llevas de cada cosa (🔒 la carga de las misiones); el **armamento** (espadas, lanzas, escudos y Flechas, cuántas de cuántos marineros, y las flechas de fuego) y las **defensas** que tienes. Se cierra con la ✕ o tocando el mar. Pasa de **oliva** a **bronce** y **óxido** según baja, y parpadea por debajo de 25.
- **Daños**:
  - **Chocar** con la costa, un muelle, una roca o un islote quita 5 + 15 × la velocidad (a velocidad normal, unos 20 puntos; casi parado, unos 5). El mismo golpe no cuenta dos veces en 1 s.
  - **Pegado a la orilla** (a menos de ~300 m) se roza el fondo: ~1 punto/s a velocidad normal (parado, nada).
  - Las maniobras automáticas de atracar y zarpar no hacen daño.
- **Obstáculos del mar**, siempre en el mismo sitio, sobre todo cerca de la costa y nunca a menos de 10 km de un puerto ni en el camino de atraque:
  - **Rocas** (~30 grupos de 2-4) e **islotes** (6, con playa y árboles): sólidos, como la costa.
  - **Arrecifes** (10, agua turquesa con rompiente y corales): se pueden cruzar, pero el barco va al **60 %** y pierde ~3 puntos/s a velocidad normal (parado, aunque lleve la vela izada, no se daña).
  - **Bajos de arena** (8, zonas grandes de agua color arena): el barco **encalla**: va muy despacio (**35 %**) dañándose (~1,5 puntos/s a velocidad normal; parado, nada), pero **no se para**.
  - Se ven también en el minimapa y en el mapa de la región.
- **Un casco dañado frena**: cuanto más dañado, más lento, poco a poco (desde el 2026-12-26): con 80 va un 10 % más lento, con 40 un 30 % y hundiéndose, la mitad. El Astillero dice cuánto.
- **El barco se ve dañado** según su casco: por debajo de **75**, manchas y rozaduras en el costado y la cubierta y un desgarrón en la vela; por debajo de **50**, boquetes, tablas rotas, la borda partida, la vela con agujeros, la madera más apagada y algo de escora; por debajo de **25**, boquetes grandes, agua en cubierta, la vela en jirones, más escora y **marineros achicando agua** con cubos por la borda.
- **Hundimiento y rescate**: si el casco llega a 0 (costa, rocas, piratas o fuego), el barco **se hunde poco a poco** (se escora, mete la proa, se va bajo el agua con burbujas y tablas flotando; si es por el fuego, **se hunde ardiendo** y ennegrecido) y los piratas se van. Después sale la ventana del **rescate**:
  - **Pagar el rescate**: cuesta el **6,7 % de tus monedas** (200 si tienes 3.000) y **al menos 50**; si no las tienes, no hay rescate. Salvas a **tu tripulación**: el capitán y los marineros más leales que caben en un gaulo pequeño (los demás se quedan en tierra).
  - **No pagar**: 8 marineros nuevos y sin capitán.
  - En los dos casos pierdes el barco y todo lo que llevaba (carga, armas, flechas y defensas; los transportes fallan con su deuda) y sigues con un **gaulo pequeño** atracado en el **puerto más cercano**. Si cierras el juego sin decidir, la pregunta sale al volver.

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
| Arriba centro | **Aviso de puerto** («Puerto de …» con ancla clásica, «Atracando en …» y «Atracado en …» con el noray, «Zarpando de …» con el cabo suelto) |
| Abajo centro | Botón grande **Atracar** (noray con cabo, junto a un puerto) / **Zarpar** (atracado); atracado, también **«Entrar en …»** (ventana de la ciudad) |
| Arriba izquierda | Debajo de la brújula, la **barra de vida del casco**. **Brújula** (más pequeña): silueta de **tu barco** apuntando hacia su rumbo y **flecha del viento** que indica hacia dónde sopla donde está el barco (más grande y más roja cuanto más fuerte). Debajo, la **velocidad real en nudos** |
| Arriba derecha | **Minimapa** con un trozo de la costa (unos 133 km de norte a sur), las ciudades, el viento del mar, el barco y la zona que estás viendo. **Sigue al barco**: cuando se acerca al borde de arriba o de abajo, el trozo se desliza. Al tocarlo se abre el **mapa de la región** |
| (sin botones) | El **zoom** se hace pellizcando con los dedos (o con la rueda del ratón) y el **sonido** se enciende y apaga en **Ajustes**, en el mapa de la región |
| Izquierda, bajo la brújula | **Barra del casco**: icono y nombre del barco y, debajo, la vida con los números dentro (no es un botón) |
| Abajo izquierda | **Joystick** para el rumbo |
| Abajo derecha | Botones grandes **Remar** (una palada por toque, con la vela arriada) y **Arriar / Izar vela** |

Todo lo que se toca mide al menos 44 px de alto y ningún texto baja de 11 px. **Panel de fps**: tres toques seguidos en la brújula enseñan arriba a la izquierda los fotogramas por segundo, cuánto calcula el juego por fotograma, la parte más lenta y la resolución con que se pinta (otros tres lo apagan). Si el juego va lento, **baja la resolución solo** y la vuelve a subir cuando va sobrado. Para probar el juego con personas que no lo conocen hay un guion en `docs/prueba_usabilidad.md`.

### Música y sonido ✅
- **Música alegre de la época hecha en el juego** (sin ficheros): melodías del **aulós** (flauta doble de lengüeta) que se repiten y se pegan, la **lira** rasgueando acordes alegres (tónica, cuarta y quinta), un **bajo** de lira grave y el **tof** (pandero). No se conserva música fenicia, así que usa escalas populares (mayores y pentatónicas).
- **Cambia según lo que pasa**, con **varias piezas** para cada momento que se van turnando: en el **mar**, alegre y tranquila («Viento a favor», «Barcarola de Tiro», «Canción de los remeros»); en el **puerto**, más rápida y bailable («Llegada al puerto», «Danza del muelle»); **dentro de la ciudad**, la del mercado («El mercado», «Calles de la ciudad»); en los **Bajos fondos**, canciones de taberna («Canción de taberna», «Los dados»); y en una **batalla** (un pirata va a por ti), rápida y enérgica («¡A las armas!», «Al abordaje»).
- **Suena a lo que hay alrededor**:
  - **mar**: olas que van y vienen (más con viento fuerte), la espuma al avanzar, el viento y la madera del barco que cruje;
  - **puerto**: gaviotas, gente hablando y martillazos en el astillero (se oyen ya al acercarte);
  - **ciudad** (al entrar): el **bullicio del mercado**, con mucha gente, vendedores que pregonan, monedas que tintinean, cacharros de barro, el yunque del herrero y algún burro; en los **Bajos fondos**, el de una taberna: copas que chocan, risas y dados;
  - **remando**: cada palada suena con el chapoteo de los remos, el golpe del tambor que marca el ritmo y el «¡ho!» de los remeros;
  - **batalla**: las flechas silban y se clavan en la madera (las de fuego, con un rugido), las lanzas, el golpe del espolón, los garfios del abordaje, las **espadas** que chocan y los gritos, los hachazos al cortar los cabos, el fuego que crepita y el barco que se hunde.
- **Los personajes hablan en voz alta** ✅, con voz grave de marinero (cada uno con su tono): el vigía al avistar piratas, cada marinero al tocarlo en la pestaña Tripulación, el viejo de la taberna al contarte el rumor y los personajes de la ciudad cuando te responden (el prestamista, los piratas de la taberna…). Usa la voz del navegador o, en el APK, el motor de voz del propio móvil (casi todos los Android traen el de Google con español).
- Empieza al primer toque (los móviles no dejan sonar antes), se calla con el juego en segundo plano y se apaga en Ajustes del mapa de la región (se recuerda).

### Peligros del mar abierto ✅
- **Viajes más cortos**: todos los barcos van 1,6 veces más rápido que a escala real (de Tiro a Sarepta, unos 25 s); la brújula sigue enseñando los nudos de verdad.
- **Islotes y rocas mar adentro**, a 25-70 km de la costa, que hay que esquivar.
- **Tormentas**: cada 4-7 minutos navegando aparece una por delante, a barlovento, que viaja con el viento y pasa en 2-3 minutos. Dentro, el mar se oscurece, llueve, caen rayos y el viento sopla mucho más fuerte y cambia. Con la vela izada el casco sufre mucho; **arriada, poco**. Se ve en el minimapa y avisa al acercarse.
- **Remolinos** (3, fijos en alta mar): te arrastran hacia el centro dando vueltas y en el ojo rompen el casco; **remando se sale**. Se ven en el minimapa y en el mapa.
- **Corrientes traicioneras** (2026-12-26; primero se pensó en sirenas, pero son un mito griego): alrededor de 3 islotes de alta mar el agua tira del barco hacia el islote, lo frena (hasta un 30 %) y le tuerce la proa hacia él. Se ven como agua más verdosa con rayas de espuma que corren hacia el islote y un borde discontinuo, en el mar, el minimapa y el mapa. Al entrar sale el aviso «Corrientes traicioneras»; se sale navegando en dirección contraria. A los demás barcos también los arrastra (menos) y las evitan.
- Consejos del tutorial la primera vez que te pilla una tormenta o un remolino.
- **Los demás barcos también los notan y los intentan evitar** (2026-12-25): los piratas no ponen rumbo hacia un remolino ni se meten más en una tormenta (una tormenta puede ser tu refugio), y el mercante que escoltas y los barcos de tu grupo rodean los remolinos. Si les pilla, arrían la vela en la tormenta y reman para salir del remolino; se dañan, pero el mar no los hunde (su casco no baja de 1).

### Pausa con el juego cerrado ✅
- **El tiempo solo corre mientras juegas.** Al cerrar el juego o dejarlo en segundo plano, la partida se queda en pausa y al volver sigue exactamente donde estaba: los plazos de las misiones, el préstamo, la escolta, las cartas del rey y la prisión no corren, y tampoco avanzan los viajes y rutas de tus capitanes, las noticias, los asedios, los mercados ni tus edificios (que tampoco cobran mantenimiento). Así no se pierde ninguna misión por cerrar el juego.
- El registro de la pestaña Misiones dice **cuánto hace** («hace 5 min») en tiempo de juego, en lugar de la hora.

### Tu nombre y tu facción ✅
- La primera vez que juegas sale **«Tu casa comercial»**: escribes el **nombre del mercader** (viene uno fenicio al azar —Abdmelqart, Hiram, Magón…— y los dados dan otro; hasta 24 letras) y eliges la **facción**. Por ahora solo los **fenicios** (con el alef); **griegos** y **egipcios** salen en gris, «Próximamente».
- Si cierras el juego sin elegir, vuelve a salir. Luego empieza el tutorial: «Bienvenido, Abdmelqart».
- En el mapa de la región, tu casa se llama **«Casa de Abdmelqart»** con el símbolo de tu facción.
- **El nombre no se puede cambiar** después: elígelo bien.
- Las partidas de antes también lo preguntan, una sola vez, al abrirlas (sin volver a empezar el tutorial).

### Tutorial de la primera partida ✅
- Sale solo en una **partida nueva**. Son tarjetas de pergamino; lo que se explica se ilumina con un marco dorado y el resto se oscurece (todo se puede seguir tocando).
- Unas tarjetas se leen («Siguiente») y otras piden **hacerlo**: entrar en la ciudad, tocar las pestañas, aceptar el encargo, zarpar, abrir el mapa, atracar, comprar y entregar.
- Recorrido: bienvenida → entrar en Tiro → monedas, bodega e influencia → **Mercado** (▲ lo que produce, ▼ lo que necesita) → **Misiones**: aceptar «Llevar 5 de madera a Tiro» → **Ciudad**: almacén y edificios → las demás pestañas → zarpar → **timón, viento, vela, remar y casco** → **mapa de la región** → navegar a **Sarepta**, atracar y **comprar 5 de madera** → volver a Tiro y **entregar** → «¡Encargo cumplido!».
- Mientras navegas o estás atracado, la tarjeta es pequeña y va arriba (o encima de «Atracar» / «Entrar» junto al puerto) para que se vea el barco.
- **«Saltar tutorial»** en todas las tarjetas (con dos toques, para no saltarlo sin querer); **«Repetir tutorial»** en Ajustes del mapa. Si cierras el juego a mitad, sigue por donde ibas.
- **Consejos sueltos** que salen una sola vez, la primera vez que pasa: un pirata va a por ti, un abordaje, fuego a bordo, un arrecife o un bajo de arena, la primera noticia o asedio y los Bajos fondos.

## 9. Cámara ✅

- **Siempre fija en el barco**: lo sigue mirando un poco por delante de la proa. No se puede separar de él.
- **Zoom** pellizcando con dos dedos, con la rueda del ratón o con los botones − / +.
- Para ver el resto de la costa y lo que necesita cada ciudad está el **mapa de la región**.

## 10. Controles

| Acción | Móvil | Ordenador |
|---|---|---|
| Rumbo | Joystick | Flechas / WASD |
| Arriar / izar vela | Botón abajo a la derecha | Espacio |
| Remar (una palada) | Tocar «Remar», una vez por palada; más deprisa = más rápido | R |
| Zoom | Pellizcar | Rueda |
| Atracar / zarpar | Botón abajo en el centro | Clic en el botón |
| Ver la ficha de una ciudad | Tocar la ciudad en el mapa de la región o el panel de recursos bajo el aviso del puerto (el nombre de la ciudad en el mar es solo un nombre) | Clic |
| Mapa de la región | Tocar el minimapa | Clic en el minimapa |
| Entrar en la ciudad (atracado) | Solo el botón «Entrar en …» | Clic |
| Ver tus misiones y las noticias de la costa | Tocar el botón de debajo del minimapa (con cuántas hay); la lista se abre hacia abajo y cada línea abre su sección del mapa | Clic |

## 11. Probar en el móvil ✅

- Cada versión subida a GitHub genera automáticamente un **APK de Android** en unos 5 minutos.
- Descarga: **https://github.com/javier2872/ships/releases/latest** → `ships.apk`. La primera vez hay que permitir instalar apps de orígenes desconocidos.
- Las nuevas versiones se instalan encima de la anterior.
- La app se abre en horizontal y a **pantalla completa de verdad** (modo inmersivo): no se ven la hora, la cobertura, la batería ni la barra de navegación de Android. Deslizando desde un borde aparecen un momento y se vuelven a ocultar solas. El juego también ocupa la zona de la cámara frontal, sin botones debajo de ella.
- Antes de compilar, GitHub pasa las **pruebas automáticas** del juego (`tests/`: datos, física, puertos, cámara, interfaz y ventana de la ciudad en 5 tamaños de pantalla). Si alguna falla, **no se publica** el APK.

### 4.4.0 Los talleres de las ciudades necesitan sus materias ✅

Desde el 2026-12-20 una ciudad solo fabrica un producto elaborado (aceite, vino, telas, herramientas, pescado salado, bronce) si tiene sus materias en el mercado: cada unidad gasta una de cada materia de sus existencias. Si le falta alguna, deja de hacerlo hasta que se la lleves, y el Mercado lo dice en la fila («parado: falta lana»). Así, llevarle lana a Tiro también hace que tenga más telas para vender.

### 4.4.1.1 Asedios ✅

Desde el 2026-12-20, cada 30-45 minutos **jugando** **piratas** (o, de villa para arriba, a veces **trirremes griegas**) atacan una ciudad cualquiera. Solo cuenta el tiempo que estás jugando (con el juego cerrado o en segundo plano toda la partida está en pausa).

- **Aviso**: «¡Piratas van hacia Sidón!» con sus barcos y cuándo llegan (10 min). Sale también en los avisos del mar, en Noticias del mapa y con unas espadas cruzadas rojas sobre la ciudad en el mapa de la región.
- **Los barcos según el tamaño**: un pueblo, un lembos; una villa, un lembos y una hemiolia (o una trirreme griega); una ciudad, dos hemiolias (o dos trirremes); una metrópolis, una gran hemiolia y dos hemiolias (o tres trirremes).
- **Llegan y la sitian 8 min**: sus barcos esperan frente al puerto. Si navegas cerca aparecen y puedes ir a hundirlos (no se retiran por estar junto al puerto). Si los hundes todos, la ciudad resiste.
- **Si no**, al acabar se mide la defensa de la ciudad (sus soldados, las armas del arsenal y las murallas, la torre y la guarnición, por lo lleno que esté el granero; con el granero vacío vale la mitad) contra los barcos que quedan, con algo de suerte. La pestaña Defensa enseña las dos fuerzas.
- **Si resiste**: gasta un 30 % de lo que le llevaste y te da hasta +20 de influencia según tu parte del arsenal y del granero, más +5 por cada barco que hundiste.
- **Si cae**: saquean su mercado (existencias a cero), tu almacén allí (queda vacío), lo tuyo del arsenal y del granero, y baja un tamaño (un pueblo no baja). Se dibuja más pequeña.

### 4.4.1.2 Escoltar a un mercante ✅

Desde el 2026-12-20, en la pestaña Misiones de cada ciudad hay un **mercante que busca escolta** hasta otra ciudad a 15 km o más (uno por turno de 15 min).

- **Aceptarla**: el mercante espera en el puerto y **zarpa contigo** (o a los 3 min, si no zarpas antes). Navega **solo**, por su camino rodeando la costa, más despacio que tu barco. Se ve en el mar, en el minimapa (punto verde) y en el mapa de la región (círculo verde con una «M»), y sale en los avisos del mar.
- **Piratas**: entre el 30 % y el 70 % del camino le salen al paso (un lembos en los viajes cortos, una hemiolia en los medianos, una hemiolia y un lembos en los largos). Si estás a menos de 12 km, el mercante se para («¡Atacan al mercante!») y tienes que hundirlos o ahuyentarlos; él no dispara. Si no estás cerca, lo capturan.
- **Llega**: premio (150 + 8 por km) y +6 de influencia en la ciudad de salida y +3 en la de llegada.
- **Lo pierdes** (capturado, hundido —tiene 60 de casco— o abordado): debes la mitad de su carga (400 + 12 por km, a medias) y pierdes 8 de influencia en la ciudad de salida.
- Solo una escolta a la vez.

### 4.4.2 Palacio: las cartas del rey y la prisión ✅

Pestaña **Palacio** de la ciudad (2026-12-20), entre Misiones y Bajos fondos. Cada ciudad tiene su rey: Azemilco en Tiro, Abdastarto en Sidón, Baalshilem en Berito, Eshmunazar en Sarepta, Hiram en Aczib e Itobaal en Aco.

- **El rey solo te recibe con influencia 100** en su ciudad; antes, la pestaña enseña cuánta te falta.
- **Cartas selladas** para el rey de otra ciudad, con poco tiempo. Cada carta entregada sube tu **favor** con ese rey (Desconocido → Mensajero → Hombre de confianza → Amigo del rey → Consejero → Embajador), y la siguiente es más lejana, más difícil y mejor pagada:

| Favor | Destino | Te persiguen | Premio | Prisión si fallas |
|---|---|---|---|---|
| Desconocido | la ciudad más cercana | un lembos | 300 | 10 min |
| Mensajero | hasta 70 km | una hemiolia | 600 | 10 min |
| Hombre de confianza | la más lejana | una **trirreme griega** | 1.000 | 20 min |
| Amigo del rey | la más lejana | una trirreme (hasta los dientes) y una hemiolia | 1.600 | 30 min |
| Consejero / Embajador | la más lejana | una trirreme y una gran hemiolia (hasta los dientes) | 2.200 | 30 min |

- La carta va en tu bodega, **no ocupa sitio**, no se vende ni se descarga y la tienes que llevar tú (el capitán no puede). Solo una a la vez.
- **Te persiguen**: al zarpar con la carta salen a por ti barcos que la quieren; no te pierden de vista ni se retiran junto a otros puertos, solo junto al **puerto de destino**. Si te abordan y pierdes, o te rindes, **se llevan la carta**.
- **Trirreme griega**: barco nuevo, solo de estas persecuciones: casco negro con franja roja, vela blanca, 40 remos y espolón de bronce; la más rápida (74 u/s) y embiste fuerte (30).
- **Si fallas** (plazo o carta robada) el rey se enfada: pierdes un nivel de favor y 25 de influencia en su ciudad, y vas **a prisión enseguida, estés donde estés** (en el puerto más cercano).
- **En prisión** no puedes zarpar ni comprar, vender, aceptar encargos ni contrabando; tus capitanes en ruta siguen comerciando. En los Bajos fondos puedes **sobornar al carcelero** (15 monedas por minuto que te queda): sale bien 6 de cada 10 veces; si sale mal, pierdes las monedas y la condena crece la mitad. Se puede intentar cada 5 min.
- De **Embajador**, el rey te da un 5 % mejor precio en su mercado.

## 12. Planificado 📋

- Barcos de otras facciones (la trirreme griega ya sale persiguiendo las cartas del rey; falta el barco egipcio).
- Chipre, Egipto y Grecia en el mapa.
- Que la influencia permita construir más o desbloquee encargos mejores.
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
| 2026-12-08 | Solo ciudades con puerto (se quita Ushu). Mercancías revisadas: telas, cerámica sin receta, pescado salado, carne y cuero, sal y frutas; se quitan vidrio, joyas, marfil, arena y verduras. Mapa de la región con las ciudades dibujadas y sus mercancías. Cámara siempre fija en el barco. Pruebas automáticas antes de publicar el APK |
| 2026-12-08 | Nombre y mercancías de cada ciudad junto a su muelle (se leen bien al atracar). Muelle sólido. Mapa de la región con leyenda de flechas y mercancías y el título dentro del mapa |
| 2026-12-08 | Código reorganizado en carpetas (proyecto real). Ventana de la ciudad al atracar: pestañas Puerto (bodega, marineros y armamento) y Mercado (comprar lo que produce, vender lo que necesita, precios que cambian); Ciudad y Misiones, próximamente. Monedas, días y partida guardada. Máximo 20 marineros |
| 2026-12-08 | Ventana de la ciudad, fase 2: almacén propio en cada ciudad y edificios que producen para ti (materias primas y talleres que gastan materias de tu almacén); pestaña Almacén para cargar y descargar el barco |
| 2026-12-08 | Ventana de la ciudad, fase 3: misiones (llevar lo que la ciudad necesita o transportar su carga a otra ciudad) e influencia en cada ciudad, que mejora los precios |
| 2026-12-09 | Arreglo: la etiqueta de la ciudad ya no sigue al barco al atracar; queda fija junto al muelle |
| 2026-12-09 | Pantalla completa en el móvil: se ocultan la hora, la cobertura, la batería y la barra de navegación (aparecen un momento deslizando desde un borde); el juego ocupa también la zona de la cámara frontal. El mapa de la región y la ventana de la ciudad aprovechan la parte de arriba |
| 2026-12-09 | El nombre de la ciudad, solo y fijo junto al puerto; sus recursos, bajo el aviso del puerto mientras dura. El mapa de la región y la leyenda se adaptan a la pantalla |
| 2026-12-09 | Sin botón «Mapa» (se abre tocando el minimapa). Mapa de la región al 70 % y leyenda al 30 % como mucho. El aviso del puerto pasa a ser un rótulo de pergamino con marco de trenza fenicia dorada sobre púrpura |
| 2026-12-09 | Nueva mercancía **púrpura** (el tinte de múrice) y telas ← lana + púrpura. La partida empieza atracada en Tiro (antes el barco quedaba atrapado). Mapa a pantalla completa sin leyenda. Ficha de la ciudad en dos columnas con tamaño, influencia, edificios y almacén. Letra alef delante del nombre de las ciudades |
| 2026-12-09 | **Tiempo real, sin fecha**: el juego no tiene fin. Mercados que se recuperan en 15 min, edificios que producen por hora (se pagan en ~4 h) también con el juego cerrado hasta llenar el almacén, sueldos solo jugando y misiones de 10-40 min; aviso «Mientras no estabas». **Panel desplegable de misiones** bajo el zoom. Brújula más pequeña. Mapa sin título. El nombre de la ciudad es solo un nombre: para entrar, el botón «Entrar en …» |
| 2026-12-09 | **Tu casa comercial**: perfil del jugador a la izquierda del mapa de la región con monedas, producción y gastos por hora, tu barco, tus almacenes y edificios y tus misiones. Ánfora en las ciudades donde tienes almacén |
| 2026-12-09 | Revisión del código (sin cambios visibles): arreglos de robustez (partida guardada comprobada, el tiempo cuenta también con la app en segundo plano, pellizco, minimapa al girar la pantalla), menos cálculo por fotograma (menos batería), números del juego en un solo fichero y mapa del código en `docs/arquitectura.md` |
| 2026-12-10 | El aviso del puerto y el botón Atracar salen más cerca (~3 km en lugar de ~5 km). Al atracar, el barco bordea la costa en vez de atravesar la tierra |
| 2026-12-10 | **Remar**: botón pulsador (una palada por toque) con la vela arriada; un remo por marinero (siempre par) y velocidad a remo de ~2,6 a ~3,5 nudos según los remeros, inspirada en los *hippoi* fenicios. Iconos dibujados nuevos: remar (casco de *hippos*), vela cuadra izada / recogida, ancla de piedra fenicia para atracar y casco con flecha para zarpar |
| 2026-12-10 | **Misiones de transporte**: la carga va bloqueada (candado) y, si falla, queda una deuda de 2 × su precio base (monedas en negativo). Copia de seguridad de la partida y aviso si no se puede guardar. Revisión del código con análisis tipo SonarQube: seguridad (dependencias, CSP, permisos de GitHub, el APK ya no lleva el acceso de pruebas), funciones complejas partidas, formato automático, tipos comprobados y pruebas de mutación. Al despedir marineros, las armas que sobran se revenden |
| 2026-12-10 | **Remar a ritmo**: cuanto más deprisa se toca «Remar», más rápido va el barco (×0,6 a ×1,4) y remando gira mucho mejor (~32°/s, sin deriva). Iconos nuevos, generales de barco antiguo: noray con el cabo enrollado para atracar, cabo desenrollándose para zarpar y ancla clásica en el aviso del puerto y en el mapa |
| 2026-12-10 | **Remeros que se cansan** (barra oliva → óxido en el botón Remar; agotados reman a la mitad). Más diferencia según los marineros (8 remando rápido no alcanzan a 20 a ritmo normal). Con la vela izada se gira peor que a remo. Arreglo: la vela, Atracar/Zarpar, Entrar y el zoom funcionan con otro dedo en el joystick |
| 2026-12-10 | Cansancio más lento (la barra baja cada ~10 paladas rápidas), **descanso activo** (a ritmo normal o lento se recuperan remando) y con la barra vacía los remeros dejan de remar hasta recuperar el 30 % |
| 2026-12-14 | Más música (piezas del mar, del puerto, de la ciudad, de la taberna y de la batalla), el bullicio de la ciudad, los personajes hablan en voz alta, el préstamo solo se devuelve donde se pidió y el arma se llama «Arcos» (su munición, «Flechas» y «Flechas de fuego») |
| 2026-12-14 | Mapa de la región ordenado (columna de iconos, panel plegable, monedas y ganancias por hora, Ajustes, tocar tu barco para ir a él) y voz de los personajes también en el APK |
| 2026-12-14 | Revisión del código (reglas más estrictas, código repetido fuera, más pruebas); en el mapa, la etiqueta de la ciudad abre su ficha aunque tu barco esté allí, y el préstamo se ve en el resumen |
| 2026-12-14 | Sin botones de sonido ni de zoom en el mar (zoom con los dedos, sonido en Ajustes); parado en un arrecife o un bajo no se daña; el barco se ve más roto cuanto más dañado está; con el casco a 0 se hunde (ardiendo si es por el fuego) y puedes pagar un rescate para salvar a tu tripulación |
| 2026-12-14 | **Vela arreglada** (gira la mitad del ángulo del viento, sin saltos), **noticias de la costa** que mueven los precios, **rumores de piratas** en la taberna (zona roja en el mapa; allí, más piratas y más fuertes) y **música y sonido** (música alegre según mar, puerto o batalla; olas, gaviotas, remos, flechas, espadas, espolón y fuego) |
| 2026-12-14 | **Piratas armados**: mal armados, armados o armados hasta los dientes; cuanto mejor armados, más fuertes en el abordaje y más botín; se ve en su rótulo y un marinero tuyo lo grita al avistarlos |
| 2026-12-15 | **Tu flota** (entrega 1): comprar hasta 5 barcos en el Astillero, fichas para cambiar de barco, cada barco con su tripulación, carga y casco; los demás se quedan atracados o fondeados y se ven en el mar y en los mapas |
| 2026-12-15 | **Amarres por puerto**: 2 amarres para tus barcos en cada puerto («Puerto lleno» si están ocupados); se amplía en la pestaña Ciudad a 4 (muelle alargado) y a 5 (dársena propia) |
| 2026-12-15 | **Navegar en grupo**: los barcos con capitán te siguen en cuña, zarpan y atracan contigo y se defienden solos de los piratas |
| 2026-12-15 | **Rutas comerciales**: los capitanes recorren de 2 a 4 ciudades en bucle con tus órdenes (descargar, vender, cargar, comprar), con reserva mínima y límite por parada, también con el juego cerrado |
| 2026-12-18 | Mejoras: los barcos nuevos se construyen siempre como gaulo pequeño (1.500 monedas + madera, herramientas y telas) y se amplían luego; ampliar el puerto pide herramientas; sin número en el icono de Barcos; «Toca una ciudad…» dentro del mapa; pestaña Ciudad en dos columnas; icono de troncos para la madera; etiqueta de noticias corta en el Mercado |
| 2026-12-19 | Arreglo: «Toca una ciudad para ver su ficha» ya no tapa las ciudades del sur en el mapa de la región (va en una franja bajo el mapa) |
| 2026-12-19 | **Avisos en la pantalla del mar**: desplegable a la izquierda, bajo la barra del casco, con tus misiones y las noticias de la costa; cada línea abre su sección del mapa |
| 2026-12-19 | Refactorización (el juego se ve y funciona igual): código más fácil de leer y cambiar; arreglado un fallo de la flota (lo que se pedía para un barco hundido le pasaba al tuyo) |
| 2026-12-20 | **Las ciudades crecen**: empiezan siendo pueblos (solo lo básico; Tiro y Sidón no producen nada) y pasan a villa, ciudad y metrópolis con lo que les vendes de lo que necesitan; con cada tamaño producen y necesitan más cosas y se dibujan más grandes. El **bronce** (con el cobre de Berito) sustituye a la plata |
| 2026-12-20 | En la pestaña Ciudad, los edificios de lo que la ciudad producirá al crecer salen desactivados, con un candado y el tamaño que le falta |
| 2026-12-20 | **Pestaña Defensa**: armero (metal y madera o cuero → armas de la ciudad), granero (comida para los asedios) y murallas, torre y guarnición; cuanto más grande la ciudad, más necesita |
| 2026-12-13 | **Batallas 1**: aviso «¡Van a embestir!» con flecha (de proa o de popa solo te rozan), romper los remos pasando pegado a su costado, «¡Cortad los cabos!» al engancharte, órdenes en el abordaje (defender la carga, al ataque o rendirse) y «Agua» para apagar el fuego, que crece si no lo apagas |
| 2026-12-13 | Vino y aceite con comprador (Tiro, Sidón y Berito) y comprobación de que todo lo que se produce se necesita en otra ciudad; el forro de plomo pide 10 herramientas; el nombre del barco bajo su icono y la barra del casco como botón con el resumen del barco (bodega, armamento y defensas); con la vela izada se recogen los remos |
| 2026-12-13 | Espadas para el abordaje, «Flechas» (antes Arcos) con las flechas de fuego al lado; contrabando de armas, fardos sin marcar y pasajeros; moral por encima de 100 (entusiasmados); la influencia mejora misiones, edificios y precios; las ciudades grandes necesitan más; comprar al almacén; barra del casco junto a Reparar; sin 8 marineros no se zarpa; lista de la bodega encima de las casillas; fallo arreglado: la carga de un contrabando que fallaba se quedaba para siempre en la bodega |
| 2026-12-14 | **Las flechas se gastan**: cada andanada usa una flecha por arco; se compran por haces de 50 en el Astillero (25 monedas, ocupan ½ de bodega) y se pierden con la carga. Los piratas también llevan un número limitado y, cuando se les acaban, se lanzan al abordaje. Barra de vida más estrecha y larga para que quepa el nombre del barco |
| 2026-12-13 | La barra de vida ya no se sale de su recuadro con un nombre de barco largo; los botones de abajo (Atracar, Entrar, Zarpar, Remar e Izar vela) miden todos lo mismo |
| 2026-12-13 | **Información en un solo sitio**: la barra del casco, más pequeña y sin ser botón; fuera el resumen del barco y el panel de misiones de la pantalla del mar (las misiones están en el mapa); en el mapa, **«Ver barco»** abre una ficha con el barco navegando o atracado (escena animada), su carga, armamento y defensas, y «Entrar en …» si está atracado; botones de la pantalla del mar más pequeños |
| 2026-12-13 | **Rendimiento y usabilidad**: panel de fps (tres toques en la brújula), resolución que se adapta sola si el juego va lento, menos tirones (el dibujo de los barcos, unas 4 veces más rápido), prueba de rendimiento en GitHub, botones de al menos 44 px, letra de al menos 11 px y guion para probar el juego con jugadores |
| 2026-12-13 | Revisión del código y buenas prácticas (el juego funciona y se ve igual): 3 fallos arreglados (orden de abordaje olvidada al hundir al pirata, dos abordajes a la vez y viaje del capitán con menos de 8 marineros), pruebas exploratorias de las batallas, pruebas de números exactos del mercado y las misiones, funciones más sencillas y comprobación de tipos de todo el código |
| 2026-12-13 | Refactorización del código (el juego funciona igual): menos código repetido, números de los piratas en un solo sitio, bucle principal más claro y más comprobaciones automáticas |
| 2026-12-13 | **Piratas (segunda entrega)**: se lanzan a por ti, las hemiolias te embisten con el espolón y todos te abordan con garfios; en el abordaje cuentan tus marineros, lanzas, escudos y capitán; si pierdes se llevan toda la carga, si ganas huyen y dejan la mitad del botín |
| 2026-12-13 | **Piratas (primera entrega)**: lembos, hemiolia y gran hemiolia según el tamaño de tu barco; te ven, te persiguen y disparan (matan marineros; fuego que incendia); botones redondos de Flechas, Fuego y Lanzas con su recarga; los barcos arden; botín al hundirlos; si te hunden vuelves a Tiro con el gaulo pequeño. Las flechas de fuego se cuentan una a una (se compran por cajas de 20) |
| 2026-12-12 | **Tu barco**: cuatro tamaños (gaulo pequeño, gaulo, gaulo grande y gran gaulo) con más marineros, bodega y largo, que se amplían en el Astillero con monedas y madera; nombre del barco; defensas de la época (escudos en la borda, pieles mojadas y forro de plomo) y flechas de fuego. La partida empieza con el gaulo pequeño. Época del juego: hacia el 350-333 a.C. |
| 2026-12-12 | **Pestañas de la ciudad ordenadas por su función**: Muelle (cargar y descargar, con tu almacén), Astillero (antes Dársena: casco, reparación y armamento), Tripulación (nueva: marineros, capitán y paga), Mercado, Ciudad, Misiones y Bajos fondos; cada una dice para qué sirve. La pestaña Almacén se integra en el Muelle |
| 2026-12-11 | **Espacio, motín y bajos fondos**: cada mercancía ocupa según su tamaño (bodega 60, almacén 150); con 8 marineros y la moral media por debajo de 10 se amotinan al llegar a puerto y se lo llevan todo (si no hay nada, se empieza de cero); nueva pestaña **Bajos fondos** con prestamista, perista, contrabando y rondas de vino y dados |
| 2026-12-11 | Remar mucho baja la moral; los marineros dicen frases con gracia y carácter; botón de la vela en pergamino (antes parecía apagado) |
| 2026-12-11 | Moral sin capitán hasta 100 (un capitán poco experto la baja poco a poco a su tope); con moral 0 el marinero se va (nunca menos de 8); el capitán solo acepta misiones con toda la carga en el barco o en el almacén; durante el viaje el barco se ve en los mapas por su ruta |
| 2026-12-11 | Revisión del código: funciones más cortas, normas de tamaño vigiladas por ESLint y más pruebas de números exactos (tripulación, capitán y viajes). Arreglo: valores raros como «toString» ya no se aceptan como paga, arma o mercancía |
| 2026-12-11 | Arreglo: con el barco de viaje, la ciudad ya no enseña su carga |
| 2026-12-11 | **Misiones con el capitán**: se le pide una misión y se lleva el barco hasta el destino; acepta más tipos de misión cuanta más experiencia tiene, puede fallar y el barco queda atracado en el destino |
| 2026-12-11 | Con capitán el casco se daña menos (aprendiz −15 %, veterano −30 %, maestro −50 %) |
| 2026-12-11 | **Tripulación en la Dársena**: la cara y el ánimo de cada marinero, con su moral y por qué está así; la moral depende del tiempo seguido en el mar, de la paga (baja, normal o generosa) y del capitán, que se elige entre 3 candidatos según su experiencia; con la moral baja reman más despacio y al atracar los furiosos pueden desertar. Contratar y despedir pasa de Puerto a la Dársena |
| 2026-12-11 | **Casco y obstáculos**: barra de vida del casco; daños al chocar o rozar la orilla; rocas, arrecifes, islotes y bajos de arena (donde se encalla y se avanza despacio dañándose); un casco dañado va más lento; naufragio (pierdes la carga y te rescatan en el puerto más cercano); pestaña **Dársena** para reparar con madera y monedas |
| 2026-12-20 | **Palacio: cartas del rey**: con influencia 100 el rey te da cartas selladas cada vez más difíciles y mejor pagadas; te persiguen piratas y **trirremes griegas**; si fallas, pierdes su favor e influencia y vas a prisión (se puede sobornar al carcelero) |
| 2026-12-20 | **Asedios**: piratas o trirremes griegas atacan una ciudad cada 30-45 min; aviso 10 min antes, sus barcos frente al puerto 8 min para hundirlos; resiste o cae según su defensa (si resiste, influencia; si cae, pierde su mercado, tu almacén y un tamaño) |
| 2026-12-20 | **Biblos y Dor** en el mapa (de Biblos a Dor, 112 × 200 km); las ciudades **dejan de fabricar** un producto si les faltan sus materias; **escoltar a un mercante** hasta otra ciudad defendiéndolo de los piratas |
| 2026-12-26 | **Exportar e importar la partida** en Ajustes, para cambiar de móvil o reinstalar el juego sin perderla |
| 2026-12-26 | Arreglos: la **corriente** te deja pegado al islote, pero ya no te mete dentro, y a un pirata al que ya has vencido **no se le puede abordar otra vez** para sacarle más botín |
| 2027-01-01 | **Reparto nuevo de las mercancías**: cada ciudad vende de 2 a 4 cosas al empezar y de 4 a 6 como metrópolis (Sidón ya no lo produce todo), todo a 55 km o menos. Los **piratas navegan con el viento** (a vela o a remo) y ya no acaban en tierra; el cartel del **mercante** se ve encima de tu barco; los **encargos** solo piden lo que ya vende otra ciudad; el **ojo de la proa** se ve en todos los rumbos. Arreglos: el panel de «¡Cortad los cabos!» se quedaba en la pantalla y el dibujo del Astillero no se actualizaba al reparar |
| 2026-12-29 | **Tu nombre y tu facción**: la primera partida empieza eligiendo el nombre del mercader y la facción (solo fenicios; griegos y egipcios, próximamente); «Casa de …» en el mapa; el nombre no se cambia después |
| 2026-12-27 | Arreglos: **rutas** con órdenes que una ciudad ya no compra o no vende (el capitán avisa y la ventana de la ruta dice cuál), el **riesgo** de cada contrabando en Misiones y partidas importadas con datos imposibles que congelaban el juego |
| 2026-12-27 | Las ciudades crecen con **dos cosas básicas** desde el principio: Biblos y Aczib necesitan sal, y Aco y Dor lana |
| 2026-12-26 | **Todo cerca**: cada ciudad tiene lo que necesita a 55 km o menos (madera en Dor, trigo en Sidón y Biblos, herramientas en Aco, lana y hierro en Berito) y todas pueden crecer siendo pueblos; **icono del juego**: un gaulo delante de un sol que es un siclo de plata con un delfín |
| 2026-12-26 | Cuanto más dañado el barco, más lento; los piratas ya no pasan por encima de los puertos ni de tu barco; botón **«Abordar»** para atacarlos con espadas; los **transportes** van a una ciudad que necesita la carga y la hacen crecer; **ciudades de tamaños distintos** al empezar y crecer cuesta un 40 % menos; **corrientes traicioneras** alrededor de islotes |
| 2026-12-25 | Revisión del código: arreglos (reloj del móvil atrasado, nombres de barco con comillas, botones que no respondían tras tocar la vela) y **los demás barcos notan y esquivan tormentas y remolinos** |
| 2026-12-24 | **Viajes más cortos** (barcos ×1,6), islotes mar adentro, **tormentas** y **remolinos**; arreglo del toque que pulsaba un botón de la ciudad al entrar |
| 2026-12-24 | Tutorial: navegando y atracado la tarjeta es pequeña y no tapa el barco |
| 2026-12-24 | **Pausa con el juego cerrado**: al cerrar el juego o dejarlo en segundo plano el tiempo de la partida se para (no se pierden misiones; tampoco producen los edificios mientras no juegas) |
| 2026-12-23 | **Tutorial de la primera partida** (navegación, comercio, misiones y edificios con un primer viaje guiado de Tiro a Sarepta), **«Saltar tutorial»**, «Repetir tutorial» en Ajustes y consejos sueltos la primera vez que pasa algo |
| 2026-12-23 | **Registro** de la partida en Ajustes, protección contra el **doble toque** al aceptar misiones y la carga bloqueada dice de qué encargo es («🔒5 del encargo de Aco · 10 huecos») |
| 2026-12-23 | El mapa de la región **se arrastra con el dedo en cualquier dirección**, los avisos van en un **botón debajo del minimapa** y Ajustes enseña la **versión** |
| 2026-12-21 | **Mapa de la región que se desliza** con el dedo, **minimapa que sigue al barco** (más grande), avisos debajo de las fichas de la flota, iconos nuevos del cobre y del arsenal, **asedios solo con el tiempo jugado** y, con viento fuerte de proa, **remar es más rápido que la vela** |
