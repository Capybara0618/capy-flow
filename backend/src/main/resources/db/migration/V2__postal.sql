-- No public listing, article join, plaintext access keys or recipient address.
CREATE TABLE postcards (
    id uuid PRIMARY KEY,
    open_hash bytea NOT NULL UNIQUE,
    receipt_hash bytea NOT NULL UNIQUE,
    sender text NOT NULL CHECK (char_length(sender) BETWEEN 1 AND 6),
    recipient text NOT NULL CHECK (char_length(recipient) BETWEEN 1 AND 6),
    message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 36),
    pose text NOT NULL,
    notify_email text,
    reply_sender text,
    reply_recipient text,
    reply_message text,
    reply_pose text,
    reported_at timestamptz,
    reply_reported_at timestamptz,
    mail_attempts smallint NOT NULL DEFAULT 0,
    last_attempt timestamptz,
    expires_at timestamptz NOT NULL DEFAULT now() + interval '2160 hours',
    CHECK ((reply_message IS NULL) = (reply_sender IS NULL)
       AND (reply_message IS NULL) = (reply_recipient IS NULL)
       AND (reply_message IS NULL) = (reply_pose IS NULL)),
    CHECK (open_hash <> receipt_hash)
);
CREATE INDEX postcards_expiry ON postcards(expires_at);
-- Limits are independent of deleting/recreating a message. No raw addresses or IPs.
CREATE TABLE postal_limits (
    bucket bytea PRIMARY KEY,
    attempts integer NOT NULL,
    resets_at timestamptz NOT NULL
);
