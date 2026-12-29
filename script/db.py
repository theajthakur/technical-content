"""PostgreSQL connection, schema initialization, and idempotent upsert helpers."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Dict, Iterable, Optional

import psycopg2
from psycopg2.extras import Json, RealDictCursor, execute_values

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
SCHEMA_PATH = SCRIPT_DIR / "schema.sql"


def _load_env() -> None:
    """Load ``.env`` from the project root without overwriting real env vars."""
    env_path = PROJECT_ROOT / ".env"
    if not env_path.exists():
        return
    try:
        from dotenv import load_dotenv

        load_dotenv(dotenv_path=env_path, override=False)
    except ImportError:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            os.environ.setdefault(key, val)


def get_database_url() -> str:
    """Return ``DATABASE_URL`` from the environment or ``.env``."""
    _load_env()
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        raise RuntimeError(
            "DATABASE_URL is not set. Add it to your .env file at the project root."
        )
    return url


def connect():
    """Open a new PostgreSQL connection using ``DATABASE_URL``."""
    return psycopg2.connect(get_database_url())


def _safe_json(data: Any) -> Json:
    """Wrap arbitrary Python structures for PostgreSQL JSONB storage."""
    if data is None:
        return Json({})
    return Json(data, dumps=lambda obj: json.dumps(obj, ensure_ascii=False, default=str))


def init_db(conn) -> None:
    """Apply ``script/schema.sql`` idempotently."""
    sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with conn.cursor() as cur:
        cur.execute(sql)
    conn.commit()


def create_sync_run(conn, metadata: Optional[Dict[str, Any]] = None) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO sync_runs (status, metadata)
            VALUES ('running', %s)
            RETURNING id
            """,
            (_safe_json(metadata or {}),),
        )
        run_id = cur.fetchone()[0]
    conn.commit()
    return run_id


