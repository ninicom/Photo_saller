-- =============================================================
-- Photo/Video Marketplace — PostgreSQL Schema
-- =============================================================
-- Requirements:
--   PostgreSQL 14+ with pgvector extension (ankane/pgvector image)
--
-- Tables:
--   users          — registered users & creators
--   media          — photos/videos with AI vector embeddings
--   media_tags     — many-to-many tag taxonomy
--   collections    — user-curated collections
--   transactions   — purchase & payout ledger
--   reviews        — buyer ratings for media
--   licenses       — license type catalogue
-- =============================================================

-- ─────────────────────────────────────────────────────────────
-- EXTENSIONS
-- ─────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";   -- UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";    -- Crypto utilities
CREATE EXTENSION IF NOT EXISTS "vector";      -- pgvector: similarity search

-- ─────────────────────────────────────────────────────────────
-- CUSTOM TYPES (ENUMs)
-- ─────────────────────────────────────────────────────────────
DO $$ BEGIN
    CREATE TYPE user_role    AS ENUM ('buyer', 'creator', 'admin');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE media_type   AS ENUM ('photo', 'video', 'vector_art', 'illustration');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE media_status AS ENUM ('draft', 'pending_review', 'approved', 'rejected', 'archived');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE tx_type      AS ENUM ('purchase', 'payout', 'refund', 'subscription_charge', 'platform_fee');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE tx_status    AS ENUM ('pending', 'completed', 'failed', 'refunded', 'disputed');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE license_type AS ENUM ('standard', 'extended', 'editorial', 'exclusive');
    EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ─────────────────────────────────────────────────────────────
-- TABLE: users
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    email               VARCHAR(320)    NOT NULL UNIQUE,
    username            VARCHAR(64)     NOT NULL UNIQUE,
    password_hash       TEXT            NOT NULL,               -- bcrypt / argon2
    display_name        VARCHAR(128),
    avatar_url          TEXT,
    bio                 TEXT,
    role                user_role       NOT NULL DEFAULT 'buyer',
    is_verified         BOOLEAN         NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,

    -- Creator-specific
    stripe_account_id   VARCHAR(128),                           -- Stripe Connect
    payout_enabled      BOOLEAN         NOT NULL DEFAULT FALSE,
    total_revenue       NUMERIC(12, 2)  NOT NULL DEFAULT 0.00,
    total_sales         INTEGER         NOT NULL DEFAULT 0,

    -- Security
    email_verified_at   TIMESTAMPTZ,
    last_login_at       TIMESTAMPTZ,
    password_changed_at TIMESTAMPTZ,
    two_factor_enabled  BOOLEAN         NOT NULL DEFAULT FALSE,
    two_factor_secret   TEXT,

    -- Timestamps
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ     -- soft delete
);

COMMENT ON TABLE  users               IS 'Registered users — buyers and creators';
COMMENT ON COLUMN users.password_hash IS 'Hashed with Argon2id; never store plaintext';
COMMENT ON COLUMN users.stripe_account_id IS 'Stripe Connect ID for creator payouts';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_email          ON users (email)    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_username       ON users (username) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_users_role           ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_created_at     ON users (created_at DESC);

