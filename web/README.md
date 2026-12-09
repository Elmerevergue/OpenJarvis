# Panel web de Jarvis

Panel de control de Jarvis: chat con el recorrido de cada respuesta, red de
dispositivos, controles de la PC y aprobaciones. React + Vite + Tailwind v4 + GSAP.

```bash
npm install
npm run dev      # http://127.0.0.1:5173 (redirige /v1 y /health a 127.0.0.1:8000)
npm test         # pruebas con Vitest
npm run build    # genera dist/, que jarvis serve publica en http://127.0.0.1:8000/
```

`scripts/windows/jarvis-serve.ps1` define `JARVIS_WEB_DIR` apuntando a `web/dist`
cuando existe; sin compilar, el servidor sirve la interfaz original de OpenJarvis.

Diseño: `docs/specs/2026-12-09-panel-web-design.md`.
