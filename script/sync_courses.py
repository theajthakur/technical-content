#!/usr/bin/env python3
"""Step-by-step course sync automation for Apna College -> PostgreSQL.

Workflow (following docs/step1.txt):
  1. POST /api/learner/products                      -> discover all courses
  2. GET  /api/course/<courseid>?contents&path-player -> fetch sections & units
  3. Extract videos (+ Wistia multi-res streams), PDFs, notes, slides & links
  4. Upsert everything idempotently into PostgreSQL (using DATABASE_URL in .env)

Usage examples:
  python script/sync_courses.py --init-db
  python script/sync_courses.py --inspect
  python script/sync_courses.py --course aptitude-qs-library
  python script/sync_courses.py --dry-run --skip-wistia
  python script/sync_courses.py
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple
from urllib.parse import parse_qs, urlparse

import requests

# Allow running both as `python script/sync_courses.py` and from repo root.
SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import db  # noqa: E402
from session import DEFAULT_BASE_URL, build_session  # noqa: E402

WISTIA_ID_PATTERNS = [
    re.compile(r"fast\.wistia\.(?:net|com)/embed/medias/([a-zA-Z0-9]+)"),
    re.compile(r"fast\.wistia\.(?:net|com)/embed/iframe/([a-zA-Z0-9]+)"),
    re.compile(r"wistia_async_([a-zA-Z0-9]+)"),
    re.compile(r"medias/([a-zA-Z0-9]{10})\.(?:jsonp|json|m3u8)"),
]
VIMEO_PATTERN = re.compile(r"vimeo\.com/(?:video/)?(\d+)")
YOUTUBE_PATTERN = re.compile(
    r"(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/)([a-zA-Z0-9_-]{11})"
)
HREF_PATTERN = re.compile(r"""href=["'](https?://[^"'>\s]+)["']""", re.IGNORECASE)
PDF_URL_PATTERN = re.compile(r"""(https?://[^"'>\s]+\.pdf(?:\?[^"'>\s]*)?)""", re.IGNORECASE)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _first_str(obj: Dict[str, Any], *keys: str) -> Optional[str]:
    for key in keys:
        val = obj.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return None


def _first_int(obj: Dict[str, Any], *keys: str) -> Optional[int]:
    for key in keys:
        val = obj.get(key)
        if isinstance(val, bool):
            continue
        if isinstance(val, (int, float)):
            return int(val)
        if isinstance(val, str) and val.strip().isdigit():
            return int(val.strip())
    return None


def _slug_from_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    parsed = urlparse(url)
    qs = parse_qs(parsed.query)
    if "courseid" in qs and qs["courseid"]:
        return qs["courseid"][0].strip()
    parts = [p for p in parsed.path.split("/") if p]
    if parts:
        return parts[-1].strip()
    return None


def _looks_like_html(text: str) -> bool:
    sample = text.lstrip()[:200].lower()
    return sample.startswith("<!doctype html") or sample.startswith("<html")


def _request_json(
    session: requests.Session,
    method: str,
    url: str,
    *,
    json_body: Optional[Dict[str, Any]] = None,
    timeout: int = 30,
) -> Any:
    resp = session.request(method=method, url=url, json=json_body, timeout=timeout)
    if resp.status_code in (401, 403):
        raise RuntimeError(
            f"HTTP {resp.status_code} from {url}. Your session in docs/mysession.txt "
            "may have expired — copy fresh Request Headers from Chrome DevTools."
        )
    if _looks_like_html(resp.text):
        raise RuntimeError(
            f"Received HTML instead of JSON from {url} (status {resp.status_code}). "
            "Session expired or blocked by Cloudflare challenge; refresh docs/mysession.txt."
        )
    resp.raise_for_status()
    return resp.json()


def _save_debug(debug_dir: Path, name: str, data: Any) -> None:
    debug_dir.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r"[^a-zA-Z0-9._-]+", "_", name)
    path = debug_dir / f"{safe_name}.json"
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, default=str), encoding="utf-8")


def _guess_resource_type(url: str, hint: Optional[str] = None, mime: Optional[str] = None) -> str:
    h = (hint or "").lower()
    m = (mime or "").lower()
    u = url.lower().split("?", 1)[0]

    if "pdf" in h or "pdf" in m or u.endswith(".pdf"):
        return "pdf"
    if any(k in h for k in ("slide", "ppt", "presentation")) or u.endswith((".ppt", ".pptx")):
        return "slide"
    if any(k in h for k in ("note", "doc", "ebook", "sheet", "worksheet")) or u.endswith((".doc", ".docx", ".md")):
        return "note"
    if any(k in h for k in ("subtitle", "caption", "vtt", "srt")) or u.endswith((".vtt", ".srt")):
        return "subtitle"
    if "transcript" in h:
        return "transcript"
    if any(k in h for k in ("code", "github", "repo", "zip", "source")) or u.endswith((".zip", ".tar", ".gz", ".ipynb")):
        return "code"
    if "download" in h:
        return "download"
    if "attach" in h:
        return "attachment"
    if "drive.google.com" in u or "docs.google.com" in u or "notion.so" in u:
        return "note"
    return "link" if url.startswith(("http://", "https://")) else "other"