def finish_sync_run(
    conn,
    run_id: int,
    *,
    status: str,
    courses_found: int = 0,
    courses_synced: int = 0,
    sections_synced: int = 0,
    units_synced: int = 0,
    videos_synced: int = 0,
    resources_synced: int = 0,
    error_message: Optional[str] = None,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE sync_runs
            SET finished_at      = NOW(),
                status           = %s,
                courses_found    = %s,
                courses_synced   = %s,
                sections_synced  = %s,
                units_synced     = %s,
                videos_synced    = %s,
                resources_synced = %s,
                error_message    = %s
            WHERE id = %s
            """,
            (
                status,
                courses_found,
                courses_synced,
                sections_synced,
                units_synced,
                videos_synced,
                resources_synced,
                error_message,
                run_id,
            ),
        )
    conn.commit()


def upsert_course(conn, course: Dict[str, Any]) -> int:
    """Insert or update a course row and return its database ``id``."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO courses (
                course_slug, external_id, title, description, product_type,
                category, thumbnail_url, player_url, instructor, is_active,
                raw_data, synced_at, updated_at
            )
            VALUES (
                %(course_slug)s, %(external_id)s, %(title)s, %(description)s, %(product_type)s,
                %(category)s, %(thumbnail_url)s, %(player_url)s, %(instructor)s, %(is_active)s,
                %(raw_data)s, NOW(), NOW()
            )
            ON CONFLICT (course_slug) DO UPDATE SET
                external_id   = COALESCE(EXCLUDED.external_id, courses.external_id),
                title         = EXCLUDED.title,
                description   = COALESCE(EXCLUDED.description, courses.description),
                product_type  = COALESCE(EXCLUDED.product_type, courses.product_type),
                category      = COALESCE(EXCLUDED.category, courses.category),
                thumbnail_url = COALESCE(EXCLUDED.thumbnail_url, courses.thumbnail_url),
                player_url    = COALESCE(EXCLUDED.player_url, courses.player_url),
                instructor    = COALESCE(EXCLUDED.instructor, courses.instructor),
                is_active     = EXCLUDED.is_active,
                raw_data      = EXCLUDED.raw_data,
                synced_at     = NOW(),
                updated_at    = NOW()
            RETURNING id
            """,
            {
                "course_slug": course["course_slug"],
                "external_id": course.get("external_id"),
                "title": course["title"],
                "description": course.get("description"),
                "product_type": course.get("product_type"),
                "category": course.get("category"),
                "thumbnail_url": course.get("thumbnail_url"),
                "player_url": course.get("player_url"),
                "instructor": course.get("instructor"),
                "is_active": bool(course.get("is_active", True)),
                "raw_data": _safe_json(course.get("raw_data")),
            },
        )
        return cur.fetchone()[0]


def upsert_section(conn, course_id: int, section: Dict[str, Any]) -> int:
    """Insert or update a course section and return its database ``id``."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO course_sections (
                course_id, external_id, title, description, position,
                is_locked, is_visible, raw_data, updated_at
            )
            VALUES (
                %(course_id)s, %(external_id)s, %(title)s, %(description)s, %(position)s,
                %(is_locked)s, %(is_visible)s, %(raw_data)s, NOW()
            )
            ON CONFLICT (course_id, external_id) DO UPDATE SET
                title       = EXCLUDED.title,
                description = COALESCE(EXCLUDED.description, course_sections.description),
                position    = EXCLUDED.position,
                is_locked   = EXCLUDED.is_locked,
                is_visible  = EXCLUDED.is_visible,
                raw_data    = EXCLUDED.raw_data,
                updated_at  = NOW()
            RETURNING id
            """,
            {
                "course_id": course_id,
                "external_id": section["external_id"],
                "title": section["title"],
                "description": section.get("description"),
                "position": int(section.get("position", 0)),
                "is_locked": bool(section.get("is_locked", False)),
                "is_visible": bool(section.get("is_visible", True)),
                "raw_data": _safe_json(section.get("raw_data")),
            },
        )
        return cur.fetchone()[0]


def upsert_unit(
    conn,
    course_id: int,
    section_id: Optional[int],
    unit: Dict[str, Any],
) -> int:
    """Insert or update a course unit and return its database ``id``."""
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO course_units (
                course_id, section_id, external_id, title, unit_type,
                description, position, duration_seconds, player_url,
                video_provider, external_video_id, video_url, embed_url,
                thumbnail_url, content_html, is_free_preview, is_completed,
                raw_data, updated_at
            )
            VALUES (
                %(course_id)s, %(section_id)s, %(external_id)s, %(title)s, %(unit_type)s,
                %(description)s, %(position)s, %(duration_seconds)s, %(player_url)s,
                %(video_provider)s, %(external_video_id)s, %(video_url)s, %(embed_url)s,
                %(thumbnail_url)s, %(content_html)s, %(is_free_preview)s, %(is_completed)s,
                %(raw_data)s, NOW()
            )
            ON CONFLICT (course_id, external_id) DO UPDATE SET
                section_id        = EXCLUDED.section_id,
                title             = EXCLUDED.title,
                unit_type         = EXCLUDED.unit_type,
                description       = COALESCE(EXCLUDED.description, course_units.description),
                position          = EXCLUDED.position,
                duration_seconds  = COALESCE(EXCLUDED.duration_seconds, course_units.duration_seconds),
                player_url        = COALESCE(EXCLUDED.player_url, course_units.player_url),
                video_provider    = COALESCE(EXCLUDED.video_provider, course_units.video_provider),
                external_video_id = COALESCE(EXCLUDED.external_video_id, course_units.external_video_id),
                video_url         = COALESCE(EXCLUDED.video_url, course_units.video_url),
                embed_url         = COALESCE(EXCLUDED.embed_url, course_units.embed_url),
                thumbnail_url     = COALESCE(EXCLUDED.thumbnail_url, course_units.thumbnail_url),
                content_html      = COALESCE(EXCLUDED.content_html, course_units.content_html),
                is_free_preview   = EXCLUDED.is_free_preview,
                is_completed      = EXCLUDED.is_completed,
                raw_data          = EXCLUDED.raw_data,
                updated_at        = NOW()
            RETURNING id
            """,
            {
                "course_id": course_id,
                "section_id": section_id,
                "external_id": unit["external_id"],
                "title": unit["title"],
                "unit_type": unit.get("unit_type", "unknown"),
                "description": unit.get("description"),
                "position": int(unit.get("position", 0)),
                "duration_seconds": unit.get("duration_seconds"),
                "player_url": unit.get("player_url"),
                "video_provider": unit.get("video_provider"),
                "external_video_id": unit.get("external_video_id"),
                "video_url": unit.get("video_url"),
                "embed_url": unit.get("embed_url"),
                "thumbnail_url": unit.get("thumbnail_url"),
                "content_html": unit.get("content_html"),
                "is_free_preview": bool(unit.get("is_free_preview", False)),
                "is_completed": bool(unit.get("is_completed", False)),
                "raw_data": _safe_json(unit.get("raw_data")),
            },
        )
        return cur.fetchone()[0]


