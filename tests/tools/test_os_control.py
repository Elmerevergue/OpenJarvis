"""Tests for desktop OS control tools (backends are faked)."""

from __future__ import annotations

import importlib
import sys
import types
from typing import Any, List

import pytest

from openjarvis.core.registry import ToolRegistry
from openjarvis.tools import os_control
from openjarvis.tools.os_control import (
    ScreenBrightnessTool,
    SystemStatusTool,
    SystemVolumeTool,
    WindowManagerTool,
    _clamp_percent,
)

# ---------------------------------------------------------------------------
# helpers
# ---------------------------------------------------------------------------


def test_tools_registered() -> None:
    # conftest clears registries between tests; re-run the decorators.
    importlib.reload(os_control)
    for name in (
        "system_status",
        "system_volume",
        "screen_brightness",
        "window_manager",
    ):
        assert ToolRegistry.contains(name)


@pytest.mark.parametrize(
    ("value", "expected"),
    [(50, 50), ("70", 70), (-5, 0), (150, 100), (33.6, 34)],
)
def test_clamp_percent(value: Any, expected: int) -> None:
    assert _clamp_percent(value) == expected


@pytest.mark.parametrize("value", ["loud", None, True, float("nan")])
def test_clamp_percent_rejects_invalid(value: Any) -> None:
    with pytest.raises(ValueError):
        _clamp_percent(value)


# ---------------------------------------------------------------------------
# system_status (real psutil)
# ---------------------------------------------------------------------------


def test_system_status_reports_cpu_and_ram() -> None:
    result = SystemStatusTool().execute()
    assert result.success
    assert "CPU:" in result.content
    assert "RAM:" in result.content
    assert 0 <= result.metadata["ram_percent"] <= 100


def test_system_status_top_processes() -> None:
    result = SystemStatusTool().execute(top_processes=3)
    assert result.success
    assert "Top processes by memory:" in result.content


def test_system_status_rejects_bad_top() -> None:
    assert not SystemStatusTool().execute(top_processes="many").success


# ---------------------------------------------------------------------------
# system_volume
# ---------------------------------------------------------------------------


class FakeEndpoint:
    def __init__(self, level: float = 0.5, muted: int = 0) -> None:
        self.level = level
        self.muted = muted

    def GetMasterVolumeLevelScalar(self) -> float:  # noqa: N802
        return self.level

    def SetMasterVolumeLevelScalar(self, value: float, _ctx: Any) -> None:  # noqa: N802
        self.level = value

    def GetMute(self) -> int:  # noqa: N802
        return self.muted

    def SetMute(self, value: int, _ctx: Any) -> None:  # noqa: N802
        self.muted = value


class FakeVolumeBackend:
    def __init__(self, endpoint: FakeEndpoint) -> None:
        self.endpoint = endpoint

    def run(self, fn: Any) -> Any:
        return fn(self.endpoint)


@pytest.fixture
def endpoint(monkeypatch: pytest.MonkeyPatch) -> FakeEndpoint:
    ep = FakeEndpoint()
    monkeypatch.setattr(
        os_control, "_volume_backend_factory", lambda: FakeVolumeBackend(ep)
    )
    return ep


def test_volume_get(endpoint: FakeEndpoint) -> None:
    result = SystemVolumeTool().execute(action="get")
    assert result.success
    assert result.content == "Volume: 50%"


def test_volume_set_clamps(endpoint: FakeEndpoint) -> None:
    result = SystemVolumeTool().execute(action="set", level=140)
    assert result.success
    assert endpoint.level == 1.0


def test_volume_up_down(endpoint: FakeEndpoint) -> None:
    SystemVolumeTool().execute(action="up", step=20)
    assert round(endpoint.level * 100) == 70
    SystemVolumeTool().execute(action="down")
    assert round(endpoint.level * 100) == 60


def test_volume_mute_unmute(endpoint: FakeEndpoint) -> None:
    result = SystemVolumeTool().execute(action="mute")
    assert result.metadata["muted"] is True
    assert "(muted)" in result.content
    SystemVolumeTool().execute(action="unmute")
    assert endpoint.muted == 0


def test_volume_set_requires_level(endpoint: FakeEndpoint) -> None:
    assert not SystemVolumeTool().execute(action="set").success


def test_volume_unknown_action(endpoint: FakeEndpoint) -> None:
    assert not SystemVolumeTool().execute(action="explode").success