-- ─────────────────────────────────────────────────────────────
-- TABLE: licenses
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS licenses (
    id              SERIAL          PRIMARY KEY,
    name            license_type    NOT NULL UNIQUE,
    description     TEXT,
    can_resell      BOOLEAN         NOT NULL DEFAULT FALSE,
    commercial_use  BOOLEAN         NOT NULL DEFAULT TRUE,
    max_print_run   INTEGER,                                    -- NULL = unlimited
    price_multiplier NUMERIC(4, 2)  NOT NULL DEFAULT 1.00,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- Seed default licenses
INSERT INTO licenses (name, description, can_resell, commercial_use, price_multiplier) VALUES
    ('standard',   'Use in digital projects up to 500k copies',      FALSE, TRUE,  1.00),
    ('extended',   'Unlimited commercial use including merchandise',  FALSE, TRUE,  5.00),
    ('editorial',  'News/editorial use only, no commercial',          FALSE, FALSE, 0.80),
    ('exclusive',  'Full exclusive rights, creator cannot resell',    FALSE, TRUE,  20.00)
ON CONFLICT (name) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- TABLE: media
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS media (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    creator_id          UUID            NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- Metadata
    title               VARCHAR(255)    NOT NULL,
    description         TEXT,
    media_type          media_type      NOT NULL DEFAULT 'photo',
    status              media_status    NOT NULL DEFAULT 'pending_review',

    -- Storage (MinIO)
    file_key            TEXT            NOT NULL,               -- MinIO object key (original)
    thumbnail_key       TEXT,                                   -- MinIO object key (thumbnail)
    preview_key         TEXT,                                   -- Watermarked preview key
    file_size_bytes     BIGINT,
    mime_type           VARCHAR(128),
    width               INTEGER,
    height              INTEGER,
    duration_seconds    NUMERIC(10, 3),                         -- Videos only
    color_profile       VARCHAR(64),                            -- sRGB, AdobeRGB, etc.

    -- Commerce
    base_price          NUMERIC(10, 2)  NOT NULL DEFAULT 0.00,
    is_free             BOOLEAN         NOT NULL DEFAULT FALSE,
    download_count      INTEGER         NOT NULL DEFAULT 0,
    view_count          INTEGER         NOT NULL DEFAULT 0,
    like_count          INTEGER         NOT NULL DEFAULT 0,

    -- AI & Search
    -- CLIP or custom model embedding (512-dim by default, configurable)
    embedding           vector(512),
    ai_tags             TEXT[],                                 -- Auto-generated tags
    dominant_colors     TEXT[],                                 -- Hex color palette
    nsfw_score          NUMERIC(4, 3)   DEFAULT 0.000,          -- 0.0 – 1.0
    quality_score       NUMERIC(4, 3)   DEFAULT 0.500,

    -- SEO / Discovery
    slug                VARCHAR(320)    UNIQUE,
    keywords            TEXT[],
    category            VARCHAR(128),
    country_of_origin   CHAR(2),                                -- ISO 3166-1 alpha-2

    -- Timestamps
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    published_at        TIMESTAMPTZ,
    deleted_at          TIMESTAMPTZ     -- soft delete
);

COMMENT ON TABLE  media           IS 'Photos and videos available on the marketplace';
COMMENT ON COLUMN media.embedding IS 'CLIP vector embedding (512-dim) for AI similarity search';
COMMENT ON COLUMN media.file_key  IS 'MinIO object key for the full-resolution original file';

-- Standard indexes
CREATE INDEX IF NOT EXISTS idx_media_creator        ON media (creator_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_media_status         ON media (status)     WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_media_type           ON media (media_type);
CREATE INDEX IF NOT EXISTS idx_media_published      ON media (published_at DESC) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_media_slug           ON media (slug);
CREATE INDEX IF NOT EXISTS idx_media_is_free        ON media (is_free)    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_media_category       ON media (category)   WHERE deleted_at IS NULL;
-- Full-text search
CREATE INDEX IF NOT EXISTS idx_media_fts ON media
    USING GIN (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'')));

-- ──────────────────────────────────────────────────────────────
-- VECTOR INDEX for similarity search
-- Uses IVFFlat (fast approximate nearest-neighbor by cosine distance).
-- Tune lists = sqrt(row_count) at index-build time.
-- ──────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_media_embedding_ivfflat
    ON media USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- ─────────────────────────────────────────────────────────────
