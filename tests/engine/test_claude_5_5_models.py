"""Claude Haiku 5.5 y Sonnet 5.5 están listados y tienen precio."""

import pytest

from openjarvis.engine.cloud import (
    _ANTHROPIC_MODELS,
    _is_anthropic_model,
    estimate_cost,
)


@pytest.mark.parametrize(
    ("model", "cost"),
    [
        # 1M de entrada + 1M de salida, en USD
        ("claude-haiku-5-5", 0.10 + 0.50),
        ("claude-sonnet-5-5", 2.00 + 10.00),
    ],
)
def test_claude_5_5_pricing(model, cost):
    assert estimate_cost(model, 1_000_000, 1_000_000) == pytest.approx(cost)


@pytest.mark.parametrize("model", ["claude-haiku-5-5", "claude-sonnet-5-5"])
def test_claude_5_5_listed_and_routed_to_anthropic(model):
    assert model in _ANTHROPIC_MODELS
    assert _is_anthropic_model(model)
