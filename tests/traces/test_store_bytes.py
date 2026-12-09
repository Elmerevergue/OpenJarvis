"""Gemini 3.x returns thought signatures as bytes; saving a trace must not crash."""

import base64

from openjarvis.core.types import StepType, Trace, TraceStep
from openjarvis.traces.store import TraceStore


def test_save_trace_with_bytes_in_messages_and_steps(tmp_path):
    store = TraceStore(str(tmp_path / "traces.db"))
    sig = b"\x00\xffsig"
    trace = Trace(
        query="que ventanas tengo abiertas",
        messages=[{"role": "assistant", "thought_signature": sig}],
        metadata={"raw": sig},
        steps=[
            TraceStep(
                step_type=StepType.GENERATE,
                timestamp=0.0,
                output={"tool_calls": [{"name": "window_manager", "sig": sig}]},
            )
        ],
    )

    store.save(trace)

    loaded = store.get(trace.trace_id)
    assert loaded is not None
    encoded = base64.b64encode(sig).decode("ascii")
    assert loaded.messages[0]["thought_signature"] == encoded
    assert loaded.steps[0].output["tool_calls"][0]["sig"] == encoded