def _filename_from_url(url: str) -> Optional[str]:
    path = urlparse(url).path
    name = path.rsplit("/", 1)[-1].strip()
    return name or None


# ---------------------------------------------------------------------------
# Step 1: Discover courses from /api/learner/products
# ---------------------------------------------------------------------------

def _iter_product_dicts(payload: Any) -> Iterable[Dict[str, Any]]:
    """Yield candidate product/course dicts from varying LearnWorlds responses."""
    if isinstance(payload, list):
        for item in payload:
            if isinstance(item, dict):
                yield item
        return
    if not isinstance(payload, dict):
        return

    for key in ("products", "courses", "data", "objects", "items", "results"):
        val = payload.get(key)
        if isinstance(val, list):
            for item in val:
                if isinstance(item, dict):
                    yield item
            return
        if isinstance(val, dict):
            # e.g. data: { courses: [...] } or data: { "id": {...} }
            nested = list(_iter_product_dicts(val))
            if nested:
                yield from nested
                return

    # Fallback: dict mapping product IDs -> product objects
    dict_values = [v for v in payload.values() if isinstance(v, dict)]
    if dict_values:
        yield from dict_values


def normalize_course(raw: Dict[str, Any], base_url: str = DEFAULT_BASE_URL) -> Optional[Dict[str, Any]]:
    """Normalize a raw product/course object into our ``courses`` table shape."""
    title = _first_str(raw, "title", "name", "courseTitle", "label")
    player_url = _first_str(raw, "url", "link", "playerUrl", "pathPlayerUrl", "accessUrl")
    course_slug = (
        _first_str(raw, "titleId", "title_id", "course_id", "courseId", "courseid", "slug")
        or _slug_from_url(player_url)
        or _first_str(raw, "id", "_id")
    )

    # Ignore non-course entries that lack both slug and title.
    if not course_slug or not title:
        return None

    product_type = (_first_str(raw, "type", "productType", "kind") or "course").lower()

    # Build canonical path-player URL when missing.
    if not player_url:
        player_url = f"{base_url}/path-player?courseid={course_slug}"
    elif player_url.startswith("/"):
        player_url = f"{base_url}{player_url}"

    # Extract category / instructor cleanly if nested or string.
    categories = raw.get("categories") or raw.get("category")
    category_str: Optional[str] = None
    if isinstance(categories, str):
        category_str = categories.strip()
    elif isinstance(categories, list) and categories:
        first = categories[0]
        category_str = first if isinstance(first, str) else _first_str(first, "name", "title") if isinstance(first, dict) else None

    instructor = _first_str(raw, "instructor", "author", "teacher")
    if not instructor and isinstance(raw.get("instructors"), list) and raw["instructors"]:
        inst = raw["instructors"][0]
        instructor = inst if isinstance(inst, str) else _first_str(inst, "name", "title") if isinstance(inst, dict) else None

    thumbnail = _first_str(raw, "thumbnail", "thumbnailUrl", "image", "imageUrl", "cover", "courseImage")

    return {
        "course_slug": course_slug,
        "external_id": _first_str(raw, "id", "_id", "productId", "product_id"),
        "title": title,
        "description": _first_str(raw, "description", "shortDescription", "summary"),
        "product_type": product_type,
        "category": category_str,
        "thumbnail_url": thumbnail,
        "player_url": player_url,
        "instructor": instructor,
        "is_active": bool(raw.get("active", raw.get("isActive", True))),
        "raw_data": raw,
    }


DEFAULT_PRODUCTS_PAYLOAD: Dict[str, Any] = {
    "types": ["course"],
    "fields": (
        "id,title,titleId,description,courseImage,categories,authors,"
        "access,type,status,keywords,price,originalPrice,created,modified,"
        "short_url,progress"
    ),
    "owned": "true",
    "page": 1,
    "limit": 100,
}


