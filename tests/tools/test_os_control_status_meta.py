"""system_status expone datos crudos para el panel (/v1/pc/status)."""

import pytest

from openjarvis.tools.os_control import SystemStatusTool


def test_status_metadata_includes_ram_bytes():
    pytest.importorskip("psutil")
    result = SystemStatusTool().execute()
    assert result.success
    meta = result.metadata
    assert meta["ram_total_bytes"] > 0
    assert 0 < meta["ram_used_bytes"] <= meta["ram_total_bytes"]


def test_status_metadata_battery_plugged_is_bool_when_present():
    pytest.importorskip("psutil")
    meta = SystemStatusTool().execute().metadata
    if "battery_percent" in meta:
        assert isinstance(meta["battery_plugged"], bool)
