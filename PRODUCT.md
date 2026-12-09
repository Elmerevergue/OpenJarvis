# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Panel web nuevo dentro del repo: React + Vite + Tailwind. Reusa del frontend de OpenJarvis (`frontend/`) solo piezas útiles (render de markdown, cliente de la API); no hereda sus páginas, Tauri ni telemetría.

## Users

Un solo usuario: el dueño del sistema. Lo abre desde sus dos computadoras o desde el celular, en casa o fuera. No hay cuentas ni roles.

## Product Purpose

Jarvis es un asistente personal 24/7 en español, al estilo J.A.R.V.I.S., que corre en una PC Windows (el "cerebro") y más adelante controla una Raspberry Pi, un ESP32 y un Arduino. El panel es la forma visual de hablarle y de ver y controlar lo que maneja: primero la PC (volumen, brillo, RAM/CPU, ventanas) y el estado del servidor; después voz, sensores y relés según avancen las fases del handoff. Éxito: abrirlo en cualquier pantalla, pedir algo y ver el resultado en segundos.

## Positioning

No es un chat genérico de LLM: es el tablero de una casa y una PC concretas, con herramientas reales (`os_control`, después domótica) y un atajo determinista para órdenes cortas. El servidor es local y privado.

## Operating Context

- Servidor OpenJarvis (`jarvis serve`) en `127.0.0.1:8000`, API compatible con OpenAI (`/v1/chat/completions`, `/v1/models`, `/health`, `/v1/info`, aprobaciones en `/v1/approvals/*`).
- Arranca solo al iniciar sesión (tarea "Jarvis - servidor").
- Acceso desde fuera solo por `tailscale serve` + llave de API (fase 7). Nunca Funnel ni puertos abiertos.
- Motor actual: Gemini gratis (respuestas de 2 s por el servidor); alternativa local con Ollama.

## Capabilities and Constraints

- Herramientas hoy: `system_status`, `system_volume`, `screen_brightness`, `window_manager` (no cierra ventanas), `calculator`, `think`, `web_search`.
- Acciones destructivas, de envío o físicas (relés) piden confirmación; el panel debe mostrar esas aprobaciones.
- Debe verse bien en PC y en celular.
- Repo público: nada de datos personales ni de negocio en el código ni en ejemplos.
- Abierto: cómo se guarda la llave de API en el navegador; qué módulos de las fases 2–8 entran al panel y cuándo.

## Brand Commitments

Nombre "Jarvis". Habla español (es-MX para voz). Inspiración declarada: J.A.R.V.I.S.; no copiar logos, tipografías ni pantallas de la película.

## Evidence on Hand

Datos reales del sistema vía herramientas (RAM, CPU, batería, disco, volumen, brillo, ventanas). No hay capturas, logos ni assets propios todavía.

## Product Principles

1. Rápido antes que vistoso: una orden corta debe resolverse en segundos.
2. Lo que Jarvis hace, se ve: cada acción sobre la PC o la casa deja rastro claro.
3. Nada peligroso sin confirmar.
4. Privado por defecto: local primero, nunca expuesto a internet abierto.
5. Crece por fases sin rehacer la base.
