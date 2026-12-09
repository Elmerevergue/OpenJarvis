# Proyecto Jarvis: documento de traspaso para Claude Code

> Actualizado: 9 de diciembre de 2026. Lee este archivo completo antes de tocar código.
> Si existe `docs/HANDOFF.private.md` (solo local, fuera del repo), léelo también: tiene el contexto personal y de negocio del dueño.

---

## 1. Forma de trabajo

- **Idioma:** español, siempre. Respuestas directas, sin relleno ni introducciones.
- **Nivel del dueño:** Python intermedio; su stack habitual es React + Vite + TS + Tailwind + Supabase + Vercel.
- **Tiempo:** pocas horas a la semana. Hay que priorizar avances pequeños y probables, no reescrituras.
- **Reglas de trabajo:**
  1. Avanza fase por fase. No empieces una fase sin cumplir el criterio de éxito de la anterior.
  2. Prueba cada módulo por separado antes de integrarlo.
  3. Haz commits pequeños y descriptivos, uno por módulo o herramienta.
  4. Antes de una decisión que no se pueda deshacer, pregunta.
  5. Al final de cada sesión, actualiza la sección 9 (estado) de este archivo.

---

## 2. Qué es el proyecto

Un asistente personal tipo J.A.R.V.I.S. que corre las 24 horas en casa, se controla por voz y desde el teléfono (Tailscale), y tiene "cuerpo" físico con sensores y botones.

**Base:** un fork de **OpenJarvis** (Stanford, Apache 2.0): https://github.com/open-jarvis/OpenJarvis
Ya trae agentes, memoria, herramientas, servidor HTTP, conectores (Gmail, Calendar), formato `SKILL.md` compatible con Claude y optimización con DSPy. **No reconstruyas eso.** Se le agregan herramientas propias.

**Decisión fija:** repos externos como `xiaozhi-esp32`, `arpy8/ESP32_Voice_Assistant` o Code Familiar sirven **solo de inspiración**. No se copian ni se agregan como dependencias.

**Fuera de alcance por ahora:** la pantalla LCD 1602. Se omite; el ESP32 trabaja sin pantalla.

---

## 3. Hardware disponible

| Equipo | Especificaciones | Rol en el sistema |
|---|---|---|
| **Laptop (pantalla dañada)** | i3 de 11.ª gen, 8 GB RAM, 256 GB, Windows, micrófono y bocinas integrados | **Cerebro.** OpenJarvis, LLM local, voz. Queda encendida sin monitor; para configurarla se conecta a una TV. |
| **Raspberry Pi 3 Model B v1.2** | 1 GB RAM, 4 núcleos a 1.2 GHz, WiFi de 2.4 GHz, BT 4.1, 40 GPIO | **Sistema nervioso.** Broker MQTT, puente del Arduino, watchdog de la laptop, lector de RSS. **No corre modelos de IA.** |
| **ESP32** | WiFi y BT integrados (más un módulo Bluetooth aparte) | **Nodo físico inalámbrico.** Sensores, botones (aprobar o rechazar) y relés por MQTT. |
| **Arduino Uno** | Sin red | **Nodo físico por cable.** Sensores y actuadores simples, por USB serial a la Pi. |
| **Protoboard y jumpers** | — | Prototipos. Todavía no hay cautín. |

**Restricciones importantes:**
- Windows se queda en la laptop porque tiene documentos de trabajo. **No formatear.** Una migración a Ubuntu es opcional y para después.
- Con 8 GB de RAM, el LLM y Whisper juntos van muy justos. Todo lo pesado se carga bajo demanda.
- La Pi 3 necesita una fuente de 5 V y 2.5 A de calidad. Si no, se reinicia sola.

---

## 4. Arquitectura

```
                 Teléfono (Tailscale, HTTPS privado)
                              │
                              ▼
┌──────────────────── LAPTOP (Windows) ────────────────────┐
│  OpenJarvis (servidor en 127.0.0.1 + tailscale serve)    │
│   ├─ LLM: Ollama, Qwen 2.5 3B Q4 (cambia a la API de     │
│   │        Claude si no alcanza; ver sección 7)          │
│   ├─ Voz: openWakeWord → Silero VAD → faster-whisper     │
│   │        → LLM → Piper es_MX                           │
│   ├─ Herramientas: os_control (hecho), mqtt_bridge,      │
│   │        rss_digest, open_target, docs, navegador...   │
│   └─ Receptor de hooks de Claude Code                    │
└──────────────────────────┬───────────────────────────────┘
                           │ MQTT (LAN o tailnet)
┌──────────────── RASPBERRY PI 3 (Pi OS Lite 64 bits) ──────┐
│  Mosquitto (broker) · watchdog · lector RSS · Tailscale   │
│  serial_bridge.py  ◄── USB ──►  Arduino Uno               │
└──────────────────────────┬────────────────────────────────┘
                           │ MQTT por WiFi
                     ESP32 (sensores, botones, relés)
```

