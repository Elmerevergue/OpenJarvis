---
name: Jarvis · Panel
description: Panel de control de un asistente personal, dibujado como un diagrama de metro nocturno.
colors:
  enamel: "#0b1230"
  enamel-2: "#111b42"
  rule: "#24325f"
  porcelain: "#f4f1ea"
  mist: "#aeb7d1"
  line-model: "#e21d2d"
  line-fast: "#1e5bff"
  line-pc: "#22b14c"
  line-pending: "#ffc20e"
  signal: "#c4141f"
typography:
  brand:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.14em"
  title:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: "0.08em"
  body:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  label:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.14em"
  figure:
    fontFamily: "Overpass, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.porcelain}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.porcelain}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  nav-tab-active:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.enamel}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  composer:
    backgroundColor: "{colors.enamel-2}"
    textColor: "{colors.porcelain}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
  node-card:
    backgroundColor: "{colors.enamel-2}"
    textColor: "{colors.porcelain}"
    rounded: "{rounded.lg}"
    padding: "20px"
  station:
    backgroundColor: "{colors.porcelain}"
    size: "20px"
    rounded: "{rounded.pill}"
---

# Design System: Jarvis · Panel

## Overview

El panel es un **diagrama de metro nocturno**: cada orden a Jarvis es un viaje visible. Bajo cada respuesta, un recorrido muestra por qué estaciones pasó (tu orden, el atajo o el modelo, las herramientas) y cuánto tardó. A la derecha, la red de dispositivos tiene el Servidor como intercambio central y las fases futuras como líneas punteadas en ámbar.

Es una superficie **Operate**: el usuario pide, aprueba y ajusta. Lo que más importa es que se pueda leer de un vistazo. La marca vive en los detalles del mundo: tintas de línea, estaciones y rótulos espaciados. Rechaza el chat genérico de IA con tarjetas de widgets, los degradados, el vidrio y el relieve falso.

Hay un solo usuario, en dos PCs y un celular. Un solo código responde de un ancho de 390 px a 1440 px.

## Colors

El fondo es esmalte azul medianoche. El texto es porcelana. Cuatro tintas de línea se usan solo por lo que significan.