def upsert_unit_videos(conn, unit_id: int, videos: Iterable[Dict[str, Any]]) -> int:
    """Upsert video stream / resolution rows for a unit. Returns count processed."""
    count = 0
    with conn.cursor() as cur:
        for video in videos:
            url = (video.get("url") or "").strip()
            if not url:
                continue
            cur.execute(
                """
                INSERT INTO unit_videos (
                    unit_id, quality_label, width, height, url,
                    format, content_type, bitrate_kbps, file_size_bytes,
                    is_primary, raw_data
                )
                VALUES (
                    %(unit_id)s, %(quality_label)s, %(width)s, %(height)s, %(url)s,
                    %(format)s, %(content_type)s, %(bitrate_kbps)s, %(file_size_bytes)s,
                    %(is_primary)s, %(raw_data)s
                )
                ON CONFLICT (unit_id, url) DO UPDATE SET
                    quality_label   = COALESCE(EXCLUDED.quality_label, unit_videos.quality_label),
                    width           = COALESCE(EXCLUDED.width, unit_videos.width),
                    height          = COALESCE(EXCLUDED.height, unit_videos.height),
                    format          = COALESCE(EXCLUDED.format, unit_videos.format),
                    content_type    = COALESCE(EXCLUDED.content_type, unit_videos.content_type),
                    bitrate_kbps    = COALESCE(EXCLUDED.bitrate_kbps, unit_videos.bitrate_kbps),
                    file_size_bytes = COALESCE(EXCLUDED.file_size_bytes, unit_videos.file_size_bytes),
                    is_primary      = EXCLUDED.is_primary,
                    raw_data        = EXCLUDED.raw_data
                """,
                {
                    "unit_id": unit_id,
                    "quality_label": video.get("quality_label"),
                    "width": video.get("width"),
                    "height": video.get("height"),
                    "url": url,
                    "format": video.get("format"),
                    "content_type": video.get("content_type"),
                    "bitrate_kbps": video.get("bitrate_kbps"),
                    "file_size_bytes": video.get("file_size_bytes"),
                    "is_primary": bool(video.get("is_primary", False)),
                    "raw_data": _safe_json(video.get("raw_data")),
                },
            )
            count += 1
    return count


def upsert_unit_resources(conn, unit_id: int, resources: Iterable[Dict[str, Any]]) -> int:
    """Upsert PDF / note / slide / link / attachment rows for a unit."""
    count = 0
    with conn.cursor() as cur:
        for res in resources:
            url = (res.get("url") or "").strip()
            if not url:
                continue
            cur.execute(
                """
                INSERT INTO unit_resources (
                    unit_id, resource_type, title, url, file_name,
                    mime_type, file_size_bytes, is_downloadable, raw_data
                )
                VALUES (
                    %(unit_id)s, %(resource_type)s, %(title)s, %(url)s, %(file_name)s,
                    %(mime_type)s, %(file_size_bytes)s, %(is_downloadable)s, %(raw_data)s
                )
                ON CONFLICT (unit_id, url) DO UPDATE SET
                    resource_type   = EXCLUDED.resource_type,
                    title           = COALESCE(EXCLUDED.title, unit_resources.title),
                    file_name       = COALESCE(EXCLUDED.file_name, unit_resources.file_name),
                    mime_type       = COALESCE(EXCLUDED.mime_type, unit_resources.mime_type),
                    file_size_bytes = COALESCE(EXCLUDED.file_size_bytes, unit_resources.file_size_bytes),
                    is_downloadable = EXCLUDED.is_downloadable,
                    raw_data        = EXCLUDED.raw_data
                """,
                {
                    "unit_id": unit_id,
                    "resource_type": res.get("resource_type", "other"),
                    "title": res.get("title"),
                    "url": url,
                    "file_name": res.get("file_name"),
                    "mime_type": res.get("mime_type"),
                    "file_size_bytes": res.get("file_size_bytes"),
                    "is_downloadable": bool(res.get("is_downloadable", False)),
                    "raw_data": _safe_json(res.get("raw_data")),
                },
            )
            count += 1
    return count