def fetch_courses(
    session: requests.Session,
    base_url: str,
    products_payload: Optional[Dict[str, Any]] = None,
    save_debug_dir: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    url = f"{base_url}/api/learner/products"
    body = products_payload if products_payload is not None else DEFAULT_PRODUCTS_PAYLOAD
    data = _request_json(session, "POST", url, json_body=body)

    if save_debug_dir:
        _save_debug(save_debug_dir, "learner_products", data)

    seen: set[str] = set()
    courses: List[Dict[str, Any]] = []
    for raw in _iter_product_dicts(data):
        normalized = normalize_course(raw, base_url=base_url)
        if not normalized:
            continue
        slug = normalized["course_slug"]
        if slug in seen:
            continue
        seen.add(slug)
        courses.append(normalized)
    return courses


# ---------------------------------------------------------------------------
# Step 2: Fetch & parse course contents from /api/course/<slug>?contents&path-player
# ---------------------------------------------------------------------------

def fetch_course_contents(
    session: requests.Session,
    base_url: str,
    course_slug: str,
    save_debug_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    url = f"{base_url}/api/course/{course_slug}?contents&path-player"
    data = _request_json(session, "GET", url)
    if save_debug_dir:
        _save_debug(save_debug_dir, f"course_{course_slug}", data)
    return data if isinstance(data, dict) else {"objects": data}


def _extract_video_info(unit: Dict[str, Any]) -> Tuple[Optional[str], Optional[str], Optional[str], Optional[str]]:
    """Return ``(provider, external_video_id, video_url, embed_url)``."""
    blob_parts: List[str] = []
    for key in ("url", "videoUrl", "video_url", "source", "sourceUrl", "embed", "embedUrl", "html", "content", "iframe", "hls_url", "m3u8"):
        val = unit.get(key)
        if isinstance(val, str) and val:
            blob_parts.append(val)
    # Also scan nested `video` / `media` / `data` dicts if present.
    for key in ("video", "media", "data", "details", "meta"):
        nested = unit.get(key)
        if isinstance(nested, dict):
            for nk in ("id", "hashed_id", "hashedId", "url", "embed", "embedUrl", "wistiaId", "sourceId", "hls_url", "src"):
                nv = nested.get(nk)
                if isinstance(nv, str) and nv:
                    blob_parts.append(nv)

    blob = "\n".join(blob_parts)

    # Explicit video ID hints (LearnWorlds uses `sourceid` for Wistia and `vimeoid` for Vimeo)
    provider = _first_str(unit, "videoProvider", "video_provider", "sourceType", "provider")
    source_id = _first_str(unit, "sourceid", "sourceId", "source_id")
    vimeo_id = _first_str(unit, "vimeoid", "vimeoId", "vimeo_id")
    unit_kind = (_first_str(unit, "type") or "").lower()

    if vimeo_id:
        return ("vimeo", vimeo_id, _first_str(unit, "videoUrl", "video_url"), f"https://player.vimeo.com/video/{vimeo_id}")
    if source_id and (unit_kind == "wistia" or (provider and "wistia" in provider.lower())):
        return ("wistia", source_id, _first_str(unit, "videoUrl", "video_url"), f"https://fast.wistia.net/embed/iframe/{source_id}")

    explicit_vid = _first_str(unit, "wistiaId", "wistia_id", "videoId", "video_id") or source_id
    if isinstance(unit.get("video"), dict):
        explicit_vid = explicit_vid or _first_str(unit["video"], "hashed_id", "hashedId", "wistiaId", "id")
        provider = provider or _first_str(unit["video"], "provider", "type")

    direct_video_url = _first_str(unit, "videoUrl", "video_url", "hls_url", "m3u8")
    embed_url = _first_str(unit, "embedUrl", "embed_url", "iframe")

    # Wistia detection
    for pat in WISTIA_ID_PATTERNS:
        m = pat.search(blob)
        if m:
            wid = m.group(1)
            return ("wistia", wid, direct_video_url, f"https://fast.wistia.net/embed/iframe/{wid}")

    if (provider and "wistia" in provider.lower()) and explicit_vid:
        return ("wistia", explicit_vid, direct_video_url, f"https://fast.wistia.net/embed/iframe/{explicit_vid}")

    # Vimeo detection
    m = VIMEO_PATTERN.search(blob)
    if m:
        vid = m.group(1)
        return ("vimeo", vid, direct_video_url, f"https://player.vimeo.com/video/{vid}")

    # YouTube detection
    m = YOUTUBE_PATTERN.search(blob)
    if m:
        yid = m.group(1)
        return ("youtube", yid, direct_video_url, f"https://www.youtube.com/embed/{yid}")

    # Direct MP4 / M3U8 / Wistia delivery URL
    for candidate in blob_parts:
        low = candidate.lower()
        if any(ext in low for ext in (".mp4", ".m3u8", "wistia.com/deliveries/")):
            prov = "hls" if ".m3u8" in low else ("wistia" if "wistia" in low else "native")
            return (prov, explicit_vid, candidate, embed_url)

    return (provider.lower() if provider else None, explicit_vid, direct_video_url, embed_url)


def fetch_wistia_streams(wistia_id: str, timeout: int = 15) -> List[Dict[str, Any]]:
    """Fetch multi-resolution stream URLs from Wistia's public embed JSON."""
    url = f"https://fast.wistia.com/embed/medias/{wistia_id}.json"
    try:
        resp = requests.get(url, timeout=timeout)
        if resp.status_code != 200:
            return []
        payload = resp.json()
    except Exception:
        return []

    assets = payload.get("media", {}).get("assets", [])
    streams: List[Dict[str, Any]] = []
    for asset in assets:
        if not isinstance(asset, dict):
            continue
        asset_url = asset.get("url")
        ctype = (asset.get("content_type") or "").lower()
        atype = (asset.get("type") or "").lower()
        if not asset_url:
            continue
        # Keep video streams (skip storyboard / still images unless nothing else exists).
        if not (ctype.startswith("video/") or "video" in atype or "hls" in atype or asset_url.endswith((".bin", ".mp4", ".m3u8"))):
            continue
        height = _first_int(asset, "height")
        width = _first_int(asset, "width")
        label = asset.get("display_name") or (f"{height}p" if height else atype or "video")
        fmt = "m3u8" if asset_url.endswith(".m3u8") else ("mp4" if "mp4" in ctype or asset_url.endswith(".mp4") else "bin")
        streams.append(
            {
                "quality_label": str(label),
                "width": width,
                "height": height,
                "url": asset_url,
                "format": fmt,
                "content_type": asset.get("content_type"),
                "bitrate_kbps": _first_int(asset, "bitrate"),
                "file_size_bytes": _first_int(asset, "size", "fileSize"),
                "is_primary": False,
                "raw_data": asset,
            }
        )

    # Mark the highest-resolution stream as primary.
    if streams:
        streams.sort(key=lambda s: ((s.get("height") or 0), (s.get("width") or 0), (s.get("bitrate_kbps") or 0)), reverse=True)
        streams[0]["is_primary"] = True
    return streams


def _extract_resources(unit: Dict[str, Any], unit_type: str, content_html: Optional[str]) -> List[Dict[str, Any]]:
    """Collect PDFs, notes, slides, downloads, subtitles, transcripts & embedded links."""
    resources: List[Dict[str, Any]] = []
    seen_urls: set[str] = set()

    def _add(
        url: Optional[str],
        *,
        resource_type: Optional[str] = None,
        title: Optional[str] = None,
        mime_type: Optional[str] = None,
        file_size_bytes: Optional[int] = None,
        is_downloadable: bool = False,
        raw_item: Optional[Dict[str, Any]] = None,
    ) -> None:
        if not url or not isinstance(url, str):
            return
        clean = html_lib.unescape(url.strip())
        if not clean.startswith(("http://", "https://")) or clean in seen_urls:
            return
        seen_urls.add(clean)
        resources.append(
            {
                "resource_type": resource_type or _guess_resource_type(clean, title, mime_type),
                "title": title or _filename_from_url(clean),
                "url": clean,
                "file_name": _filename_from_url(clean),
                "mime_type": mime_type,
                "file_size_bytes": file_size_bytes,
                "is_downloadable": is_downloadable,
                "raw_data": raw_item or {},
            }
        )

    # 1. Direct file/PDF/link fields on the unit itself
    for key in ("pdf", "pdfUrl", "pdf_url", "fileUrl", "file_url", "downloadUrl", "download_url", "documentUrl", "slidesUrl", "externalUrl", "link"):
        val = unit.get(key)
        if isinstance(val, str):
            rtype = "pdf" if "pdf" in key.lower() or unit_type == "pdf" else _guess_resource_type(val, key)
            _add(
                val,
                resource_type=rtype,
                title=_first_str(unit, "fileName", "file_name", "title"),
                is_downloadable=key in ("pdf", "pdfUrl", "pdf_url", "fileUrl", "file_url", "downloadUrl", "download_url"),
            )
        elif isinstance(val, dict):
            # LearnWorlds stores PDF details in unit["data"]["pdf_full"] / pdf_name
            if val.get("pdf_full"):
                _add(
                    val.get("pdf_full"),
                    resource_type="pdf",
                    title=_first_str(val, "pdf_name", "title", "name") or _first_str(unit, "title"),
                    is_downloadable=True,
                    raw_item=val,
                )
            u = _first_str(val, "url", "href", "src", "downloadUrl", "fileUrl")
            _add(
                u,
                resource_type=_guess_resource_type(u or "", _first_str(val, "type", "title", "name"), _first_str(val, "mimeType", "mime_type", "content_type")),
                title=_first_str(val, "title", "name", "label", "fileName"),
                mime_type=_first_str(val, "mimeType", "mime_type", "content_type"),
                file_size_bytes=_first_int(val, "size", "fileSize", "file_size_bytes"),
                is_downloadable=True,
                raw_item=val,
            )

    # 1b. LearnWorlds nested `data.pdf_full` (when objectType == 'pdf')
    nested_data = unit.get("data")
    if isinstance(nested_data, dict):
        if isinstance(nested_data.get("pdf_full"), str):
            _add(
                nested_data["pdf_full"],
                resource_type="pdf",
                title=_first_str(nested_data, "pdf_name") or _first_str(unit, "title"),
                mime_type="application/pdf",
                is_downloadable=True,
                raw_item=nested_data,
            )
        elif isinstance(nested_data.get("url"), str) and unit_type in ("pdf", "download", "ebook"):
            _add(
                nested_data["url"],
                resource_type=_guess_resource_type(nested_data["url"], unit_type),
                title=_first_str(unit, "title"),
                is_downloadable=unit_type in ("pdf", "download"),
                raw_item=nested_data,
            )

    # 2. List fields (attachments, resources, materials, documents, files, subtitles, captions)
    for list_key in ("attachments", "resources", "materials", "documents", "files", "downloads", "subtitles", "captions", "transcripts"):
        items = unit.get(list_key)
        if not isinstance(items, list):
            continue
        for item in items:
            if isinstance(item, str):
                _add(item, resource_type=_guess_resource_type(item, list_key), is_downloadable=list_key in ("attachments", "downloads", "files"))
            elif isinstance(item, dict):
                u = _first_str(item, "url", "href", "src", "downloadUrl", "fileUrl", "link")
                mime = _first_str(item, "mimeType", "mime_type", "content_type")
                name = _first_str(item, "title", "name", "label", "fileName", "file_name")
                hint = _first_str(item, "type", "kind") or list_key
                _add(
                    u,
                    resource_type=_guess_resource_type(u or "", hint, mime),
                    title=name,
                    mime_type=mime,
                    file_size_bytes=_first_int(item, "size", "fileSize", "file_size_bytes"),
                    is_downloadable=list_key in ("attachments", "downloads", "files", "documents"),
                    raw_item=item,
                )

    # 3. Embedded PDF / Drive / Notion / GitHub links inside HTML content or description
    html_sources = [content_html or "", _first_str(unit, "description", "notes", "summary") or ""]
    for src in html_sources:
        if not src:
            continue
        for match in PDF_URL_PATTERN.findall(src):
            _add(match, resource_type="pdf", is_downloadable=True)
        for href in HREF_PATTERN.findall(src):
            low = href.lower()
            if any(token in low for token in (".pdf", "drive.google.com", "docs.google.com", "notion.so", "github.com", ".pptx", ".docx", ".zip")):
                _add(href, resource_type=_guess_resource_type(href))

    return resources


def _normalize_unit_type(raw_type: Optional[str]) -> str:
    t = (raw_type or "unknown").lower().strip()
    if t in ("video", "ivideo", "videopdf", "wistia", "vimeo", "youtube", "media", "lecture"):
        return "video"
    if t in ("pdf", "pdfnew"):
        return "pdf"
    if t in ("ebook", "pbebook", "book"):
        return "ebook"
    if t in ("text", "html", "article", "note", "notes", "post"):
        return "text"
    if t in ("quiz", "assessment", "assessmentv2", "exam", "test"):
        return "quiz"
    if t in ("assignment", "homework", "project"):
        return "assignment"
    if t in ("audio", "podcast"):
        return "audio"
    if t in ("link", "embed", "external", "iframe"):
        return "link"
    if t in ("download", "file", "attachment"):
        return "download"
    if t in ("live", "webinar", "livesession", "zoom"):
        return "live"
    return t or "unknown"


def parse_course_objects(
    payload: Dict[str, Any],
    course_slug: str,
    base_url: str = DEFAULT_BASE_URL,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Parse LearnWorlds ``/api/course/<slug>?contents&path-player`` into ``(sections, units)``.

    Handles:
    - Real Apna College / LearnWorlds shape:
      ``payload["course"]["sections"]`` (dict keyed by section titleId with ``learningPath``)
      joined with ``payload["course"]["videos"]``, ``payload["course"]["objects"]``,
      and ``payload["course"]["ebooks"]`` (dicts keyed by unit id).
    - Generic nested list shape (``objects`` -> ``learningUnits``) and flat list shape.
    """
    sections: List[Dict[str, Any]] = []
    units: List[Dict[str, Any]] = []

    current_section_ext_id: Optional[str] = None
    sec_pos = 0
    unit_pos = 0

    def _build_unit(raw_u: Dict[str, Any], sec_ext_id: Optional[str], pos: int) -> Dict[str, Any]:
        ext_id = _first_str(raw_u, "id", "_id", "unitId", "unit_id", "identifier") or f"{course_slug}-unit-{pos}"
        title = _first_str(raw_u, "title", "unitTitle", "name", "label") or f"Unit {pos + 1}"
        unit_type = _normalize_unit_type(_first_str(raw_u, "objectType", "type", "unitType", "kind", "contentType"))
        content_html = _first_str(raw_u, "content", "html", "body", "notes", "text")
        video_provider, ext_vid, video_url, embed_url = _extract_video_info(raw_u)
        resources = _extract_resources(raw_u, unit_type, content_html)

        # If a unit is labeled unknown but has video metadata, classify as video.
        if unit_type == "unknown" and (video_provider or video_url or embed_url):
            unit_type = "video"
        elif unit_type == "unknown" and any(r["resource_type"] == "pdf" for r in resources):
            unit_type = "pdf"

        player_url = f"{base_url}/path-player?courseid={course_slug}&unit={ext_id}"
        return {
            "external_id": ext_id,
            "section_external_id": sec_ext_id,
            "title": title,
            "unit_type": unit_type,
            "description": _first_str(raw_u, "description", "summary", "shortDescription"),
            "position": pos,
            "duration_seconds": _first_int(raw_u, "duration", "durationSeconds", "duration_seconds", "length"),
            "player_url": player_url,
            "video_provider": video_provider,
            "external_video_id": ext_vid,
            "video_url": video_url,
            "embed_url": embed_url,
            "thumbnail_url": _first_str(raw_u, "thumbnail", "thumbnailUrl", "image", "poster"),
            "content_html": content_html,
            "is_free_preview": bool(raw_u.get("isFree", raw_u.get("freePreview", raw_u.get("preview", False)))),
            "is_completed": bool(raw_u.get("completed", raw_u.get("isCompleted", False))),
            "resources": resources,
            "raw_data": raw_u,
        }

    # --- Primary path: real LearnWorlds { "course": { "sections": {...}, "videos": {...}, "objects": {...} } } ---
    course_obj = payload.get("course") if isinstance(payload.get("course"), dict) else None
    if course_obj and isinstance(course_obj.get("sections"), dict):
        videos_map = course_obj.get("videos") if isinstance(course_obj.get("videos"), dict) else {}
        objects_map = course_obj.get("objects") if isinstance(course_obj.get("objects"), dict) else {}
        ebooks_raw = course_obj.get("ebooks")
        ebooks_map = ebooks_raw if isinstance(ebooks_raw, dict) else {}

        for sec_key, sec in course_obj["sections"].items():
            if not isinstance(sec, dict):
                continue
            sec_ext_id = _first_str(sec, "titleId", "id") or str(sec_key)
            sections.append(
                {
                    "external_id": sec_ext_id,
                    "title": _first_str(sec, "title", "name") or sec_ext_id,
                    "description": _first_str(sec, "description", "summary"),
                    "position": sec_pos,
                    "is_locked": str(sec.get("access") or "").lower() == "locked",
                    "is_visible": bool(sec.get("visible", sec.get("isVisible", True))),
                    "raw_data": {k: v for k, v in sec.items() if k != "learningPath"},
                }
            )
            sec_pos += 1

            for lp_item in sec.get("learningPath") or []:
                if not isinstance(lp_item, dict):
                    continue
                uid = _first_str(lp_item, "id", "_id")
                merged: Dict[str, Any] = dict(lp_item)

                # Merge richer metadata from course.objects, course.videos, or course.ebooks
                if uid and isinstance(objects_map.get(uid), dict):
                    merged.update(objects_map[uid])
                if uid and isinstance(videos_map.get(uid), dict):
                    merged.update(videos_map[uid])
                if uid and isinstance(ebooks_map.get(uid), dict):
                    merged.update(ebooks_map[uid])

                # Preserve learningPath attachments if overwritten by empty list
                lp_attachments = lp_item.get("attachments") or []
                if lp_attachments and not merged.get("attachments"):
                    merged["attachments"] = lp_attachments

                # Preserve unitTitle if title missing
                if not merged.get("title") and lp_item.get("unitTitle"):
                    merged["title"] = lp_item["unitTitle"]

                # Preserve image from learningPath if object/video has none
                if not merged.get("image") and lp_item.get("image"):
                    merged["image"] = lp_item["image"]

                units.append(_build_unit(merged, sec_ext_id, unit_pos))
                unit_pos += 1

        return sections, units

    # --- Fallback path: generic nested or flat `objects` list ---
    objects = payload.get("objects")
    if not isinstance(objects, list):
        nested_data = payload.get("data")
        if isinstance(nested_data, dict) and isinstance(nested_data.get("objects"), list):
            objects = nested_data["objects"]
        else:
            objects = []

    for item in objects:
        if not isinstance(item, dict):
            continue

        item_type = (_first_str(item, "type", "objectType", "kind") or "").lower()
        nested_units = item.get("learningUnits") or item.get("units") or item.get("items") or item.get("children")
        is_section = item_type in ("section", "module", "chapter", "topic") or isinstance(nested_units, list)

        if is_section:
            sec_ext_id = _first_str(item, "id", "_id", "sectionId", "identifier") or f"{course_slug}-sec-{sec_pos}"
            sections.append(
                {
                    "external_id": sec_ext_id,
                    "title": _first_str(item, "title", "name", "label") or f"Section {sec_pos + 1}",
                    "description": _first_str(item, "description", "summary"),
                    "position": sec_pos,
                    "is_locked": bool(item.get("locked", item.get("isLocked", False))),
                    "is_visible": bool(item.get("visible", item.get("isVisible", True))),
                    "raw_data": item,
                }
            )
            current_section_ext_id = sec_ext_id
            sec_pos += 1

            if isinstance(nested_units, list):
                for child in nested_units:
                    if isinstance(child, dict):
                        units.append(_build_unit(child, sec_ext_id, unit_pos))
                        unit_pos += 1
        else:
            units.append(_build_unit(item, current_section_ext_id, unit_pos))
            unit_pos += 1

    return sections, units


# ---------------------------------------------------------------------------
# Main sync orchestration
# ---------------------------------------------------------------------------

def sync_course_to_db(
    conn,
    session: requests.Session,
    course: Dict[str, Any],
    *,
    base_url: str,
    resolve_wistia: bool,
    wistia_workers: int,
    delay: float,
    dry_run: bool,
    save_debug_dir: Optional[Path],
) -> Tuple[int, int, int, int]:
    """Fetch one course's contents and optionally persist to PostgreSQL.

    Returns ``(sections_count, units_count, videos_count, resources_count)``.
    """
    slug = course["course_slug"]
    print(f"  -> Fetching {slug} ...", flush=True)
    payload = fetch_course_contents(session, base_url, slug, save_debug_dir=save_debug_dir)
    sections, units = parse_course_objects(payload, slug, base_url=base_url)

    wistia_cache: Dict[str, List[Dict[str, Any]]] = {}
    if resolve_wistia:
        unique_wids = list(
            dict.fromkeys(
                u["external_video_id"]
                for u in units
                if u.get("video_provider") == "wistia" and u.get("external_video_id")
            )
        )
        if unique_wids:
            total_w = len(unique_wids)
            print(
                f"     Resolving {total_w} Wistia video(s) in parallel...",
                flush=True,
            )
            done_w = 0
            with ThreadPoolExecutor(max_workers=max(1, wistia_workers)) as pool:
                futures = {pool.submit(fetch_wistia_streams, wid): wid for wid in unique_wids}
                for fut in as_completed(futures):
                    wid = futures[fut]
                    try:
                        wistia_cache[wid] = fut.result()
                    except Exception:
                        wistia_cache[wid] = []
                    done_w += 1
                    if done_w % 25 == 0 or done_w == total_w:
                        print(f"     Wistia progress: {done_w}/{total_w}", flush=True)

    videos_total = 0
    resources_total = 0

    for unit in units:
        streams: List[Dict[str, Any]] = []
        if resolve_wistia and unit.get("video_provider") == "wistia" and unit.get("external_video_id"):
            wid = unit["external_video_id"]
            streams = wistia_cache.get(wid, [])
            if streams and not unit.get("video_url"):
                unit["video_url"] = streams[0]["url"]
        elif unit.get("video_url"):
            streams = [
                {
                    "quality_label": "default",
                    "width": None,
                    "height": None,
                    "url": unit["video_url"],
                    "format": "m3u8" if ".m3u8" in unit["video_url"].lower() else "mp4",
                    "content_type": None,
                    "bitrate_kbps": None,
                    "file_size_bytes": None,
                    "is_primary": True,
                    "raw_data": {},
                }
            ]

        unit["_streams"] = streams
        videos_total += len(streams)
        resources_total += len(unit.get("resources") or [])

    if dry_run:
        return len(sections), len(units), videos_total, resources_total

    print(
        f"     Saving {len(sections)} sections, {len(units)} units, "
        f"{videos_total} streams, {resources_total} resources to DB...",
        flush=True,
    )
    course_id = db.upsert_course(conn, course)
    section_id_map = db.upsert_sections_batch(conn, course_id, sections)
    unit_id_map = db.upsert_units_batch(conn, course_id, section_id_map, units)
    db.upsert_unit_videos_batch(conn, unit_id_map, units)
    db.upsert_unit_resources_batch(conn, unit_id_map, units)
    db.update_course_totals(conn, course_id)
    conn.commit()
    return len(sections), len(units), videos_total, resources_total


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Sync Apna College courses into PostgreSQL.")
    parser.add_argument(
        "--session",
        type=Path,
        default=PROJECT_ROOT / "docs" / "mysession.txt",
        help="Path to raw DevTools request headers file (default: docs/mysession.txt).",
    )
    parser.add_argument(
        "--base-url",
        default=DEFAULT_BASE_URL,
        help=f"Base site URL (default: {DEFAULT_BASE_URL}).",
    )
    parser.add_argument(
        "--products-payload",
        type=Path,
        default=None,
        help="Optional JSON file containing the POST body for /api/learner/products.",
    )
    parser.add_argument(
        "--init-db",
        action="store_true",
        help="Only initialize/verify PostgreSQL tables and exit.",
    )
    parser.add_argument(
        "--inspect",
        action="store_true",
        help="Fetch and list discovered courses without syncing contents or writing to DB.",
    )
    parser.add_argument(
        "--course",
        action="append",
        dest="courses",
        help="Sync only the specified course slug (repeatable).",
    )
    parser.add_argument(
        "--skip-wistia",
        action="store_true",
        help="Do not query Wistia embed JSON for multi-resolution stream lists.",
    )
    parser.add_argument(
        "--wistia-workers",
        type=int,
        default=8,
        help="Parallel worker count for Wistia metadata lookups (default: 8).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.4,
        help="Delay in seconds between course API calls (default: 0.4).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch and parse everything without writing to PostgreSQL.",
    )
    parser.add_argument(
        "--save-debug",
        action="store_true",
        help="Save raw API JSON responses into script/debug/ for inspection.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    debug_dir = (SCRIPT_DIR / "debug") if args.save_debug else None

    if args.init_db:
        print("[1/1] Initializing PostgreSQL schema...")
        conn = db.connect()
        try:
            db.init_db(conn)
            print("Database schema initialized successfully.")
        finally:
            conn.close()
        return 0

    products_payload: Optional[Dict[str, Any]] = None
    if args.products_payload:
        products_payload = json.loads(args.products_payload.read_text(encoding="utf-8"))

    print(f"[Step 1] Loading session from {args.session} ...")
    session = build_session(args.session, base_url=args.base_url)

    print(f"[Step 2] Fetching enrolled courses from {args.base_url}/api/learner/products ...")
    courses = fetch_courses(
        session,
        base_url=args.base_url,
        products_payload=products_payload,
        save_debug_dir=debug_dir,
    )
    print(f"Found {len(courses)} course(s).")

    if args.courses:
        wanted = set(args.courses)
        courses = [c for c in courses if c["course_slug"] in wanted]
        print(f"Filtered to {len(courses)} requested course(s): {', '.join(sorted(wanted))}")

    if args.inspect:
        for idx, c in enumerate(courses, start=1):
            print(f"  {idx:2d}. {c['course_slug']} — {c['title']} ({c['player_url']})")
        return 0

    if not courses:
        print("No courses to sync. If /api/learner/products returned an unexpected shape, re-run with --save-debug.")
        return 1

    conn = None
    run_id = None
    if not args.dry_run:
        print("[Step 3] Connecting to PostgreSQL & ensuring schema exists...")
        conn = db.connect()
        db.init_db(conn)
        run_id = db.create_sync_run(
            conn,
            metadata={
                "base_url": args.base_url,
                "course_filter": args.courses or [],
                "resolve_wistia": not args.skip_wistia,
            },
        )

    total_sections = 0
    total_units = 0
    total_videos = 0
    total_resources = 0
    synced_count = 0
    errors: List[str] = []

    try:
        print(f"[Step 4] Syncing {len(courses)} course(s)...")
        for idx, course in enumerate(courses, start=1):
            slug = course["course_slug"]
            try:
                sec_c, unit_c, vid_c, res_c = sync_course_to_db(
                    conn,
                    session,
                    course,
                    base_url=args.base_url,
                    resolve_wistia=not args.skip_wistia,
                    wistia_workers=args.wistia_workers,
                    delay=args.delay,
                    dry_run=args.dry_run,
                    save_debug_dir=debug_dir,
                )
                synced_count += 1
                total_sections += sec_c
                total_units += unit_c
                total_videos += vid_c
                total_resources += res_c
                tag = "[DRY-RUN] " if args.dry_run else ""
                print(
                    f"  {tag}[{idx}/{len(courses)}] {slug}: "
                    f"{sec_c} sections, {unit_c} units, {vid_c} video streams, {res_c} resources"
                )
            except Exception as exc:
                msg = f"{slug}: {exc}"
                errors.append(msg)
                print(f"  [ERROR] {msg}")
                if conn is not None:
                    conn.rollback()

            if idx < len(courses) and args.delay > 0:
                time.sleep(args.delay)

        status = "success" if not errors else ("partial" if synced_count > 0 else "failed")
        if conn is not None and run_id is not None:
            db.finish_sync_run(
                conn,
                run_id,
                status=status,
                courses_found=len(courses),
                courses_synced=synced_count,
                sections_synced=total_sections,
                units_synced=total_units,
                videos_synced=total_videos,
                resources_synced=total_resources,
                error_message="\n".join(errors) if errors else None,
            )

        print(
            f"\nDone ({status}): {synced_count}/{len(courses)} courses, "
            f"{total_sections} sections, {total_units} units, "
            f"{total_videos} video streams, {total_resources} resources."
        )
        return 0 if status != "failed" else 1
    finally:
        if conn is not None:
            conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
