-- Central private object catalog. Binary content stays in Cloudflare R2; PostgreSQL stores metadata and audit events.
CREATE TABLE IF NOT EXISTS storage_objects (
  id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  product_key text NOT NULL CHECK (product_key ~ '^[a-z0-9-]{2,40}$'),
  object_key text NOT NULL UNIQUE,
  filename text NOT NULL,
  content_type text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  folder text NOT NULL DEFAULT '',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  checksum_sha256 text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS storage_objects_owner_product_recent_idx ON storage_objects(owner_user_id, product_key, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS storage_objects_owner_folder_idx ON storage_objects(owner_user_id, product_key, folder) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS storage_objects_tags_gin_idx ON storage_objects USING GIN(tags);
CREATE TABLE IF NOT EXISTS storage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  object_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('uploaded','downloaded','renamed','moved','version_created','deleted','restored')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS storage_events_owner_recent_idx ON storage_events(owner_user_id, created_at DESC);
