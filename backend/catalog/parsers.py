"""Parser for the segmented text format (plan §4.3).

    ##SEG B1-S1
    text...
    ##SEG B1-S2
    text...
"""

import re

from .models import SEGMENT_KEY_RE

MARKER = re.compile(r"^##SEG\s+(\S+)\s*$")
KEY = re.compile(SEGMENT_KEY_RE)
MAX_SEGMENT_CHARS = 20000


class ParseError(ValueError):
    pass


def parse_segmented_text(text: str):
    """Return [{"key", "text"}] in file order or raise ParseError("Line N: ...")."""
    if text.startswith("﻿"):
        text = text[1:]
    segments = []
    current = None
    seen_marker = False
    for lineno, raw in enumerate(text.splitlines(), start=1):
        line = raw.rstrip("\r")
        m = MARKER.match(line.strip())
        if m:
            seen_marker = True
            key = m.group(1)
            if not KEY.match(key):
                raise ParseError(f"Line {lineno}: invalid segment key '{key}'.")
            if any(s["key"] == key for s in segments):
                raise ParseError(f"Line {lineno}: duplicate segment key '{key}'.")
            current = {"key": key, "lines": [], "line": lineno}
            segments.append(current)
            continue
        if not seen_marker:
            if line.strip() == "":
                continue
            raise ParseError(f"Line {lineno}: the file must start with '##SEG <key>'.")
        current["lines"].append(line)
    if not segments:
        raise ParseError("Line 1: the file must start with '##SEG <key>'.")
    result = []
    for s in segments:
        body = "\n".join(s["lines"]).strip()
        if not body:
            raise ParseError(f"Line {s['line']}: segment '{s['key']}' is empty.")
        if len(body) > MAX_SEGMENT_CHARS:
            raise ParseError(f"Line {s['line']}: segment '{s['key']}' is longer than {MAX_SEGMENT_CHARS} characters.")
        result.append({"key": s["key"], "text": body})
    return result


def validate_segment_list(items):
    """Validate a JSON list of {"key", "text"} with the same rules."""
    if not isinstance(items, list) or not items:
        raise ParseError("Item 1: at least one segment is required.")
    seen = set()
    result = []
    for i, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            raise ParseError(f"Item {i}: must be an object with 'key' and 'text'.")
        key = str(item.get("key", ""))
        body = str(item.get("text", "")).strip()
        if not KEY.match(key):
            raise ParseError(f"Item {i}: invalid segment key '{key}'.")
        if key in seen:
            raise ParseError(f"Item {i}: duplicate segment key '{key}'.")
        if not body:
            raise ParseError(f"Item {i}: segment '{key}' is empty.")
        seen.add(key)
        result.append({"key": key, "text": body})
    return result
