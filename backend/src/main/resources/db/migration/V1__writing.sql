-- A draft, a scheduled publication and a public page each point to an immutable revision.
CREATE TABLE articles (
    id uuid PRIMARY KEY,
    slug text UNIQUE NOT NULL,
    stamp bigint NOT NULL DEFAULT 1 CHECK (stamp > 0),
    draft_no integer NOT NULL DEFAULT 1,
    live_no integer,
    scheduled_no integer,
    publish_at timestamptz,
    scheduled_pin boolean NOT NULL DEFAULT false,
    pinned boolean NOT NULL DEFAULT false,
    first_published_at timestamptz,
    last_published_at timestamptz,
    trashed_at timestamptz,
    modified_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((publish_at IS NULL) = (scheduled_no IS NULL)),
    CHECK (scheduled_no IS NOT NULL OR NOT scheduled_pin),
    CHECK (live_no IS NOT NULL OR NOT pinned),
    CHECK (live_no IS NULL OR (first_published_at IS NOT NULL AND last_published_at IS NOT NULL)),
    CHECK (trashed_at IS NULL OR (live_no IS NULL AND scheduled_no IS NULL))
);
CREATE UNIQUE INDEX one_home_pick ON articles (pinned) WHERE pinned;
CREATE INDEX publication_queue ON articles (publish_at) WHERE scheduled_no IS NOT NULL;

CREATE TABLE revisions (
    article_id uuid NOT NULL REFERENCES articles(id),
    number integer NOT NULL CHECK (number > 0),
    title text NOT NULL CHECK (char_length(title) <= 120),
    body text NOT NULL CHECK (char_length(body) <= 150000),
    category text NOT NULL CHECK (category IN ('tech','project','essay','review')),
    excerpt text NOT NULL CHECK (char_length(excerpt) <= 300),
    tags text NOT NULL CHECK (char_length(tags) <= 160),
    source text NOT NULL CHECK (source IN ('write','restore','conflict','import')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (article_id, number)
);
ALTER TABLE articles
    ADD FOREIGN KEY (id, draft_no) REFERENCES revisions(article_id, number) DEFERRABLE INITIALLY DEFERRED,
    ADD FOREIGN KEY (id, live_no) REFERENCES revisions(article_id, number),
    ADD FOREIGN KEY (id, scheduled_no) REFERENCES revisions(article_id, number);

CREATE TABLE media (
    id uuid PRIMARY KEY,
    mime text NOT NULL CHECK (mime IN ('image/png','image/jpeg','image/webp')),
    data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 4194304),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE revision_media (
    article_id uuid NOT NULL,
    number integer NOT NULL,
    media_id uuid NOT NULL REFERENCES media(id),
    PRIMARY KEY (article_id, number, media_id),
    FOREIGN KEY (article_id, number) REFERENCES revisions(article_id, number)
);
CREATE INDEX media_usage ON revision_media (media_id);

-- Keep public queries independent from studio detail/history queries.
CREATE VIEW public_articles AS
SELECT a.slug, a.first_published_at, a.last_published_at, a.pinned,
       r.title, r.body, r.category, r.excerpt, r.tags
FROM articles a JOIN revisions r ON (a.id, a.live_no) = (r.article_id, r.number)
WHERE a.trashed_at IS NULL;
CREATE VIEW public_media AS
SELECT m.id, m.mime, m.data FROM media m
WHERE EXISTS (
  SELECT 1 FROM revision_media rm JOIN articles a ON (rm.article_id, rm.number) = (a.id, a.live_no)
  WHERE rm.media_id = m.id AND a.trashed_at IS NULL
);

-- A lost save response may be retried. Never insert a second revision for the same request.
CREATE TABLE save_receipts (
    request_id uuid PRIMARY KEY,
    article_id uuid NOT NULL,
    number integer NOT NULL,
    stamp bigint NOT NULL,
    FOREIGN KEY (article_id, number) REFERENCES revisions(article_id, number)
);
