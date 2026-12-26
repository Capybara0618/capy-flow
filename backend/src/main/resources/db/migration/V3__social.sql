CREATE TABLE moments (
    id uuid PRIMARY KEY,
    body text NOT NULL CHECK (char_length(body) <= 3000),
    song_id varchar(64),
    home boolean NOT NULL DEFAULT false,
    published_at timestamptz,
    modified_at timestamptz NOT NULL DEFAULT now(),
    stamp bigint NOT NULL DEFAULT 1 CHECK (stamp > 0)
);
CREATE INDEX moments_by_date ON moments(published_at DESC) WHERE published_at IS NOT NULL;
CREATE TABLE moment_media (
    moment_id uuid NOT NULL REFERENCES moments(id),
    media_id uuid NOT NULL REFERENCES media(id),
    position smallint NOT NULL CHECK (position BETWEEN 0 AND 8),
    PRIMARY KEY(moment_id, media_id),
    UNIQUE(moment_id, position)
);
CREATE INDEX moment_media_usage ON moment_media(media_id);
CREATE TABLE moment_likes (
    moment_id uuid NOT NULL REFERENCES moments(id),
    visitor uuid NOT NULL,
    PRIMARY KEY(moment_id, visitor)
);

-- Moving unused files out of media keeps the existing article FK effective for every revision.
CREATE TABLE recycled_media (
    LIKE media INCLUDING ALL,
    recycled_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE VIEW public_media AS
SELECT m.id, m.mime, m.data FROM media m
WHERE EXISTS (
  SELECT 1 FROM revision_media rm JOIN articles a ON (rm.article_id, rm.number) = (a.id, a.live_no)
  WHERE rm.media_id = m.id AND a.trashed_at IS NULL
) OR EXISTS (
  SELECT 1 FROM moment_media mm JOIN moments p ON mm.moment_id = p.id
  WHERE mm.media_id = m.id AND p.published_at IS NOT NULL
);

-- A subject is either an article slug (p-...) or a moment UUID. Replies cannot switch subjects.
CREATE TABLE comments (
    id uuid PRIMARY KEY,
    subject varchar(38) NOT NULL,
    parent_id uuid,
    nickname text NOT NULL CHECK (char_length(nickname) BETWEEN 1 AND 24),
    body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    author boolean NOT NULL DEFAULT false,
    state text NOT NULL CHECK (state IN ('public','pending','hidden')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (subject,id),
    FOREIGN KEY (subject,parent_id) REFERENCES comments(subject,id)
);
CREATE INDEX comments_on_subject ON comments(subject,created_at DESC);
CREATE INDEX comments_parent ON comments(parent_id);
CREATE VIEW public_subjects AS
SELECT slug AS subject FROM public_articles
UNION ALL
SELECT id::text FROM moments WHERE published_at IS NOT NULL;

-- Hiding a reply or withdrawing a post suppresses the subtree without losing prior moderation.
CREATE VIEW public_comments AS
WITH RECURSIVE visible AS (
  SELECT c.* FROM comments c JOIN public_subjects s USING(subject)
  WHERE c.parent_id IS NULL AND c.state='public'
  UNION ALL
  SELECT c.* FROM comments c JOIN visible v ON c.parent_id=v.id
  WHERE c.state='public'
)
SELECT * FROM visible;