def test_volume_unsupported_platform(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(os_control, "_volume_backend_factory", lambda: None)
    result = SystemVolumeTool().execute(action="get")
    assert not result.success
    assert "Windows" in result.content


def test_volume_device_error(monkeypatch: pytest.MonkeyPatch) -> None:
    class Broken:
        def run(self, fn: Any) -> Any:
            raise OSError("no audio device")

    monkeypatch.setattr(os_control, "_volume_backend_factory", lambda: Broken())
    result = SystemVolumeTool().execute(action="get")
    assert not result.success
    assert "no audio device" in result.content


# ---------------------------------------------------------------------------
# screen_brightness
# ---------------------------------------------------------------------------


@pytest.fixture
def sbc(monkeypatch: pytest.MonkeyPatch) -> types.SimpleNamespace:
    state = {"levels": [40, 60]}

    def get_brightness(display: int | None = None) -> List[int]:
        return state["levels"] if display is None else [state["levels"][display]]

    def set_brightness(value: Any, display: int | None = None) -> None:
        idx = range(len(state["levels"])) if display is None else [display]
        for i in idx:
            if isinstance(value, str):
                state["levels"][i] = max(0, min(100, state["levels"][i] + int(value)))
            else:
                state["levels"][i] = value

    fake = types.SimpleNamespace(
        get_brightness=get_brightness, set_brightness=set_brightness, state=state
    )
    monkeypatch.setattr(os_control, "_brightness_module", lambda: fake)
    return fake


def test_brightness_get(sbc: types.SimpleNamespace) -> None:
    result = ScreenBrightnessTool().execute(action="get")
    assert result.success
    assert result.metadata["levels"] == [40, 60]


def test_brightness_set_single_display(sbc: types.SimpleNamespace) -> None:
    result = ScreenBrightnessTool().execute(action="set", level=80, display=1)
    assert result.success
    assert sbc.state["levels"] == [40, 80]


def test_brightness_up(sbc: types.SimpleNamespace) -> None:
    ScreenBrightnessTool().execute(action="up", step=15)
    assert sbc.state["levels"] == [55, 75]


def test_brightness_missing_backend(monkeypatch: pytest.MonkeyPatch) -> None:
    def missing() -> Any:
        raise ImportError

    monkeypatch.setattr(os_control, "_brightness_module", missing)
    result = ScreenBrightnessTool().execute(action="get")
    assert not result.success
    assert "os-control" in result.content


# ---------------------------------------------------------------------------
# window_manager
# ---------------------------------------------------------------------------


class FakeWindow:
    # Shared foreground slot; like Windows, restoring a window gives it focus.
    foreground: "FakeWindow | None" = None

    def __init__(
        self, title: str, active: bool = False, minimized: bool = False
    ) -> None:
        self.title = title
        self.isActive = active
        self.isMinimized = minimized
        self.calls: List[str] = []
        if active:
            FakeWindow.foreground = self

    def activate(self) -> None:
        self.calls.append("activate")
        FakeWindow.foreground = self

    def minimize(self) -> None:
        self.calls.append("minimize")

    def maximize(self) -> None:
        self.calls.append("maximize")

    def restore(self) -> None:
        self.calls.append("restore")
        FakeWindow.foreground = self


@pytest.fixture
def windows(monkeypatch: pytest.MonkeyPatch) -> List[FakeWindow]:
    FakeWindow.foreground = None
    wins = [
        FakeWindow("Visual Studio Code", active=True),
        FakeWindow("Spotify", minimized=True),
        FakeWindow(""),
        FakeWindow("Google Chrome"),
    ]
    monkeypatch.setattr(sys, "platform", "win32")
    monkeypatch.setattr(os_control, "_is_cloaked", lambda w: False)
    monkeypatch.setattr(
        os_control,
        "_window_module",
        lambda: types.SimpleNamespace(
            getAllWindows=lambda: wins,
            getActiveWindow=lambda: FakeWindow.foreground,
        ),
    )
    return wins


def test_window_list_skips_untitled(windows: List[FakeWindow]) -> None:
    result = WindowManagerTool().execute(action="list")
    assert result.success
    assert result.metadata["windows"] == [
        "Visual Studio Code",
        "Spotify",
        "Google Chrome",
    ]
    assert "[active]" in result.content
    assert "[minimized]" in result.content


def test_window_focus_restores_minimized(windows: List[FakeWindow]) -> None:
    result = WindowManagerTool().execute(action="focus", title="spot")
    assert result.success
    assert windows[1].calls == ["restore", "activate"]


def test_window_focus_falls_back_when_activate_blocked(
    windows: List[FakeWindow],
) -> None:
    def blocked() -> None:
        raise RuntimeError("SetForegroundWindow denied")

    windows[3].activate = blocked  # type: ignore[method-assign]
    result = WindowManagerTool().execute(action="focus", title="chrome")
    assert result.success
    assert windows[3].calls == ["minimize", "restore"]


def test_window_focus_fails_when_window_stays_behind(
    windows: List[FakeWindow],
) -> None:
    # Windows' foreground lock can make every attempt a silent no-op.
    for name in ("activate", "minimize", "restore"):
        setattr(windows[3], name, lambda: None)
    result = WindowManagerTool().execute(action="focus", title="chrome")
    assert not result.success
    assert "Google Chrome" in result.content


def test_window_skips_cloaked(
    windows: List[FakeWindow], monkeypatch: pytest.MonkeyPatch
) -> None:
    # Suspended UWP apps report as visible but are cloaked by DWM.
    monkeypatch.setattr(os_control, "_is_cloaked", lambda w: w.title == "Spotify")
    result = WindowManagerTool().execute(action="list")
    assert "Spotify" not in result.metadata["windows"]
    assert not WindowManagerTool().execute(action="focus", title="spot").success


def test_window_maximize(windows: List[FakeWindow]) -> None:
    WindowManagerTool().execute(action="maximize", title="CODE")
    assert windows[0].calls == ["maximize"]


def test_window_no_match(windows: List[FakeWindow]) -> None:
    result = WindowManagerTool().execute(action="minimize", title="notepad")
    assert not result.success


def test_window_requires_title(windows: List[FakeWindow]) -> None:
    assert not WindowManagerTool().execute(action="focus").success


def test_window_non_windows(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(sys, "platform", "linux")
    result = WindowManagerTool().execute(action="list")
    assert not result.success
