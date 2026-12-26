-- Keep only opaque digests, including after a withdrawal. A delayed retry must
-- not recreate a deleted letter during its original 90-day lifetime.
CREATE TABLE postal_requests (
    request_hash bytea PRIMARY KEY,
    binding_hash bytea NOT NULL,
    expires_at timestamptz NOT NULL DEFAULT now() + interval '2160 hours'
);
CREATE INDEX postal_requests_expiry ON postal_requests(expires_at);
