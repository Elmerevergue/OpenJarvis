"""Desktop OS control tools — volume, brightness, windows and system status.

These tools give an agent a thin, explicit control layer over the local
desktop. Platform-specific libraries are imported lazily so the module loads
everywhere; a tool whose backend is missing returns a clear, actionable error
instead of raising.

Backends
--------
- ``system_status``     — ``psutil`` (core dependency, all platforms)
- ``system_volume``     — ``pycaw`` + ``comtypes`` (Windows)
- ``screen_brightness`` — ``screen_brightness_control`` (Windows, Linux)
- ``window_manager``    — ``pygetwindow`` (Windows)

Install the optional backends with ``uv sync --extra os-control``.
"""

from __future__ import annotations

import contextlib
import sys
from typing import Any, Callable, Dict, Iterator, List, Optional

from openjarvis.core.registry import ToolRegistry
from openjarvis.core.types import ToolResult
from openjarvis.tools._stubs import BaseTool, ToolSpec

_INSTALL_HINT = "Install the optional backends with: uv sync --extra os-control"


def _is_windows() -> bool:
    return sys.platform == "win32"


def _fail(tool: str, message: str) -> ToolResult:
    return ToolResult(tool_name=tool, content=message, success=False)


def _ok(tool: str, message: str, **metadata: Any) -> ToolResult:
    return ToolResult(tool_name=tool, content=message, success=True, metadata=metadata)


def _clamp_percent(value: Any) -> int:
    """Coerce *value* to an int in ``[0, 100]``; raise ``ValueError`` if invalid."""
    if isinstance(value, bool):
        raise ValueError("level must be a number between 0 and 100")
    try:
        number = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("level must be a number between 0 and 100") from exc
    if number != number:  # NaN
        raise ValueError("level must be a number between 0 and 100")
    return int(round(max(0.0, min(100.0, number))))


# ---------------------------------------------------------------------------
# system_status — CPU, memory, disk, battery, top processes
# ---------------------------------------------------------------------------


def _format_bytes(num: float) -> str:
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if abs(num) < 1024.0:
            return f"{num:.1f} {unit}"
        num /= 1024.0
    return f"{num:.1f} PB"


@ToolRegistry.register("system_status")
class SystemStatusTool(BaseTool):
    """Report CPU, memory, disk and battery usage of the local machine."""

    tool_id = "system_status"

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="system_status",
            description=(
                "Report the local computer's current resource usage: CPU %,"
                " RAM, main disk, battery, and optionally the processes using"
                " the most memory."
            ),
            parameters={
                "type": "object",
                "properties": {
                    "top_processes": {
                        "type": "integer",
                        "description": (
                            "How many top memory-consuming processes to list"
                            " (0-15, default 0)."
                        ),
                    },
                },
            },
            category="system",
            timeout_seconds=10.0,
        )

    def execute(self, **params: Any) -> ToolResult:
        try:
            import psutil
        except ImportError:
            return _fail("system_status", "psutil is not installed.")

        try:
            top_n = int(params.get("top_processes", 0) or 0)
        except (TypeError, ValueError):
            return _fail("system_status", "top_processes must be an integer.")
        top_n = max(0, min(15, top_n))

        cpu = psutil.cpu_percent(interval=0.3)
        mem = psutil.virtual_memory()
        root = "C:\\" if _is_windows() else "/"
        lines = [
            f"CPU: {cpu:.0f}% ({psutil.cpu_count(logical=True)} logical cores)",
            f"RAM: {mem.percent:.0f}% used"
            f" ({_format_bytes(mem.used)} / {_format_bytes(mem.total)})",
        ]
        data: Dict[str, Any] = {
            "cpu_percent": cpu,
            "ram_percent": mem.percent,
            "ram_used_bytes": mem.used,
            "ram_total_bytes": mem.total,
        }

        try:
            disk = psutil.disk_usage(root)
            lines.append(
                f"Disk {root}: {disk.percent:.0f}% used"
                f" ({_format_bytes(disk.free)} free)"
            )
            data["disk_percent"] = disk.percent
        except OSError:
            pass

        battery = None
        with contextlib.suppress(Exception):
            battery = psutil.sensors_battery()
        if battery is not None:
            state = "charging" if battery.power_plugged else "on battery"
            lines.append(f"Battery: {battery.percent:.0f}% ({state})")
            data["battery_percent"] = battery.percent
            data["battery_plugged"] = bool(battery.power_plugged)

        if top_n:
            procs = []
            for proc in psutil.process_iter(["pid", "name", "memory_info"]):
                info = proc.info
                if info.get("memory_info") is None:
                    continue
                procs.append(info)
            procs.sort(key=lambda p: p["memory_info"].rss, reverse=True)
            lines.append("Top processes by memory:")
            for info in procs[:top_n]:
                lines.append(
                    f"  - {info.get('name') or '?'} (pid {info['pid']}):"
                    f" {_format_bytes(info['memory_info'].rss)}"
                )

        return _ok("system_status", "\n".join(lines), **data)