-- TABLE: tags  (taxonomy)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tags (
    id          SERIAL          PRIMARY KEY,
    name        VARCHAR(100)    NOT NULL UNIQUE,
    slug        VARCHAR(120)    NOT NULL UNIQUE,
    usage_count INTEGER         NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tags_usage ON tags (usage_count DESC);

-- ─────────────────────────────────────────────────────────────
-- TABLE: media_tags  (join table)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS media_tags (
    media_id    UUID    NOT NULL REFERENCES media(id) ON DELETE CASCADE,
    tag_id      INTEGER NOT NULL REFERENCES tags(id)  ON DELETE CASCADE,
    PRIMARY KEY (media_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_media_tags_tag ON media_tags (tag_id);

-- ─────────────────────────────────────────────────────────────
-- TABLE: collections  (user-curated)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS collections (
    id          UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID            NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    name        VARCHAR(255)    NOT NULL,
    description TEXT,
    is_public   BOOLEAN         NOT NULL DEFAULT TRUE,
    cover_media_id UUID         REFERENCES media(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collection_media (
    collection_id   UUID    NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    media_id        UUID    NOT NULL REFERENCES media(id)       ON DELETE CASCADE,
    added_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (collection_id, media_id)
);

-- ─────────────────────────────────────────────────────────────
-- TABLE: transactions
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    buyer_id            UUID            REFERENCES users(id) ON DELETE SET NULL,
    creator_id          UUID            REFERENCES users(id) ON DELETE SET NULL,
    media_id            UUID            REFERENCES media(id) ON DELETE SET NULL,
    license_id          INTEGER         REFERENCES licenses(id),

    -- Financials (all amounts in USD cents to avoid float errors)
    amount_cents        INTEGER         NOT NULL CHECK (amount_cents >= 0),
    platform_fee_cents  INTEGER         NOT NULL DEFAULT 0,
    creator_payout_cents INTEGER        NOT NULL DEFAULT 0,
    currency            CHAR(3)         NOT NULL DEFAULT 'USD',

    -- Type & Status
    tx_type             tx_type         NOT NULL DEFAULT 'purchase',
    status              tx_status       NOT NULL DEFAULT 'pending',

    -- Payment Provider
    payment_provider    VARCHAR(64)     DEFAULT 'stripe',
    provider_tx_id      VARCHAR(256)    UNIQUE,                 -- Stripe Payment Intent ID
    provider_metadata   JSONB           DEFAULT '{}',

    -- Refund
    refund_reason       TEXT,
    refunded_tx_id      UUID            REFERENCES transactions(id),

    -- Timestamps
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ
);

COMMENT ON TABLE  transactions                     IS 'All financial events: purchases, payouts, refunds';
COMMENT ON COLUMN transactions.amount_cents        IS 'Total amount charged to buyer, in smallest currency unit (cents)';
COMMENT ON COLUMN transactions.creator_payout_cents IS 'Amount transferred to creator after platform fee';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tx_buyer        ON transactions (buyer_id,   created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_creator      ON transactions (creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_media        ON transactions (media_id);
CREATE INDEX IF NOT EXISTS idx_tx_status       ON transactions (status);
CREATE INDEX IF NOT EXISTS idx_tx_provider     ON transactions (provider_tx_id);
CREATE INDEX IF NOT EXISTS idx_tx_created      ON transactions (created_at DESC);

-- ─────────────────────────────────────────────────────────────
-- TABLE: reviews
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
    id          UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    media_id    UUID            NOT NULL REFERENCES media(id)  ON DELETE CASCADE,
    buyer_id    UUID            NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
    tx_id       UUID            NOT NULL REFERENCES transactions(id),
    rating      SMALLINT        NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body        TEXT,
    is_visible  BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    UNIQUE (media_id, buyer_id)                               -- one review per purchase
);

CREATE INDEX IF NOT EXISTS idx_reviews_media ON reviews (media_id) WHERE is_visible = TRUE;

-- ─────────────────────────────────────────────────────────────
-- UPDATED_AT TRIGGER (auto-update timestamps)
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DO $$ DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['users','media','collections','transactions'] LOOP
        EXECUTE format(
            'CREATE TRIGGER trg_%1$s_updated_at
             BEFORE UPDATE ON %1$s
             FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at()',
            t
        );
    END LOOP;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ─────────────────────────────────────────────────────────────
-- HELPER FUNCTION: Find Similar Media by Vector Distance
-- Usage: SELECT * FROM find_similar_media('<uuid>', 12);
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION find_similar_media(
    p_media_id  UUID,
    p_limit     INT DEFAULT 12
)
RETURNS TABLE (
    id              UUID,
    title           VARCHAR,
    thumbnail_key   TEXT,
    similarity      FLOAT
) LANGUAGE SQL STABLE AS $$
    SELECT
        m.id,
        m.title,
        m.thumbnail_key,
        1 - (m.embedding <=> ref.embedding) AS similarity
    FROM media m
    CROSS JOIN LATERAL (
        SELECT embedding FROM media WHERE id = p_media_id
    ) ref
    WHERE  m.id        <> p_media_id
      AND  m.status     = 'approved'
      AND  m.deleted_at IS NULL
      AND  m.embedding IS NOT NULL
    ORDER BY m.embedding <=> ref.embedding   -- cosine distance (ascending = more similar)
    LIMIT p_limit;
$$;

COMMENT ON FUNCTION find_similar_media IS
    'Returns the N most visually similar approved media items using CLIP vector cosine distance';

-- ─────────────────────────────────────────────────────────────
-- HELPER VIEW: creator_stats
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE VIEW creator_stats AS
SELECT
    u.id                                        AS creator_id,
    u.username,
    u.display_name,
    COUNT(DISTINCT m.id)                        AS total_media,
    COALESCE(SUM(m.download_count), 0)          AS total_downloads,
    COALESCE(SUM(m.view_count), 0)              AS total_views,
    COALESCE(SUM(t.creator_payout_cents), 0)    AS total_payout_cents,
    COUNT(DISTINCT t.id)                        AS total_sales
FROM users u
LEFT JOIN media m        ON m.creator_id = u.id AND m.deleted_at IS NULL
LEFT JOIN transactions t ON t.creator_id = u.id AND t.status = 'completed'
WHERE u.role = 'creator' AND u.deleted_at IS NULL
GROUP BY u.id, u.username, u.display_name;

-- ─────────────────────────────────────────────────────────────
-- DONE
-- ─────────────────────────────────────────────────────────────
-- Run this file on first boot via docker-entrypoint-initdb.d
-- or manually: psql -U $POSTGRES_USER -d $POSTGRES_DB -f 01_schema.sql