def upsert_sections_batch(conn, course_id: int, sections: Iterable[Dict[str, Any]]) -> Dict[str, int]:
    """Batch upsert sections for a course. Returns ``{external_id: db_id}``."""
    dedup: Dict[str, Dict[str, Any]] = {}
    for sec in sections:
        dedup[sec["external_id"]] = sec
    if not dedup:
        return {}

    rows = [
        (
            course_id,
            sec["external_id"],
            sec["title"],
            sec.get("description"),
            int(sec.get("position", 0)),
            bool(sec.get("is_locked", False)),
            bool(sec.get("is_visible", True)),
            _safe_json(sec.get("raw_data")),
        )
        for sec in dedup.values()
    ]
    with conn.cursor() as cur:
        result = execute_values(
            cur,
            """
            INSERT INTO course_sections (
                course_id, external_id, title, description, position,
                is_locked, is_visible, raw_data, updated_at
            )
            VALUES %s
            ON CONFLICT (course_id, external_id) DO UPDATE SET
                title       = EXCLUDED.title,
                description = COALESCE(EXCLUDED.description, course_sections.description),
                position    = EXCLUDED.position,
                is_locked   = EXCLUDED.is_locked,
                is_visible  = EXCLUDED.is_visible,
                raw_data    = EXCLUDED.raw_data,
                updated_at  = NOW()
            RETURNING external_id, id
            """,
            rows,
            template="(%s, %s, %s, %s, %s, %s, %s, %s, NOW())",
            page_size=500,
            fetch=True,
        )
    return {ext_id: db_id for ext_id, db_id in result}


def upsert_units_batch(
    conn,
    course_id: int,
    section_id_map: Dict[str, int],
    units: Iterable[Dict[str, Any]],
) -> Dict[str, int]:
    """Batch upsert units for a course. Returns ``{external_id: db_id}``."""
    dedup: Dict[str, Dict[str, Any]] = {}
    for unit in units:
        dedup[unit["external_id"]] = unit
    if not dedup:
        return {}

    rows = [
        (
            course_id,
            section_id_map.get(unit.get("section_external_id") or ""),
            unit["external_id"],
            unit["title"],
            unit.get("unit_type", "unknown"),
            unit.get("description"),
            int(unit.get("position", 0)),
            unit.get("duration_seconds"),
            unit.get("player_url"),
            unit.get("video_provider"),
            unit.get("external_video_id"),
            unit.get("video_url"),
            unit.get("embed_url"),
            unit.get("thumbnail_url"),
            unit.get("content_html"),
            bool(unit.get("is_free_preview", False)),
            bool(unit.get("is_completed", False)),
            _safe_json(unit.get("raw_data")),
        )
        for unit in dedup.values()
    ]
    with conn.cursor() as cur:
        result = execute_values(
            cur,
            """
            INSERT INTO course_units (
                course_id, section_id, external_id, title, unit_type,
                description, position, duration_seconds, player_url,
                video_provider, external_video_id, video_url, embed_url,
                thumbnail_url, content_html, is_free_preview, is_completed,
                raw_data, updated_at
            )
            VALUES %s
            ON CONFLICT (course_id, external_id) DO UPDATE SET
                section_id        = EXCLUDED.section_id,
                title             = EXCLUDED.title,
                unit_type         = EXCLUDED.unit_type,
                description       = COALESCE(EXCLUDED.description, course_units.description),
                position          = EXCLUDED.position,
                duration_seconds  = COALESCE(EXCLUDED.duration_seconds, course_units.duration_seconds),
                player_url        = COALESCE(EXCLUDED.player_url, course_units.player_url),
                video_provider    = COALESCE(EXCLUDED.video_provider, course_units.video_provider),
                external_video_id = COALESCE(EXCLUDED.external_video_id, course_units.external_video_id),
                video_url         = COALESCE(EXCLUDED.video_url, course_units.video_url),
                embed_url         = COALESCE(EXCLUDED.embed_url, course_units.embed_url),
                thumbnail_url     = COALESCE(EXCLUDED.thumbnail_url, course_units.thumbnail_url),
                content_html      = COALESCE(EXCLUDED.content_html, course_units.content_html),
                is_free_preview   = EXCLUDED.is_free_preview,
                is_completed      = EXCLUDED.is_completed,
                raw_data          = EXCLUDED.raw_data,
                updated_at        = NOW()
            RETURNING external_id, id
            """,
            rows,
            template="(%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())",
            page_size=250,
            fetch=True,
        )
    return {ext_id: db_id for ext_id, db_id in result}