# ---------------------------------------------------------------------------
# system_volume — master volume (Windows, via pycaw)
# ---------------------------------------------------------------------------


@contextlib.contextmanager
def _com_apartment() -> Iterator[None]:
    """Initialise COM for the current thread.

    Tools run on worker threads, and pycaw talks to the Windows audio stack
    through COM, which must be initialised per thread.
    """
    import comtypes  # type: ignore[import-not-found]

    comtypes.CoInitialize()
    try:
        yield
    finally:
        comtypes.CoUninitialize()


def _endpoint_volume() -> Any:
    """Return the IAudioEndpointVolume of the default speakers."""
    from pycaw.pycaw import AudioUtilities  # type: ignore[import-not-found]

    speakers = AudioUtilities.GetSpeakers()
    endpoint = getattr(speakers, "EndpointVolume", None)
    if endpoint is not None:  # pycaw >= 20240316
        return endpoint

    from ctypes import POINTER, cast

    from comtypes import CLSCTX_ALL  # type: ignore[import-not-found]
    from pycaw.pycaw import IAudioEndpointVolume  # type: ignore[import-not-found]

    interface = speakers.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
    return cast(interface, POINTER(IAudioEndpointVolume))


class _VolumeBackend:
    """Minimal volume interface so tests can swap in a fake."""

    def run(self, fn: Callable[[Any], Any]) -> Any:
        with _com_apartment():
            return fn(_endpoint_volume())


def _volume_backend_factory() -> Optional[_VolumeBackend]:
    return _VolumeBackend() if _is_windows() else None


@ToolRegistry.register("system_volume")
class SystemVolumeTool(BaseTool):
    """Read or change the system master volume."""

    tool_id = "system_volume"

    _ACTIONS = ("get", "set", "up", "down", "mute", "unmute")

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="system_volume",
            description=(
                "Read or change the computer's master audio volume."
                " Actions: get, set (needs level 0-100), up/down (by step,"
                " default 10), mute, unmute."
            ),
            parameters={
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": list(self._ACTIONS)},
                    "level": {
                        "type": "number",
                        "description": "Target volume 0-100 for 'set'.",
                    },
                    "step": {
                        "type": "number",
                        "description": "Change amount for 'up'/'down' (default 10).",
                    },
                },
                "required": ["action"],
            },
            category="system",
            timeout_seconds=10.0,
        )

    def execute(self, **params: Any) -> ToolResult:
        action = str(params.get("action", "get")).lower()
        if action not in self._ACTIONS:
            return _fail(
                "system_volume",
                f"Unknown action '{action}'. Use one of: {', '.join(self._ACTIONS)}.",
            )

        backend = _volume_backend_factory()
        if backend is None:
            return _fail(
                "system_volume", "Volume control is only supported on Windows."
            )

        try:
            if action == "set":
                if params.get("level") is None:
                    return _fail("system_volume", "'set' requires a level (0-100).")
                target: Optional[int] = _clamp_percent(params["level"])
            elif action in ("up", "down"):
                step = _clamp_percent(params.get("step", 10) or 10)
                target = None
            else:
                target = None
        except ValueError as exc:
            return _fail("system_volume", str(exc))

        def _apply(vol: Any) -> Dict[str, Any]:
            current = round(vol.GetMasterVolumeLevelScalar() * 100)
            if action == "set":
                vol.SetMasterVolumeLevelScalar(target / 100.0, None)
            elif action in ("up", "down"):
                delta = step if action == "up" else -step
                new = max(0, min(100, current + delta))
                vol.SetMasterVolumeLevelScalar(new / 100.0, None)
            elif action == "mute":
                vol.SetMute(1, None)
            elif action == "unmute":
                vol.SetMute(0, None)
            return {
                "level": round(vol.GetMasterVolumeLevelScalar() * 100),
                "muted": bool(vol.GetMute()),
            }

        try:
            state = backend.run(_apply)
        except ImportError:
            return _fail(
                "system_volume", f"pycaw/comtypes not installed. {_INSTALL_HINT}"
            )
        except Exception as exc:  # COM errors surface as generic exceptions
            return _fail("system_volume", f"Could not access the audio device: {exc}")

        muted = " (muted)" if state["muted"] else ""
        return _ok("system_volume", f"Volume: {state['level']}%{muted}", **state)


