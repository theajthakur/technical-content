-- Normalized PostgreSQL schema for Apna College / LearnWorlds course archiving.
-- Safe to run multiple times (idempotent).

CREATE TABLE IF NOT EXISTS courses (
    id                  BIGSERIAL PRIMARY KEY,
    course_slug         TEXT NOT NULL UNIQUE,          -- e.g. 'aptitude-qs-library'
    external_id         TEXT,                          -- platform product/course ID
    title               TEXT NOT NULL,
    description         TEXT,
    product_type        TEXT,                          -- e.g. 'course', 'bundle'
    category            TEXT,
    thumbnail_url       TEXT,
    player_url          TEXT,                          -- https://www.apnacollege.in/path-player?courseid=...
    instructor          TEXT,
    total_sections      INTEGER NOT NULL DEFAULT 0,
    total_units         INTEGER NOT NULL DEFAULT 0,
    total_videos        INTEGER NOT NULL DEFAULT 0,
    total_resources     INTEGER NOT NULL DEFAULT 0,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    raw_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    synced_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_external_id ON courses (external_id);
CREATE INDEX IF NOT EXISTS idx_courses_category ON courses (category);

CREATE TABLE IF NOT EXISTS course_sections (
    id                  BIGSERIAL PRIMARY KEY,
    course_id           BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    external_id         TEXT NOT NULL,                 -- platform section ID or synthetic fallback
    title               TEXT NOT NULL,
    description         TEXT,
    position            INTEGER NOT NULL DEFAULT 0,
    is_locked           BOOLEAN NOT NULL DEFAULT FALSE,
    is_visible          BOOLEAN NOT NULL DEFAULT TRUE,
    raw_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (course_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_course_sections_course_pos
    ON course_sections (course_id, position);

CREATE TABLE IF NOT EXISTS course_units (
    id                  BIGSERIAL PRIMARY KEY,
    course_id           BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    section_id          BIGINT REFERENCES course_sections(id) ON DELETE SET NULL,
    external_id         TEXT NOT NULL,                 -- e.g. '66bf310fa424f71fbc059477Unit'
    title               TEXT NOT NULL,
    unit_type           TEXT NOT NULL DEFAULT 'unknown', -- video, pdf, ebook, text, html, quiz, assignment, audio, link, download, live, unknown
    description         TEXT,
    position            INTEGER NOT NULL DEFAULT 0,
    duration_seconds    INTEGER,
    player_url          TEXT,
    video_provider      TEXT,                          -- wistia, vimeo, youtube, native, hls, other
    external_video_id   TEXT,                          -- e.g. Wistia hashed ID
    video_url           TEXT,                          -- primary/best video URL
    embed_url           TEXT,
    thumbnail_url       TEXT,
    content_html        TEXT,                          -- notes/article/HTML body if available
    is_free_preview     BOOLEAN NOT NULL DEFAULT FALSE,
    is_completed        BOOLEAN NOT NULL DEFAULT FALSE,
    raw_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (course_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_course_units_course_pos
    ON course_units (course_id, position);
CREATE INDEX IF NOT EXISTS idx_course_units_section
    ON course_units (section_id);
CREATE INDEX IF NOT EXISTS idx_course_units_type
    ON course_units (unit_type);
CREATE INDEX IF NOT EXISTS idx_course_units_video_id
    ON course_units (video_provider, external_video_id)
    WHERE external_video_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS unit_videos (
    id                  BIGSERIAL PRIMARY KEY,
    unit_id             BIGINT NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
    quality_label       TEXT,                          -- e.g. '1080p', '720p', 'original', 'hls'
    width               INTEGER,
    height              INTEGER,
    url                 TEXT NOT NULL,
    format              TEXT,                          -- e.g. 'mp4', 'm3u8', 'bin'
    content_type        TEXT,                          -- e.g. 'video/mp4'
    bitrate_kbps        INTEGER,
    file_size_bytes     BIGINT,
    is_primary          BOOLEAN NOT NULL DEFAULT FALSE,
    raw_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (unit_id, url)
);

CREATE INDEX IF NOT EXISTS idx_unit_videos_unit ON unit_videos (unit_id);

CREATE TABLE IF NOT EXISTS unit_resources (
    id                  BIGSERIAL PRIMARY KEY,
    unit_id             BIGINT NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
    resource_type       TEXT NOT NULL DEFAULT 'other', -- pdf, note, slide, code, link, download, attachment, subtitle, transcript, other
    title               TEXT,
    url                 TEXT NOT NULL,
    file_name           TEXT,
    mime_type           TEXT,
    file_size_bytes     BIGINT,
    is_downloadable     BOOLEAN NOT NULL DEFAULT FALSE,
    raw_data            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (unit_id, url)
);

CREATE INDEX IF NOT EXISTS idx_unit_resources_unit ON unit_resources (unit_id);
CREATE INDEX IF NOT EXISTS idx_unit_resources_type ON unit_resources (resource_type);

CREATE TABLE IF NOT EXISTS sync_runs (
    id                  BIGSERIAL PRIMARY KEY,
    started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at         TIMESTAMPTZ,
    status              TEXT NOT NULL DEFAULT 'running', -- running, success, partial, failed
    courses_found       INTEGER NOT NULL DEFAULT 0,
    courses_synced      INTEGER NOT NULL DEFAULT 0,
    sections_synced     INTEGER NOT NULL DEFAULT 0,
    units_synced        INTEGER NOT NULL DEFAULT 0,
    videos_synced       INTEGER NOT NULL DEFAULT 0,
    resources_synced    INTEGER NOT NULL DEFAULT 0,
    error_message       TEXT,
    metadata            JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Handy read view for browsing the full course outline with counts.
CREATE OR REPLACE VIEW v_course_outline AS
SELECT
    c.course_slug,
    c.title AS course_title,
    s.position AS section_position,
    s.title AS section_title,
    u.position AS unit_position,
    u.external_id AS unit_external_id,
    u.title AS unit_title,
    u.unit_type,
    u.duration_seconds,
    u.video_provider,
    u.video_url,
    u.player_url,
    (SELECT COUNT(*) FROM unit_videos uv WHERE uv.unit_id = u.id) AS video_stream_count,
    (SELECT COUNT(*) FROM unit_resources ur WHERE ur.unit_id = u.id) AS resource_count,
    (SELECT COUNT(*) FROM unit_resources ur WHERE ur.unit_id = u.id AND ur.resource_type IN ('pdf', 'note', 'slide')) AS pdf_note_count
FROM courses c
LEFT JOIN course_sections s ON s.course_id = c.id
LEFT JOIN course_units u ON u.course_id = c.id AND (u.section_id = s.id OR (u.section_id IS NULL AND s.id IS NULL))
ORDER BY c.title, s.position NULLS FIRST, u.position NULLS FIRST;
