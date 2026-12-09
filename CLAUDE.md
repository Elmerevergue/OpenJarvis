# Jarvis (fork de OpenJarvis)

Antes de tocar código, lee `docs/HANDOFF.md` completo: hardware, arquitectura, roadmap por fases y reglas de seguridad. Si existe `docs/HANDOFF.private.md` (solo local), léelo también: contexto personal y de negocio del dueño. Ese tipo de datos nunca va al repo, que es público.

Lo mínimo:
- Español siempre. Respuestas directas.
- Avanza fase por fase; no empieces una sin cumplir el criterio de "hecho" de la anterior.
- Commits pequeños, uno por módulo o herramienta. Pregunta antes de algo irreversible.
- Herramientas nuevas: `@ToolRegistry.register(...)` + `BaseTool`, registradas con `try/except ImportError` en `src/openjarvis/tools/__init__.py`, con pruebas en `tests/tools/`.
- Pruebas: `uv run pytest tests/tools/test_<modulo>.py -q` · Lint: `uv run ruff check <archivos>`.
- Secretos solo en `.env` (nunca en el repo). Servidor solo en `127.0.0.1`; acceso externo por `tailscale serve`, nunca Funnel.
- Al cerrar cada sesión, actualiza la sección 9 de `docs/HANDOFF.md`.