### Primary
- **Esmalte** (`enamel`, #0b1230): el fondo de toda la app.
- **Porcelana** (`porcelain`, #f4f1ea): el texto principal, el relleno de las estaciones, la pestaña activa, la selección y el foco.

### Secondary
- **Esmalte 2** (`enamel-2`, #111b42): superficies elevadas por tono (fichas, caja de entrada, filas al pasar el cursor).
- **Filete** (`rule`, #24325f): divisores y bordes estructurales.
- **Niebla** (`mist`, #aeb7d1): rótulos, texto secundario y marcadores de posición.

### Tertiary: tintas de línea
- **Rojo modelo** (`line-model`, #e21d2d): todo lo que pasó por un LLM. También la avería (tachado y tramo roto).
- **Azul atajo** (`line-fast`, #1e5bff): el atajo sin modelo y la línea del Celular.
- **Verde PC** (`line-pc`, #22b14c): las herramientas de la PC, los medidores y "servicio normal".
- **Ámbar pendiente** (`line-pending`, #ffc20e): lo que viene (fases futuras, avisos pendientes, el tramo "En camino").
- **Señal** (`signal`, #c4141f): un escarlata más profundo, solo para el relleno de los botones principales, para que el texto porcelana pase 5:1.

### Named Rules
- **Una tinta, un significado.** Ninguna tinta se usa como decoración. El ámbar nunca marca selección ni foco, porque significa "próximamente".
- **El estado va en la forma, no solo en el color.** Sólido es activo, punteado es pendiente o roto, tachado es que falló o está suspendido.

## Typography

Una sola familia: **Overpass**, una letra de señalética vial, en pesos 400, 600 y 800. Las cifras van en números tabulares.

### Hierarchy
- **Marca** (`brand`): JARVIS, 20 px, 800, espaciado 0.14em.
- **Título** (`title`): nombre del nodo en mayúsculas, 18 px, 800, espaciado 0.08em.
- **Cuerpo** (`body`): las respuestas, 17 px, interlineado 1.65.
- **Rótulo** (`label`): 12 px, 600, mayúsculas, espaciado 0.14em, color niebla. Va en encabezados de sección, estaciones del mapa y pestañas.
- **Cifra** (`figure`): porcentajes de los medidores, 20 px, 600.

### Named Rules
- **El rótulo es la voz del mundo.** Todo lo que nombra una estación o una sección va en rótulo espaciado. El texto conversacional nunca va en mayúsculas.

## Layout

- **Escritorio (≥ 768 px):** barra superior de 64 px; debajo, dos columnas. A la izquierda va el chat (`minmax(0,1fr)`), con mensajes de ancho máximo 768 px y la caja de entrada abajo. A la derecha, un panel de 380–520 px con la red (290 px de alto) y la ficha del nodo seleccionado.
- **Celular (< 768 px):** la red pasa a ser una tira horizontal desplazable sobre el chat. La ficha del nodo sube como hoja inferior y la navegación va abajo, respetando `safe-area-inset`.
- **Estado vacío:** los ejemplos se alinean abajo, junto a la caja de entrada, cada uno con el recorrido que hará. Así la tesis del panel se ve antes de la primera orden.
- Ritmo de espaciado en múltiplos de 4 px. El chat usa 28 px entre turnos.

## Elevation & Depth

Plano por completo. La profundidad sale del tono (`enamel` → `enamel-2`) y de filetes finos (`rule`, porcelana al 25 %), nunca de sombras, brillos ni desenfoques. La única sombra es estructural: el doble aro del intercambio, dibujado con `box-shadow` sólido sin difuminado.

## Shapes

- Las estaciones son círculos. Las líneas tienen extremos redondeados y doblan solo a 45°.
- Botones y pestañas son píldoras (`rounded.pill`).
- Las fichas y la lista de ejemplos usan 12 px; la caja de entrada, 16 px; la hoja de celular, 16 px arriba.
- Los iconos son SVG de un solo trazo de 2 px, con extremos redondeados (flecha, cruz de estación cerrada, señal de aviso). No se usan glifos de la fuente.

## Components

### Buttons
- **Principal** ("Enviar", "Aprobar", "Guardar"): píldora con relleno `signal`, texto porcelana en rótulo y una flecha SVG cuando lleva a algo. Deshabilitado al 40 % de opacidad.
- **Secundario** ("Negar", "Borrar", "Silenciar"): píldora con borde porcelana y fondo transparente. "Silenciado" se muestra con borde ámbar y tachado.

### Cards / Containers
- **Ficha del nodo:** `enamel-2`, borde porcelana al 25 % y radio de 12 px. El encabezado es un tramo de la línea del nodo que llega a su estación, seguido del título. Si el nodo es de una fase futura, lleva la etiqueta "Fase N" punteada en ámbar.

### Inputs / Fields
- **Caja de entrada:** `enamel-2`, borde `rule` que pasa a `mist` con el foco y radio de 16 px. Enter envía y Shift+Enter hace un salto de línea. Sin servidor, muestra "El servidor no responde." con "Reintentar".
- **Controles deslizantes** (volumen y brillo): `range` nativo con `accent-color` verde PC. La orden se manda al soltar.

### Navigation
- **Escritorio:** pestañas píldora en la barra superior; la activa es porcelana con texto esmalte.
- **Celular:** barra inferior. La activa tiene una franja roja de 3 px arriba.
- **Píldora de servicio:** tiene tres estados. "Conectando…" lleva punteado niebla, "Servicio normal" un tramo verde y "Servicio suspendido" un tramo rojo discontinuo con el texto tachado.

### Recorrido (componente firma)
Va bajo cada respuesta (`RouteLine`). Tiene estaciones porcelana de 20 px con borde de 4 px de su tinta, tramos de 6 px de 40 px de largo (24 px en celular), las etiquetas debajo y la duración al final ("320 ms", "1,8 s").
- **Al llegar la respuesta:** se dibuja estación por estación con GSAP. Los tramos escalan desde la izquierda en 0.22 s y las estaciones aparecen con `expo.out`, con un escalonado de 0.16 s.
- **Mientras espera:** un tramo punteado ámbar que un tren porcelana recorre siempre hacia adelante.
- **Si falla:** tramo punteado rojo y una estación con cruz y la etiqueta tachada.
- Con `prefers-reduced-motion`, todo aparece sin animación.

### Red de dispositivos
SVG con trazos sin escala sobre posiciones en %.
- **El Servidor** es un intercambio de doble aro.
- **Esta PC y el Celular** son estaciones activas, cada una con su tinta.
- **Las fases futuras** (Voz, Raspberry Pi, ESP32) van punteadas en ámbar con "fase N".
- **La selección** es un aro porcelana exterior.
- **Las etiquetas** van del lado contrario a la línea.

## Do's and Don'ts

### Do:
- **Do** mostrar el recorrido de cada orden con sus tintas exactas.
- **Do** expresar el estado con forma (sólido, punteado, tachado) además del color.
- **Do** usar porcelana para la selección y el foco.
- **Do** animar con GSAP dentro de `useGSAP` con `scope` y `gsap.matchMedia()` para reducir movimiento.
- **Do** escribir los decimales con coma ("1,8 s", "10,4 GB") y la interfaz en español.

### Don't:
- **Don't** usar el ámbar para nada que no sea "pendiente" o "próximamente".
- **Don't** agregar sombras difusas, degradados, vidrio ni relieve.
- **Don't** usar glifos Unicode como iconos ni franjas laterales de color como acento.
- **Don't** afirmar una avería antes de la primera respuesta del servidor ("Conectando…", no "Suspendido").
- **Don't** mostrar datos personales en ejemplos, capturas ni textos fijos.
