-- Short Chinese queries need single characters and adjacent pairs. GIN finds
-- candidates, then strpos checks the literal phrase, including '%' and '_'.
CREATE FUNCTION discovery_terms(value text) RETURNS text[]
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
    SELECT ARRAY(
        SELECT DISTINCT token FROM (
            SELECT ch, lead(ch) OVER (ORDER BY pos) AS following
            FROM unnest(string_to_array(lower(value), NULL)) WITH ORDINALITY AS chars(ch,pos)
        ) pairs CROSS JOIN LATERAL unnest(ARRAY[ch, ch || following]) words(token)
        WHERE token IS NOT NULL
    )
$$;

-- Only published article pointers are queued. Replacing or removing the public
-- version invalidates the old plain text in the publishing transaction itself.
CREATE TABLE article_search (
    slug text PRIMARY KEY REFERENCES articles(slug) ON DELETE CASCADE,
    revision integer NOT NULL,
    plain text,
    terms text[]
);
INSERT INTO article_search(slug, revision)
    SELECT slug,live_no FROM articles WHERE live_no IS NOT NULL AND trashed_at IS NULL;

CREATE FUNCTION update_search_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM article_search WHERE slug=NEW.slug;
    IF NEW.live_no IS NOT NULL AND NEW.trashed_at IS NULL THEN
        INSERT INTO article_search(slug,revision) VALUES (NEW.slug,NEW.live_no);
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER search_version AFTER INSERT OR UPDATE OF live_no,trashed_at ON articles
    FOR EACH ROW EXECUTE FUNCTION update_search_version();
CREATE INDEX article_search_dirty ON article_search(slug) WHERE plain IS NULL;
CREATE INDEX article_search_terms ON article_search USING gin(terms);

ALTER TABLE moments ADD COLUMN search_terms text[] GENERATED ALWAYS AS
    (CASE WHEN published_at IS NOT NULL THEN discovery_terms('碎片 ' || CASE WHEN body='' THEN '图文碎片' ELSE body END) END) STORED;
CREATE INDEX moments_search ON moments USING gin(search_terms) WHERE published_at IS NOT NULL;
ALTER TABLE listening_tracks ADD COLUMN search_terms text[] GENERATED ALWAYS AS
    (CASE WHEN NOT removed THEN discovery_terms('听歌房 ' || title || ' ' || artist) END) STORED;
CREATE INDEX listening_search ON listening_tracks USING gin(search_terms) WHERE NOT removed;

CREATE INDEX home_stories ON articles(pinned DESC, first_published_at DESC, slug DESC)
    WHERE trashed_at IS NULL;
CREATE INDEX home_moment ON moments(published_at DESC,id)
    WHERE home AND published_at IS NOT NULL;
CREATE INDEX home_song ON listening_tracks(edited_at DESC,id DESC)
    WHERE local_audio AND NOT removed;