# ---------------------------------------------------------------------------
# screen_brightness — display brightness (Windows, Linux)
# ---------------------------------------------------------------------------


def _brightness_module() -> Any:
    import screen_brightness_control as sbc  # type: ignore[import-not-found]

    return sbc


@ToolRegistry.register("screen_brightness")
class ScreenBrightnessTool(BaseTool):
    """Read or change the brightness of the connected displays."""

    tool_id = "screen_brightness"

    _ACTIONS = ("get", "set", "up", "down")

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="screen_brightness",
            description=(
                "Read or change screen brightness. Actions: get, set (needs"
                " level 0-100), up/down (by step, default 10). Optional"
                " display index; defaults to all displays."
            ),
            parameters={
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": list(self._ACTIONS)},
                    "level": {
                        "type": "number",
                        "description": "Target 0-100 for 'set'.",
                    },
                    "step": {"type": "number", "description": "Amount for up/down."},
                    "display": {
                        "type": "integer",
                        "description": "Display index (0 = primary). Omit for all.",
                    },
                },
                "required": ["action"],
            },
            category="system",
            timeout_seconds=15.0,
        )

    def execute(self, **params: Any) -> ToolResult:
        action = str(params.get("action", "get")).lower()
        if action not in self._ACTIONS:
            return _fail(
                "screen_brightness",
                f"Unknown action '{action}'. Use one of: {', '.join(self._ACTIONS)}.",
            )
        try:
            sbc = _brightness_module()
        except ImportError:
            return _fail(
                "screen_brightness",
                f"screen_brightness_control is not installed. {_INSTALL_HINT}",
            )

        display = params.get("display")
        kwargs: Dict[str, Any] = {} if display is None else {"display": int(display)}

        try:
            if action == "set":
                if params.get("level") is None:
                    return _fail("screen_brightness", "'set' requires a level (0-100).")
                sbc.set_brightness(_clamp_percent(params["level"]), **kwargs)
            elif action in ("up", "down"):
                step = _clamp_percent(params.get("step", 10) or 10)
                sign = "+" if action == "up" else "-"
                sbc.set_brightness(f"{sign}{step}", **kwargs)
            levels: List[int] = list(sbc.get_brightness(**kwargs))
        except ValueError as exc:
            return _fail("screen_brightness", str(exc))
        except Exception as exc:  # e.g. laptop panel without DDC/WMI support
            return _fail(
                "screen_brightness",
                f"Could not control brightness (display may not support it): {exc}",
            )

        if not levels:
            return _fail("screen_brightness", "No controllable displays found.")
        text = ", ".join(f"display {i}: {lvl}%" for i, lvl in enumerate(levels))
        return _ok("screen_brightness", f"Brightness — {text}", levels=levels)


# ---------------------------------------------------------------------------
# window_manager — list / focus / minimize / maximize / restore (Windows)
# ---------------------------------------------------------------------------


def _window_module() -> Any:
    import pygetwindow as gw  # type: ignore[import-not-found]

    return gw


def _is_cloaked(window: Any) -> bool:
    """Return True if DWM hides *window* (e.g. a suspended UWP app).

    Such windows report as visible but cannot be shown or focused.
    """
    hwnd = getattr(window, "_hWnd", None)
    if hwnd is None:
        return False
    import ctypes

    value = ctypes.c_int(0)
    dwmwa_cloaked = 14
    with contextlib.suppress(Exception):
        ctypes.windll.dwmapi.DwmGetWindowAttribute(
            hwnd, dwmwa_cloaked, ctypes.byref(value), ctypes.sizeof(value)
        )
    return value.value != 0


