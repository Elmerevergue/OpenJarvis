# Panel web de Jarvis — diseño

Fecha: 9 dic 2026 · Estado: aprobado para plan · Contexto de producto: `PRODUCT.md`

## Objetivo

Una interfaz web propia para hablarle a Jarvis y ver y controlar lo que maneja, que se vea bien en PC y en celular. Sustituye al chat de terminal como forma principal de uso y es la base visual de las fases siguientes (voz, Pi, ESP32, relés).

Éxito de la v1:
- Abrir `http://127.0.0.1:8000/` en la PC (o la URL de Tailscale en el celular), pedir algo y ver la respuesta con su recorrido en ~2 s (el atajo, menos de 1 s).
- Ver RAM, CPU, volumen y brillo en vivo y moverlos sin pasar por el modelo.
- Aprobar o negar las acciones que Jarvis deja pendientes.

## Alcance

**v1:** pantalla Panel y pantalla Ajustes.
**Fuera de la v1:** Historial de conversaciones, página Red completa, voz, nodos reales de Pi/ESP32, varios usuarios. La navegación de la v1 no los muestra; solo la red de dispositivos anuncia las fases futuras.

## Arquitectura

- App nueva en `web/` (React + Vite + TypeScript + Tailwind v4 + GSAP). No se modifica `frontend/` (el de OpenJarvis); de ahí solo se copian piezas útiles, por ejemplo el render de markdown.
- **Desarrollo:** `vite` en `127.0.0.1:5173` con proxy de `/v1` y `/health` hacia `127.0.0.1:8000`.
- **Producción:** `npm run build` genera `web/dist/`; `jarvis serve` lo sirve en `/` del mismo puerto 8000. Un solo origen: sin CORS y un solo `tailscale serve` para el celular.
- **Autenticación:** si existe `OPENJARVIS_API_KEY`, el servidor exige `Authorization: Bearer <llave>` en `/v1/*` (middleware existente; la UI y `/health` quedan abiertas). El panel guarda la llave en `localStorage` de ese navegador, la pide en Ajustes y la manda en cada llamada. Nunca se escribe en el repo.
- El servidor sigue escuchando solo en `127.0.0.1`. Nada de Funnel.

### Cambios en el servidor (Python)

1. **`GET /v1/pc/status`**: `{ ram: {percent, used_gb, total_gb}, cpu: {percent}, battery: {percent, plugged} | null, disk: {percent}, volume: {level, muted}, brightness: {level} | null }`. Usa las herramientas de `tools/os_control` directamente, sin agente ni modelo. Un campo que la máquina no tiene (batería, brillo en un monitor externo) va como `null`, no como error.
2. **`POST /v1/pc/volume`** `{level: 0-100}`, **`POST /v1/pc/mute`** `{muted: bool}`, **`POST /v1/pc/brightness`** `{level: 0-100}`: validan el rango (422 si está fuera) y devuelven el estado nuevo de ese control.
3. **Atajo en el chat del servidor:** `/v1/chat/completions` llama a `fastpath.run()` antes del agente (salvo si la petición trae imágenes). Si hay coincidencia, responde de inmediato con el formato normal de OpenAI más un campo extra `jarvis: {route: "fastpath", tool: "<nombre>"}`. En streaming manda el mismo contenido como un solo fragmento.
4. **Metadatos del recorrido:** las respuestas del agente agregan `jarvis: {route: "model", model: "<id>", tools: [{name, ok}], duration_ms}`. El panel usa peticiones no streaming: el camino del agente no emite eventos por herramienta mientras trabaja, así que el recorrido se anima al llegar la respuesta. En streaming, el último fragmento lleva el mismo campo `jarvis`.
5. **Servir el panel:** si existe `web/dist/index.html`, montar esos archivos estáticos en `/` (con fallback a `index.html` para rutas del cliente), sin tapar `/v1`, `/health` ni `/docs`. Si no existe, el servidor funciona igual que hoy.

Cada cambio lleva pruebas en `tests/server/` y es su propio commit.

## Mundo visual: diagrama de metro nocturno

Elegido en la ronda de decisión de impeccable (challenger `wayfinding-cartography-signage-midnight-transit-diagram`, seed `bb79ca74118d742a`). Referencias de calidad en `.impeccable/reference/` (locales, no van al repo).

- **Paleta:** fondo esmalte azul medianoche (~`#0B1230`), texto porcelana (~`#F4F1EA`), líneas de color con significado fijo:
  - **Roja:** el modelo (Gemini u Ollama).
  - **Azul:** el atajo, sin modelo.
  - **Verde:** herramientas que actúan sobre la PC.
  - **Ámbar:** pendiente de aprobación o "próximamente".
- **Tipografía:** Overpass, inspirada en la rotulación de señales de carretera, para todo: etiquetas en mayúsculas con tracking amplio, cuerpo en regular y números tabulares.
- **Estado por forma además de color:** activo = línea sólida; pendiente / próximamente = punteada; caído = tachada o cortada. Nunca solo color.
- **Controles:** botones, inputs, sliders y pestañas estándar de la web con el vocabulario del mundo (bordes finos porcelana, flechas →, primario en rojo). Nada de disfraces de tablero ni de terminal.

