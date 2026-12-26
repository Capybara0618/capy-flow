-- A photo can mean different things in different posts. Never attach a
-- private draft's description to the shared media file.
ALTER TABLE moment_media ADD COLUMN alt_text text NOT NULL DEFAULT ''
    CHECK (char_length(alt_text) <= 160);
