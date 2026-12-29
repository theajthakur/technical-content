"""Session loader for Apna College (LearnWorlds) API calls.

Parses Chrome DevTools header dumps saved in ``docs/mysession.txt`` (either
alternating ``name`` / ``value`` lines or ``name: value`` lines) and builds an
authenticated ``requests.Session``.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict, Tuple

import requests

# Request headers we want to forward directly.
ALLOWED_REQUEST_HEADERS = {
    "accept",
    "accept-language",
    "content-type",
    "csrf-token",
    "origin",
    "referer",
    "sec-ch-ua",
    "sec-ch-ua-mobile",
    "sec-ch-ua-platform",
    "sec-fetch-dest",
    "sec-fetch-mode",
    "sec-fetch-site",
    "token",
    "user-agent",
    "x-requested-with",
}

DEFAULT_BASE_URL = "https://www.apnacollege.in"


def parse_header_dump(raw_text: str) -> Tuple[Dict[str, str], str]:
    """Parse a raw DevTools header dump into ``(request_headers, cookie_header)``.

    Chrome DevTools' "Copy all" / selection paste puts response headers first,
    followed by request headers starting at ``:authority`` (or ``:method``).
    We extract only the request headers section.
    """
    lines = [line.strip() for line in raw_text.splitlines() if line.strip()]

    # Locate the start of HTTP/2 request pseudo-headers if present.
    req_start = 0
    for idx, line in enumerate(lines):
        low = line.lower()
        if low.startswith(":authority") or low.startswith(":method"):
            req_start = idx
            break

    req_lines = lines[req_start:]
    raw_headers: Dict[str, str] = {}

    i = 0
    while i < len(req_lines):
        line = req_lines[i]
        # Skip HTTP/2 pseudo-headers.
        if line.startswith(":"):
            if ":" in line[1:]:
                # ':authority: www.example.com' single-line format
                i += 1
            else:
                # ':authority' on one line, value on the next
                i += 2
            continue

        if ":" in line and (i + 1 >= len(req_lines) or ":" in req_lines[i + 1] or line.count(": ") >= 1):
            key, val = line.split(":", 1)
            key = key.strip().lower()
            val = val.strip()
            if key and val:
                raw_headers[key] = val
                i += 1
                continue

        # Alternating 'header-name' / 'header-value' lines (Chrome DevTools format).
        if i + 1 < len(req_lines):
            key = line.lower()
            val = req_lines[i + 1]
            raw_headers[key] = val
            i += 2
        else:
            break

    cookie_header = raw_headers.pop("cookie", "")
    filtered_headers = {
        k: v for k, v in raw_headers.items() if k in ALLOWED_REQUEST_HEADERS
    }

    # Ensure requests only advertises encodings it can decode natively.
    filtered_headers["accept-encoding"] = "gzip, deflate"

    # Guarantee sensible defaults for JSON API requests.
    filtered_headers.setdefault("accept", "application/json")
    filtered_headers.setdefault("origin", DEFAULT_BASE_URL)
    filtered_headers.setdefault("referer", f"{DEFAULT_BASE_URL}/start")

    return filtered_headers, cookie_header


def parse_cookie_header(cookie_header: str) -> Dict[str, str]:
    """Split a raw ``Cookie`` header into a dict of name -> value."""
    cookies: Dict[str, str] = {}
    for part in cookie_header.split(";"):
        part = part.strip()
        if not part or "=" not in part:
            continue
        name, value = part.split("=", 1)
        cookies[name.strip()] = value.strip()
    return cookies


def build_session(session_file: Path, base_url: str = DEFAULT_BASE_URL) -> requests.Session:
    """Create a ``requests.Session`` seeded with headers and cookies from file."""
    if not session_file.exists():
        raise FileNotFoundError(
            f"Session file not found: {session_file}. "
            "Export request headers from Chrome DevTools into docs/mysession.txt."
        )

    raw_text = session_file.read_text(encoding="utf-8")
    headers, cookie_header = parse_header_dump(raw_text)

    if not cookie_header and "token" not in headers:
        raise ValueError(
            f"No 'cookie' or 'token' header found in {session_file}. "
            "Make sure you copied the Request Headers from DevTools."
        )

    sess = requests.Session()
    sess.headers.update(headers)

    # Seed cookies into the session jar for the target domain.
    domain = base_url.replace("https://", "").replace("http://", "").split("/")[0]
    for name, value in parse_cookie_header(cookie_header).items():
        sess.cookies.set(name, value, domain=domain)

    return sess