### Contrato de dirección

- **THESIS:** cada orden a Jarvis es un viaje visible: por qué estaciones pasó (atajo, modelo, herramientas) y cuánto tardó. Rechaza el chat genérico de IA con tarjetas de widgets.
- **OWN-WORLD:** esmalte azul medianoche, porcelana y cuatro tintas de línea; Overpass; estaciones como círculos porcelana con borde de línea; el intercambio (Servidor) como círculo doble.
- **STORY:** el usuario entiende de un vistazo qué hizo Jarvis y qué está conectado, cree que es rápido y suyo, y actúa: pide, aprueba, ajusta.
- **FIRST VIEWPORT (escritorio 1440×900):** barra superior con marca JARVIS, estado del servicio y modelo; columna izquierda ancha con el chat (mensajes y, bajo cada respuesta, su recorrido) y la caja de entrada abajo; columna derecha de ~520 px con la red de dispositivos y la ficha del nodo seleccionado. La acción principal es la caja de entrada.
- **FORM:** challenger competitivo elegido por el usuario sobre la dirección asignada; seed: `bb79ca74118d742a`.
- **Movimiento característico (GSAP):** al responder, el recorrido se dibuja estación por estación al llegar la respuesta; mientras espera, un tren recorre un tramo punteado y un punto recorre la línea; los medidores mueven su valor con una transición corta. Con `prefers-reduced-motion`, todo aparece sin animación.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Pantallas

### Panel

1. **Barra superior:** JARVIS; píldora de estado del servicio (`/health` cada 15 s): "Servicio normal" (verde, sólida) o "Servicio suspendido" (tachada); modelo activo (`/v1/info`); hora local.
2. **Chat (izquierda):**
   - Mensajes del usuario a la derecha; respuestas de Jarvis a la izquierda con markdown.
   - Bajo cada respuesta, su **recorrido**: `Tu orden → [Atajo | Gemini] → herramienta… → 1,8 s`, con el color de línea de cada tramo. Una herramienta que falló muestra su estación con ✕.
   - Mientras responde: un tramo punteado con un tren en camino.
   - Caja de entrada con Enter para enviar y Shift+Enter para nueva línea. El botón de micrófono no existe en la v1.
   - La conversación vive en memoria de la pestaña; recargar la borra (el Historial es posterior).
3. **Red de dispositivos (derecha):** diagrama SVG con el Servidor como intercambio central; Esta PC y Celular como estaciones activas; Voz (fase 2), Raspberry Pi (fase 3) y ESP32 (fase 5) punteadas en ámbar con su fase. Al tocar una estación se abre su ficha debajo del mapa.
4. **Ficha "Esta PC":** RAM, CPU, batería y disco (lectura cada 5 s mientras la pestaña está visible); sliders de volumen y brillo y botón de silenciar, que llaman a los endpoints nuevos y muestran el valor confirmado por el servidor.
5. **Avisos (aprobaciones):** `/v1/approvals/pending` cada 10 s; cada pendiente aparece como "aviso de servicio" ámbar arriba del chat con **Aprobar** y **Negar**, que llaman a `/approve` o `/deny`.

### Ajustes

- Llave de API: campo de contraseña, botón guardar y botón borrar; indica si la llave funciona (llamada de prueba a `/v1/info`).
- Modelo: muestra el actual y la lista de `/v1/models`; la v1 solo lo muestra, sin cambiarlo.

### Celular (menos de 768 px)

- Barra de navegación inferior: Panel y Ajustes.
- La red se vuelve una tira horizontal de estaciones arriba del chat; tocar una abre su ficha como hoja que sube desde abajo.
- El chat ocupa el resto; la caja de entrada queda fija abajo, sobre el teclado.

## Errores y estados

- **Servidor caído:** píldora tachada, caja de entrada deshabilitada con "Reintentar"; los medidores muestran "—".
- **401:** aviso "Falta la llave o no es válida" con enlace a Ajustes.
- **Falla una herramienta:** su estación con ✕ y el mensaje de error en la respuesta.
- **Error del modelo (por ejemplo 503 de Gemini):** respuesta marcada en rojo con el error y botón "Reintentar".
- **Sin datos:** sin aprobaciones, el bloque de avisos no aparece; el chat vacío muestra tres órdenes de ejemplo que se pueden tocar.

## Pruebas

- **Servidor:** pytest para `/v1/pc/*` (con las herramientas simuladas), el atajo en el chat y el montaje de `web/dist`.
- **Panel:** Vitest para construir el recorrido a partir de los metadatos `jarvis` de la respuesta, y para el cliente de la API (llave, 401, servidor caído).
- **Final:** revisión de impeccable con capturas de escritorio (1440×900) y celular (390×844), y su detector de patrones.

## Seguridad

- Sin datos personales ni de negocio en el código, ejemplos ni capturas que se suban.
- Los endpoints `/v1/pc/*` quedan detrás de la misma llave que el resto de `/v1`.
- `window_manager` sigue sin cerrar ventanas; las acciones peligrosas pasan por aprobaciones.
