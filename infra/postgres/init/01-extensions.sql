-- Extensions used across phases. Runs once on first cluster init.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- gen_random_uuid() (also in PG13+ core)
CREATE EXTENSION IF NOT EXISTS "vector";    -- pgvector, for AI embeddings (Phase 5)
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- trigram search helpers