def _is_foreground(gw: Any, target: Any) -> bool:
    active = gw.getActiveWindow()
    if active is None:
        return False
    if hasattr(target, "_hWnd"):
        return getattr(active, "_hWnd", None) == target._hWnd
    return active is target


@ToolRegistry.register("window_manager")
class WindowManagerTool(BaseTool):
    """List desktop windows and focus, minimize, maximize or restore them."""

    tool_id = "window_manager"

    _ACTIONS = ("list", "focus", "minimize", "maximize", "restore")

    @property
    def spec(self) -> ToolSpec:
        return ToolSpec(
            name="window_manager",
            description=(
                "Manage open desktop windows. 'list' shows visible window"
                " titles; focus/minimize/maximize/restore act on the window"
                " whose title contains the given text (case-insensitive)."
                " Windows never get closed by this tool."
            ),
            parameters={
                "type": "object",
                "properties": {
                    "action": {"type": "string", "enum": list(self._ACTIONS)},
                    "title": {
                        "type": "string",
                        "description": "Part of the window title to match.",
                    },
                },
                "required": ["action"],
            },
            category="system",
            timeout_seconds=10.0,
        )

    def execute(self, **params: Any) -> ToolResult:
        action = str(params.get("action", "list")).lower()
        if action not in self._ACTIONS:
            return _fail(
                "window_manager",
                f"Unknown action '{action}'. Use one of: {', '.join(self._ACTIONS)}.",
            )
        if not _is_windows():
            return _fail(
                "window_manager", "Window management is only supported on Windows."
            )
        try:
            gw = _window_module()
        except ImportError:
            return _fail(
                "window_manager", f"pygetwindow is not installed. {_INSTALL_HINT}"
            )

        windows = [
            w
            for w in gw.getAllWindows()
            if (w.title or "").strip() and not _is_cloaked(w)
        ]

        if action == "list":
            if not windows:
                return _ok("window_manager", "No visible windows.", windows=[])
            titles = []
            for w in windows:
                flags = []
                if getattr(w, "isActive", False):
                    flags.append("active")
                if getattr(w, "isMinimized", False):
                    flags.append("minimized")
                suffix = f" [{', '.join(flags)}]" if flags else ""
                titles.append(f"- {w.title}{suffix}")
            return _ok(
                "window_manager",
                "\n".join(titles),
                windows=[w.title for w in windows],
            )

        query = str(params.get("title", "")).strip().lower()
        if not query:
            return _fail("window_manager", f"'{action}' requires a title to match.")
        matches = [w for w in windows if query in w.title.lower()]
        if not matches:
            return _fail("window_manager", f"No window title contains '{query}'.")
        exact = [w for w in matches if w.title.lower() == query]
        target = (exact or matches)[0]

        try:
            if action == "focus":
                if getattr(target, "isMinimized", False):
                    target.restore()
                with contextlib.suppress(Exception):
                    target.activate()
                if not _is_foreground(gw, target):
                    # Windows blocks SetForegroundWindow from background
                    # processes; minimize+restore is the usual workaround.
                    target.minimize()
                    target.restore()
                if not _is_foreground(gw, target):
                    return _fail(
                        "window_manager",
                        f"Windows did not bring '{target.title}' to the front"
                        " (the session may be locked or another app holds focus).",
                    )
            elif action == "minimize":
                target.minimize()
            elif action == "maximize":
                target.maximize()
            elif action == "restore":
                target.restore()
        except Exception as exc:
            return _fail(
                "window_manager", f"Could not {action} '{target.title}': {exc}"
            )

        note = ""
        if len(matches) > 1:
            note = f" ({len(matches)} windows matched; used the first)"
        return _ok(
            "window_manager",
            f"{action.capitalize()}: {target.title}{note}",
            window=target.title,
        )


__all__ = [
    "ScreenBrightnessTool",
    "SystemStatusTool",
    "SystemVolumeTool",
    "WindowManagerTool",
]