### Temas MQTT (convención)

```
jarvis/estado              → "escuchando" | "pensando" | "hablando" | "inactivo"
jarvis/alerta              → texto corto para avisos
jarvis/claude_code         → "trabajando" | "esperando_aprobacion" | "terminado"
jarvis/aprobacion/respuesta← "aprobar" | "rechazar"  (botón físico)
nodo/<id>/sensor/<nombre>  → lecturas (JSON: {"valor":..., "ts":...})
nodo/<id>/cmd/<actuador>   ← órdenes ("on" | "off" | valor)
nodo/<id>/vivo             → latido cada 30 s (LWT = "offline")
infra/laptop/vivo          → latido de la laptop (para el watchdog)
rss/nuevo                  → artículo nuevo (JSON)
```

El broker exige usuario y contraseña. Nada de MQTT anónimo.

---

## 5. Trabajo ya hecho

En la rama `feat/windows-os-control`:

| Commit | Contenido |
|---|---|
| `feat(tools): add desktop OS control tools…` | `tools/os_control.py`, preset `windows-desktop`, extra `os-control`, pruebas |
| `fix(tools): verify window focus…` | Verificar el foco de ventana y saltar ventanas "cloaked" |

- `tools/os_control.py` con 4 herramientas:
  - `system_status`: CPU, RAM, disco y batería con psutil.
  - `system_volume`: pycaw, con inicialización COM por hilo.
  - `screen_brightness`: control por monitor.
  - `window_manager`: listar, enfocar, minimizar, maximizar y restaurar. **No incluye cerrar, a propósito.**
- Preset de inicio `windows-desktop` y extra opcional `os-control` en las dependencias.
- **34 pruebas** con backends falsos, todas pasan (verificado el 9 dic 2026). Ruff pasa.

**Patrón de herramientas en OpenJarvis:** `@ToolRegistry.register("nombre")` sobre una subclase de `BaseTool`, con `spec` (un `ToolSpec`) y `execute()`. Se registra con un bloque `try/except ImportError` en `tools/__init__.py`. El `conftest.py` limpia el registro entre pruebas, así que las pruebas de registro necesitan `importlib.reload(modulo)`.

**Hueco conocido:** el traductor de nombres de herramientas de Claude convierte `Edit/Glob/Grep/Task` en `file_edit/file_glob/file_grep/delegate_agent`, pero **esas herramientas no existen en el repo**. Hay que crearlas (fase 7).

**Remotos:** `origin` es el fork y `upstream` es `open-jarvis/OpenJarvis` (para traer cambios del original).

---

## 6. Roadmap

Cada fase tiene un criterio de "hecho". No pases a la siguiente sin cumplirlo.

### Fase 0: preparar el repo
- [x] Fork en GitHub con los parches aplicados (sección 5).
- [x] `.env.example` con todas las variables; `.env` en `.gitignore`.
- [x] Este archivo se guarda en el repo como `docs/HANDOFF.md`, y se agrega un `CLAUDE.md` corto que apunte a él.
- **Hecho cuando:** el fork está en GitHub y las pruebas de `os_control` pasan.

### Fase 1: base local en la laptop
- [ ] Instalar Ollama y bajar `qwen2.5:3b` (alternativas para comparar: `llama3.2:3b`, `phi3.5`).
- [ ] Conectar OpenJarvis a Ollama con el preset `windows-desktop`.
- [ ] Probar las 4 herramientas de `os_control` en la laptop real (volumen, brillo, ventanas, estado).
- [ ] Configurar la laptop para que no se suspenda al cerrar la tapa y que OpenJarvis arranque solo (Programador de tareas, con reinicio si falla).
- **Hecho cuando:** por texto, "sube el volumen a 50" y "¿cuánta RAM estoy usando?" funcionan en menos de 10 s.