def upsert_unit_videos_batch(
    conn,
    unit_id_map: Dict[str, int],
    units: Iterable[Dict[str, Any]],
) -> int:
    """Batch upsert all video stream rows across all units of a course."""
    dedup: Dict[tuple, tuple] = {}
    for unit in units:
        unit_id = unit_id_map.get(unit["external_id"])
        if not unit_id:
            continue
        for video in unit.get("_streams") or []:
            url = (video.get("url") or "").strip()
            if not url:
                continue
            dedup[(unit_id, url)] = (
                unit_id,
                video.get("quality_label"),
                video.get("width"),
                video.get("height"),
                url,
                video.get("format"),
                video.get("content_type"),
                video.get("bitrate_kbps"),
                video.get("file_size_bytes"),
                bool(video.get("is_primary", False)),
                _safe_json(video.get("raw_data")),
            )
    if not dedup:
        return 0

    with conn.cursor() as cur:
        execute_values(
            cur,
            """
            INSERT INTO unit_videos (
                unit_id, quality_label, width, height, url,
                format, content_type, bitrate_kbps, file_size_bytes,
                is_primary, raw_data
            )
            VALUES %s
            ON CONFLICT (unit_id, url) DO UPDATE SET
                quality_label   = COALESCE(EXCLUDED.quality_label, unit_videos.quality_label),
                width           = COALESCE(EXCLUDED.width, unit_videos.width),
                height          = COALESCE(EXCLUDED.height, unit_videos.height),
                format          = COALESCE(EXCLUDED.format, unit_videos.format),
                content_type    = COALESCE(EXCLUDED.content_type, unit_videos.content_type),
                bitrate_kbps    = COALESCE(EXCLUDED.bitrate_kbps, unit_videos.bitrate_kbps),
                file_size_bytes = COALESCE(EXCLUDED.file_size_bytes, unit_videos.file_size_bytes),
                is_primary      = EXCLUDED.is_primary,
                raw_data        = EXCLUDED.raw_data
            """,
            list(dedup.values()),
            page_size=500,
        )
    return len(dedup)


def upsert_unit_resources_batch(
    conn,
    unit_id_map: Dict[str, int],
    units: Iterable[Dict[str, Any]],
) -> int:
    """Batch upsert all PDF / note / resource rows across all units of a course."""
    dedup: Dict[tuple, tuple] = {}
    for unit in units:
        unit_id = unit_id_map.get(unit["external_id"])
        if not unit_id:
            continue
        for res in unit.get("resources") or []:
            url = (res.get("url") or "").strip()
            if not url:
                continue
            dedup[(unit_id, url)] = (
                unit_id,
                res.get("resource_type", "other"),
                res.get("title"),
                url,
                res.get("file_name"),
                res.get("mime_type"),
                res.get("file_size_bytes"),
                bool(res.get("is_downloadable", False)),
                _safe_json(res.get("raw_data")),
            )
    if not dedup:
        return 0

    with conn.cursor() as cur:
        execute_values(
            cur,
            """
            INSERT INTO unit_resources (
                unit_id, resource_type, title, url, file_name,
                mime_type, file_size_bytes, is_downloadable, raw_data
            )
            VALUES %s
            ON CONFLICT (unit_id, url) DO UPDATE SET
                resource_type   = EXCLUDED.resource_type,
                title           = COALESCE(EXCLUDED.title, unit_resources.title),
                file_name       = COALESCE(EXCLUDED.file_name, unit_resources.file_name),
                mime_type       = COALESCE(EXCLUDED.mime_type, unit_resources.mime_type),
                file_size_bytes = COALESCE(EXCLUDED.file_size_bytes, unit_resources.file_size_bytes),
                is_downloadable = EXCLUDED.is_downloadable,
                raw_data        = EXCLUDED.raw_data
            """,
            list(dedup.values()),
            page_size=500,
        )
    return len(dedup)


def update_course_totals(conn, course_id: int) -> None:
    """Refresh denormalized counts on ``courses`` from child tables."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE courses c
            SET total_sections = (
                    SELECT COUNT(*) FROM course_sections s WHERE s.course_id = c.id
                ),
                total_units = (
                    SELECT COUNT(*) FROM course_units u WHERE u.course_id = c.id
                ),
                total_videos = (
                    SELECT COUNT(*) FROM unit_videos v
                    JOIN course_units u ON u.id = v.unit_id
                    WHERE u.course_id = c.id
                ),
                total_resources = (
                    SELECT COUNT(*) FROM unit_resources r
                    JOIN course_units u ON u.id = r.unit_id
                    WHERE u.course_id = c.id
                ),
                synced_at  = NOW(),
                updated_at = NOW()
            WHERE c.id = %s
            """,
            (course_id,),
        )


def fetch_summary(conn) -> list[dict]:
    """Return a compact per-course summary for terminal reporting."""
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            """
            SELECT course_slug, title, total_sections, total_units,
                   total_videos, total_resources, synced_at
            FROM courses
            ORDER BY title
            """
        )
        return list(cur.fetchall())
