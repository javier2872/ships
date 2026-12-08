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
| **Escenario** | Mapa del Mediterráneo con las grandes ciudades comerciales de fenicios, griegos, egipcios y otras civilizaciones de la época |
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

## 4. Navegación ✅

### 4.1 Timón
- El jugador marca el **rumbo** con el joystick (o con las flechas o WASD). El barco gira poco a poco hacia ese rumbo y lo mantiene al soltar.
- El barco gira mejor cuanto más rápido va.
- **Sin nadie al timón**: si no se toca el control durante 3 segundos y la vela está izada, el barco se deja llevar por el viento. Va girando hasta tener el viento por la popa y la deriva aumenta. Al volver a usar el joystick, manda el jugador. Con la vela arriada no gira solo.

### 4.2 Velocidad según el viento
- La velocidad depende del ángulo entre el viento y la proa:
  - **Viento a favor (de popa)**: más rápido. Con el viento máximo, **el doble** de la velocidad normal.
  - **Viento de través (de lado)**: velocidad normal.
  - **Viento en contra (de proa)**: más lento. Con el viento máximo, **el barco se para**.
- El barco **nunca acelera ni frena de golpe**: tarda unos segundos en ganar o perder velocidad, como un barco real.
- Con viento de costado el barco **deriva** un poco de lado.

### 4.3 Vela
- **Izar o arriar** con el botón grande de abajo a la derecha (o con Espacio). La vela se recoge y se despliega poco a poco.
- **Con la vela izada**, la verga gira sobre el mástil para recibir el viento lo mejor posible (hasta ±60°, el límite de una vela cuadrada) y la vela:
  - se **hincha** hacia donde sopla el viento, más cuanto más fuerte sopla;
  - **cuelga** con calma;
  - **flamea** (ondea sin llenarse) con el viento en contra.
- **Con la vela arriada**, el barco **se queda quieto**. Solo con viento fuerte o temporal deriva muy despacio en la dirección del viento, hasta **0,1 nudos** como máximo.

### 4.4 Remos ✅
- Con la vela arriada el barco **vira a remo**, en el sitio y sin avanzar.
- Al girar, los remeros se ponen a remar: la banda exterior del giro **rema** hacia delante y la interior **cía** (rema hacia atrás), como se hacía para virar.
- Cada remo hace su palada completa: entra en el agua, empuja, sale y vuelve por el aire. Las palas **salpican** al entrar.
- Al terminar el giro, los remos vuelven a quedarse quietos.

### 4.5 Comportamiento del barco en el mar
- **Escora** (se inclina) con el viento de través.
- **Cabecea** con el viento de proa.
- **Sube y baja** con el oleaje, más cuanto más fuerte es el viento.
- **Ola de proa** y **estela** más largas cuanto más rápido va.
- El casco se ve **dentro del agua**: la parte sumergida se transparenta, hay espuma en la línea de flotación y los remos salpican.

## 5. Viento ✅

- **Al azar**: cada partida empieza con un viento distinto.
- **Distinto en cada zona del mar**: el mar está dividido de forma natural en grandes zonas de viento con fuerza y dirección propias. **Al alejarse de la posición inicial el viento cambia poco a poco**; si te quedas en la misma zona, apenas cambia.
- **Cambia muy despacio con el tiempo**: la dirección rola lentamente y la fuerza sube o baja en ciclos de varios minutos.
- **Rachas**: encima del viento de la zona hay rachas pequeñas y suaves que se desplazan con el viento.
- **Fuerzas**: de calma a temporal. Con temporal en contra el barco se para; con temporal a favor va al doble.

## 6. El mar ✅

- **Olas** cuyas crestas van perpendiculares al viento local y se mueven en la dirección del viento. Con más viento, más grandes, más rápidas y con **borreguitos** (espuma blanca).
- **Color del agua**: más oscura donde sopla fuerte y más clara en calma, así se ven las zonas de viento.
- **Líneas de viento** sobre el agua cuando sopla con fuerza.
- **Islas** con playa, bajíos y vegetación. El barco no puede atravesarlas.

## 7. Interfaz (móvil, horizontal) ✅

| Zona de la pantalla | Elemento |
|---|---|
| Arriba izquierda | **Brújula**: silueta de **tu barco** apuntando hacia su rumbo y **flecha del viento** que indica hacia dónde sopla donde está el barco (más grande y más roja cuanto más fuerte). Debajo, la **velocidad real en nudos** |
| Arriba derecha | **Minimapa** con el viento de todo el mar, las islas, el barco y la zona que estás viendo. Al tocarlo, la cámara va allí |
| Derecha, bajo el minimapa | **Centrar** la cámara en el barco y **zoom** (− / +) |
| Abajo izquierda | **Joystick** para el rumbo |
| Abajo derecha | Botón grande **Arriar / Izar vela** |

## 8. Cámara ✅

- Sigue al barco mirando un poco por delante de la proa.
- **Arrastrar el mar** con el dedo mueve la vista para mirar alrededor. Vuelve sola al barco a los 4 segundos o al pulsar «Centrar».
- **Zoom** pellizcando con dos dedos, con la rueda del ratón o con los botones.

## 9. Controles

| Acción | Móvil | Ordenador |
|---|---|---|
| Rumbo | Joystick | Flechas / WASD |
| Arriar / izar vela | Botón abajo a la derecha | Espacio |
| Mirar alrededor | Arrastrar el mar | Arrastrar con el ratón |
| Zoom | Pellizcar o botones − / + | Rueda o botones |
| Centrar cámara | Botón «Centrar» | C |
| Ir a una zona | Tocar el minimapa | Clic en el minimapa |

## 10. Probar en el móvil ✅

- Cada versión subida a GitHub genera automáticamente un **APK de Android** en unos 5 minutos.
- Descarga: **https://github.com/javier2872/ships/releases/latest** → `ships.apk`. La primera vez hay que permitir instalar apps de orígenes desconocidos.
- Las nuevas versiones se instalan encima de la anterior.
- La app se abre en horizontal y a pantalla completa.

## 11. Planificado 📋

- Barcos de otras facciones (trirreme griega, barco egipcio, pirata).
- Mapa real del Mediterráneo con las ciudades comerciales de cada civilización.
- Elección de rol (mercante, pirata o soldado) y su jugabilidad: comercio, abordajes, escoltas y combate.
- Elección del motor definitivo y publicación en Google Play y App Store (de momento hay APK de pruebas para Android).

## 12. Historial de versiones

| Fecha | Cambios |
|---|---|
| 2026-12-08 | Barco fenicio en 16 direcciones con cámara estilo Patrician y casco dentro del agua |
| 2026-12-08 | Viento por zonas, brújula, velocidad ×0..×2 con inercia, vela dinámica, olas y balanceo según el viento, mar con islas, cámara libre, zoom y minimapa |
| 2026-12-08 | Viento estable en el tiempo y ligado a zonas, barco a la deriva sin timón, brújula simplificada, nueva distribución de la interfaz |
| 2026-12-08 | Con la vela arriada el barco se queda quieto (solo deriva hasta 0,1 nudos con temporal); la brújula muestra la velocidad real |
| 2026-12-08 | Remos animados: con la vela arriada se vira a remo (una banda rema y la otra cía); la brújula muestra tu barco |
| 2026-12-08 | App Android: APK generado automáticamente en GitHub en cada versión |