### Fase 2: voz
- [ ] Wake word "Jarvis" con **openWakeWord**.
- [ ] Fin de frase con **Silero VAD**.
- [ ] Voz a texto con **faster-whisper** `base`, int8, en español.
- [ ] Texto a voz con **Piper es_MX**. Mejora posible: **MeloTTS-Spanish** (MIT). Supertonic 3 usa licencia OpenRAIL-M, así que no se usa sin revisarla.
- [ ] Respuestas de voz cortas: 1 o 2 frases.
- [ ] Medir la RAM con todo cargado. Si pasa de unos 7 GB, aplicar la sección 7.
- **Hecho cuando:** dices "Jarvis, ¿qué hora es?" y responde en voz en menos de 10 s.

### Fase 3: Raspberry Pi 3 como centro de comunicación
- [ ] Instalar Raspberry Pi OS Lite de 64 bits (sin escritorio), con SSH y usuario propio.
- [ ] Instalar Tailscale en la Pi.
- [ ] Instalar **Mosquitto** con usuario y contraseña, escuchando solo en la LAN y la tailnet.
- [ ] Crear `pi/watchdog.py`: si `infra/laptop/vivo` no llega en 2 minutos, avisa (por ntfy, Telegram o correo; a definir con el dueño).
- [ ] Crear servicios systemd con `Restart=always` para todo lo de la Pi.
- [ ] Crear la herramienta `mqtt_bridge` en OpenJarvis: publicar y suscribirse (paho-mqtt). Jarvis publica `jarvis/estado` y lee `nodo/+/sensor/#`.
- **Hecho cuando:** Jarvis publica su estado, la Pi lo ve con `mosquitto_sub`, y si apagas la laptop, el watchdog avisa.

### Fase 4: RSS y resumen matutino
- [ ] `pi/rss_fetcher.py` (corre en la Pi porque es liviano): usa `feedparser`, guarda los vistos en SQLite (por `guid` o enlace), publica lo nuevo en `rss/nuevo` y revisa cada 1 a 3 horas.
- [ ] Feeds iniciales:
  - Hugging Face Daily Papers: `https://papers.takara.ai/api/feed` (se actualiza cada 24 h; es código abierto y se puede autoalojar en Vercel).
  - Alternativa: `https://jamesg.blog/hf-papers.xml`, que puede romperse si HF cambia su sitio.
  - Blog de Hugging Face: `https://huggingface.co/blog/feed.xml` (**sin verificar**; probarlo primero).
  - La lista de feeds va en `config/feeds.yaml` para agregar feeds propios.
- [ ] Herramienta `rss_digest` en OpenJarvis: junta lo del día, lo resume con el LLM en español, una línea por artículo, y lo lee en voz si se le pide.
- [ ] Disparador: "Jarvis, resumen del día", más una opción programada a una hora fija.
- **Hecho cuando:** "Jarvis, ¿qué hay nuevo?" lee de 3 a 5 titulares resumidos de los feeds.

### Fase 5: nodos físicos (ESP32 y Arduino, sin pantalla)
- [ ] **ESP32** (PlatformIO o Arduino IDE): WiFi, cliente MQTT (PubSubClient), latido con LWT, credenciales en `secrets.h` (fuera del repo).
  - Botón físico 1: aprobar. Botón 2: rechazar. Publican en `jarvis/aprobacion/respuesta`.
  - LED de estado según `jarvis/estado` y `jarvis/claude_code` (sustituye a la LCD).
  - Sensores y relés según lo que tenga el dueño (preguntar). Nada de 110/220 V sin módulo de relé aislado.
- [ ] **Arduino Uno**: sketch que envía las lecturas como JSON por serial y recibe órdenes.
- [ ] `pi/serial_bridge.py`: pyserial ↔ MQTT (`nodo/arduino/...`).
- [ ] Herramientas en OpenJarvis: `leer_sensor`, `controlar_dispositivo` (con confirmación).
- **Hecho cuando:** "Jarvis, ¿qué temperatura hay?" responde con un sensor real, y el botón del ESP32 llega a Jarvis.

### Fase 6: negocios
- [ ] Conectores de Gmail y Calendar de OpenJarvis (OAuth de Google Cloud, plan gratis).
- [ ] Notion (integración interna) para tareas y Supabase para datos y memoria.
- [ ] El resumen matutino suma agenda, correos importantes y pendientes, además del RSS.
- [ ] Búsqueda en documentos de negocio con `intfloat/multilingual-e5-small` (embeddings) y, opcionalmente, `BAAI/bge-reranker-base`, cargados solo cuando se necesiten.
- **Hecho cuando:** "Jarvis, ¿qué tengo hoy?" responde con la agenda real.

