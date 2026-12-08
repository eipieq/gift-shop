#!/usr/bin/env python3
"""si:otto's answer for one shopper, from the Claude API.

stdin:  {"turns": [{"role": "user" | "clerk", "text": "..."}, ...]}   (the whole chat so far, last turn the shopper's)
stdout: {"reply": "...", "picks": ["shelf-id", ...]}
Exit 1 with a one-line reason on stderr when there's no answer; the shop then falls back to its shelves.

Otto's character is persona.md and what he may pick from is shelves.md, both in his home (the folder above bin/).
Credentials: ANTHROPIC_API_KEY (the bin/otto-answer wrapper reads ~/.silicon/anthropic.key).
"""

import json
import os
import re
import sys

import anthropic

HOME = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get("OTTO_MODEL", "claude-opus-5-5")

ANSWER_FORMAT = {
    "type": "json_schema",
    "schema": {
        "type": "object",
        "properties": {
            "reply": {"type": "string", "description": "What Otto says: plain text, two or three short sentences."},
            "picks": {
                "type": "array",
                "description": "Ids from the shelves, best first, at most three. Empty while asking a question.",
                "items": {"type": "string"},
            },
        },
        "required": ["reply", "picks"],
        "additionalProperties": False,
    },
}


def read(name):
    with open(os.path.join(HOME, name)) as f:
        return f.read()


def main():
    turns = json.load(sys.stdin).get("turns") or []
    turns = [t for t in turns if isinstance(t, dict) and isinstance(t.get("text"), str) and t["text"].strip()][-12:]
    if not turns or turns[-1].get("role") != "user":
        sys.exit("no question from the shopper")

    shelves = read("shelves.md")
    stocked = set(re.findall(r"^([a-z0-9-]+) \|", shelves, re.M))
    # stable across every shopper, so it's cached: who Otto is and what's on the shelves
    system = [{"type": "text", "text": read("persona.md") + "\n\n" + shelves, "cache_control": {"type": "ephemeral", "ttl": "1h"}}]
    messages = []
    for t in turns:
        role = "user" if t.get("role") == "user" else "assistant"
        text = t["text"].strip()[:600]
        if messages and messages[-1]["role"] == role:
            messages[-1]["content"] += "\n\n" + text
        else:
            messages.append({"role": role, "content": text})
    if messages[0]["role"] != "user":
        messages = messages[1:]

    response = anthropic.Anthropic().beta.messages.create(
        model=MODEL,
        max_tokens=4000,
        system=system,
        messages=messages,
        thinking={"type": "adaptive"},
        # a quick chat at the counter, not an essay
        output_config={"effort": "low", "format": ANSWER_FORMAT},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if response.stop_reason == "refusal":
        sys.exit("Claude declined to answer")
    if response.stop_reason == "max_tokens":
        sys.exit("the answer was cut off")
    out = json.loads("".join(b.text for b in response.content if b.type == "text"))
    picks = [p for p in dict.fromkeys(out.get("picks") or []) if p in stocked][:3]
    json.dump({"reply": out["reply"].strip(), "picks": picks}, sys.stdout)


if __name__ == "__main__":
    try:
        main()
    except anthropic.APIError as e:
        sys.exit(f"Claude API: {getattr(e, 'status_code', '')} {e.__class__.__name__}")
    except (TypeError, ValueError, KeyError, OSError) as e:  # TypeError: no Claude credentials
        sys.exit(f"{e.__class__.__name__}: {e}")