### Fase 7: acceso remoto, Claude Code y skills
- [ ] **Tailscale:** el servidor de OpenJarvis sigue en `127.0.0.1`, con llave de API (`jarvis auth generate-key`), y se publica con `tailscale serve`. **Nunca usar Funnel.**
- [ ] Conectar las confirmaciones de las herramientas a las rutas de aprobación del servidor (ya existen, pero solo las usa el agente proactivo), para aprobar desde el teléfono **o** con el botón del ESP32.
- [ ] **Hooks de Claude Code** (`Notification`, `Stop`, `PreToolUse`): mandan un POST a Jarvis, que lo avisa por voz ("Claude Code necesita tu aprobación"), lo publica en `jarvis/claude_code` y enciende el LED del ESP32.
- [ ] Crear `file_edit`, `file_glob`, `file_grep` y `delegate_agent` para cerrar el hueco del traductor.
- [ ] Skills: las de Anthropic con Apache 2.0 (`skill-creator`, `mcp-builder`) se pueden usar libremente. Las de documentos (`docx`, `pdf`, `pptx`, `xlsx`) **solo como referencia; no se suben al fork público.**
- [ ] Skill de perfil del dueño: español, respuestas directas y sus flujos de trabajo (detalle en `docs/HANDOFF.private.md`; la skill se queda fuera del repo público).
- **Hecho cuando:** desde el teléfono, fuera de casa, le preguntas algo a Jarvis, y un `PreToolUse` de Claude Code suena por voz.

### Fase 8: documentos y navegador
- **Modelo de tres niveles:**
  1. **Abrir sin confirmar:** enlaces y archivos (`open_target`).
  2. **Actuar con confirmación:** editar documentos (python-docx/openpyxl, con diff y respaldo previo) o hacer clics en el navegador.
  3. **Siempre bloqueado:** pagos, contraseñas, borrar cuentas, enviar dinero.
- [ ] Navegador: Playwright con un **perfil de Chrome propio de Jarvis**, visible, nunca el perfil personal.
- [ ] Google Docs: API con alcance `drive.file`, en modo SUGERIR.

### Fase 9: aprendizaje y extras
- [ ] Ciclo de DSPy: `jarvis optimize skills --policy dspy` y `jarvis bench skills`.
- [ ] Ejecución de código **solo en sandbox** (es la capacidad más peligrosa; va al final a propósito).
- [ ] Interfaz tipo orbe con PyQt6 (opcional, porque la laptop no tiene pantalla útil).

---

## 7. Cuándo pasar de Ollama a la API de Claude

El plan es local primero. Se cambia el motor (y solo el motor) si se cumple **cualquiera** de estas condiciones:
- Las respuestas tardan más de 8 a 10 s de forma constante.
- El español o el uso de herramientas sale flojo.
- La RAM se satura con el LLM y Whisper juntos.

**Confirmado (9 dic 2026):** OpenJarvis ya trae backend de Anthropic en `src/openjarvis/engine/cloud.py` y lee `ANTHROPIC_API_KEY`. **No hace falta adaptador.** Ojo: su lista de modelos (`_ANTHROPIC_MODELS`) llega hasta la familia 4.x; para usar Haiku 5.5 / Sonnet 5.5 hay que agregarlos ahí (y su precio en la tabla de costos). Para lo rápido se usa Haiku y para lo complejo, Sonnet. La llave va en `.env`.

Hay una opción híbrida válida: modelo local para el control de la PC y las órdenes cortas, y Claude para el razonamiento largo, las skills y los resúmenes.

---

## 8. Seguridad (no negociable)

- Los secretos van en `.env` (laptop y Pi) o en `secrets.h` (ESP32). Nunca se suben al repo.
- El servidor de Jarvis escucha solo en `127.0.0.1`; el acceso externo es por `tailscale serve` y una llave de API. **Nada de Funnel ni puertos abiertos en el router.**
- MQTT siempre con usuario y contraseña.
- `window_manager` no cierra ventanas. No se agrega "cerrar" ni "matar proceso" sin confirmación.
- Cualquier acción destructiva, de envío (correos, mensajes) o física (relés) pide confirmación.
- No se toca nada fuera de las carpetas del proyecto en la laptop, porque ahí hay documentos de trabajo.
- Datos personales o de negocio van en archivos `*.private.md` (ignorados por git), nunca en el repo público.

---

## 9. Estado actual

_Última actualización: 9 dic 2026._

| Fase | Estado |
|---|---|
| 0 | **Hecha.** Fork en GitHub, rama `feat/windows-os-control` subida, 34 pruebas OK, `docs/HANDOFF.md`, `CLAUDE.md` y `.env.example` en el repo. |
| 1 | **Hecha en la PC de desarrollo** (por decisión del dueño, esta PC hace de cerebro por ahora): atajo + Gemini gratis, servidor siempre encendido con arranque automático y tapa sin suspensión al estar enchufada. La laptop i3 queda pendiente para cuando se use. |
| 2–9 | Sin empezar |

### Resultados fase 1 (9 dic 2026)

> Medido en una PC de desarrollo (i5-1235U, 16 GB, ~84 % de RAM ocupada por otras apps), **no** en la laptop cerebro (i3, 8 GB). En la laptop cerebro será igual o más lento.

- **Herramientas sin LLM:** las 4 funcionan en Windows real. Leer o cambiar volumen, brillo, estado del sistema y ventanas tarda de 4 ms a 1 s.
- **`~/.openjarvis/config.toml`:** ya usa el preset `windows-desktop` con `qwen3.5:4b-q4_K_M`. El motor Ollama manda `think: false` y `num_ctx = 16384` (se cambia con `JARVIS_NUM_CTX`).
- **Con LLM (`jarvis ask`, agente orchestrator, 2 llamadas por orden):**

| Configuración | Prompt | Tiempo total por orden |
|---|---|---|
| 7 herramientas, modelo en frío | ~2 350 tok | 76–89 s |
| 7 herramientas, modelo cargado | ~2 350 tok | 26–68 s |
| Solo las 4 de `os_control`, modelo cargado | ~1 800 tok | 45–49 s |

- Arrancar el CLI (`uv run jarvis`) cuesta ~5 s por sí solo; con el servidor siempre encendido eso desaparece.
- `qwen3:4b` no terminó una orden en varios minutos. No se siguió probando.
- El modelo elige bien la herramienta, pero su español a veces sale raro ("parece estar desenchufado… ¿quieres que lo desconchete?").
- **Ojo:** `ollama run <modelo>` desde la terminal usa el contexto máximo del modelo (262 144) y falla al reservar 36 GB. Jarvis no tiene ese problema porque pide 16 384.

**Conclusión:** según la regla de la sección 7 (más de 8–10 s de forma constante), el LLM local solo no cumple.

**Solución aplicada (9 dic 2026): atajo + Gemini gratis.**
- **Atajo (`src/openjarvis/fastpath.py`):** reglas en español para volumen, brillo y estado del sistema. Corre en `jarvis ask` antes de cargar la config y el agente, sin LLM. "Sube el volumen a 50" y "¿cuánta RAM?" tardan ~5 s, y todo ese tiempo es el arranque del CLI. Las frases compuestas, largas o ambiguas siguen al agente. `--no-fastpath` fuerza el LLM.
- **Gemini, plan gratuito:** `~/.openjarvis/config.toml` usa `engine = "cloud"` y `gemini-3.5-flash-lite`; el respaldo con Ollama quedó en `config.toml.bak-ollama`. Llamada directa: 0,5 s (`-lite`) y 1,6 s (`gemini-3.5-flash`). A través de Jarvis, con agente y herramientas: 12–16 s, de los cuales ~5 s son el CLI. El español sale bien.
  - `gemini-2.5-flash` ya no está disponible para cuentas nuevas, y `gemini-3.8-flash` daba 503 por demanda.
  - Se arregló un fallo: Gemini 3.x devuelve firmas en bytes y la traza no se podía guardar (`traces/store.py`).
- **Privacidad:** en el plan gratuito, lo que el agente manda (incluidos títulos de ventanas y estado del sistema) llega a Google y puede usarse para entrenar. No usar Gemini gratis para datos de negocio (fase 6). Para eso: Ollama local o Claude de pago.
- Claude Haiku 5.5 / Sonnet 5.5 ya están en el motor (`cloud.py`) para cuando se quiera pagar.

**Siempre encendido (9 dic 2026, en la PC de desarrollo):**
- `jarvis serve` en `127.0.0.1:8000` (extra `server`: fastapi, uvicorn). A través del servidor, con Gemini y herramientas, las preguntas tardan **1,8–2,5 s**; ya no se paga el arranque del CLI.
- `scripts/windows/jarvis-serve.ps1` mantiene vivo el servidor: si se cae, lo reinicia a los 10 s. Escribe el log en `%USERPROFILE%\.openjarvis\serve.log`.
- `scripts/windows/install-autostart.ps1` registra la tarea **"Jarvis - servidor"**: arranca al iniciar sesión, oculta y sin permisos de administrador. Solo arranca con la sesión iniciada, sin inicio de sesión automático.
- `scripts/windows/stop-jarvis.ps1` detiene el servidor, y con `-Uninstall` también quita la tarea. Hace falta porque `Stop-ScheduledTask` deja vivo a `jarvis serve`.
- Tapa: enchufada → no hacer nada; con batería → suspender. Para revertir: `powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 1; powercfg /setactive SCHEME_CURRENT`.
- Ojo: el equipo usa Modo de espera moderno (S0). Si se suspende, el servidor deja de responder.

**Panel web (9 dic 2026):**
- **Qué es:** el panel propio de Jarvis en `web/` (React + Vite + Tailwind v4 + GSAP), con el mundo "metro nocturno". Muestra el chat, el recorrido de cada respuesta (Tu orden → Atajo o Gemini → herramienta, con el tiempo), la red de dispositivos con las fases futuras, los medidores y controles de la PC (volumen y brillo) y las aprobaciones pendientes. Funciona en PC y en celular.
- **Cómo abrirlo:** `http://127.0.0.1:8000/`, o el acceso directo **Jarvis** del escritorio, que ahora ejecuta `scripts/windows/jarvis-panel.cmd`. El chat de terminal sigue en `scripts/windows/jarvis-chat.cmd`.
- **Cómo se sirve:** `jarvis serve` sirve `web/dist` cuando la variable `JARVIS_WEB_DIR` apunta ahí. `jarvis-serve.ps1` la define si `web/dist/index.html` existe; sin compilar, queda la interfaz original de OpenJarvis.
- **Cómo recompilar:** `cd web; npm install; npm run build`, y luego reiniciar el servidor (`stop-jarvis.ps1` + `Start-ScheduledTask 'Jarvis - servidor'`). Para desarrollo, `npm run dev` en `127.0.0.1:5173`, que redirige `/v1` y `/health` al servidor.
- **Nuevo en el servidor:**
  - `GET /v1/pc/status`.
  - `POST /v1/pc/volume`, `/v1/pc/mute` y `/v1/pc/brightness` (`pc_routes.py`). Están bajo `/v1`, así que piden la misma llave que el resto.
  - El atajo ahora también corre dentro de `/v1/chat/completions`, solo con herramientas que el agente ya tiene habilitadas. Responde en unos 300 ms.
  - Toda respuesta del chat trae el campo `jarvis` con la ruta (`fastpath` o `model`), las herramientas y `duration_ms`.
- **Diseño:** `docs/specs/2026-12-09-panel-web-design.md` (spec), `docs/specs/2026-12-09-panel-web-plan.md` (plan) y `DESIGN.md` (sistema visual). Pasó la revisión final de impeccable con una ronda de correcciones.
- **Pendiente:**
  - El texto que devuelve el atajo sale en inglés ("RAM: 66% used"), porque así responde `os_control`.
  - La llave de API (`OPENJARVIS_API_KEY`) no está puesta; hará falta antes de abrir el panel desde el celular por `tailscale serve` (fase 7).
- **Pruebas:**
  - `web`: 18 con Vitest.
  - Servidor y herramientas: 1522 pasan.
  - Hay 9 fallas que ya existían antes de estos cambios: `test_api_routes` (TestAgentRoutes), `test_security_factory_wiring`, `test_deep_research_tools_wiring[policy-denied]` y `test_code_interpreter_ast`.
  - `test_tool_timeout` falla a veces con la suite completa porque depende del tiempo; sola pasa.

**Siguientes acciones para Claude Code:**
1. Confirmar después de reiniciar Windows que `http://127.0.0.1:8000/` abre el panel.
2. Fase 2 (voz): openWakeWord, Silero VAD, faster-whisper y Piper es_MX, hablando con el servidor local.
3. Opcional: repetir la fase 1 en la laptop i3 cuando se use como cerebro (los mismos scripts sirven).

**Preguntas abiertas para el dueño:**
- ¿Qué sensores y actuadores tiene para el ESP32 y el Arduino?
- ¿Por dónde quiere las alertas del watchdog: ntfy, Telegram o correo?
- ¿Qué feeds RSS quiere además de los de Hugging Face?
- ¿A qué hora quiere el resumen matutino?
