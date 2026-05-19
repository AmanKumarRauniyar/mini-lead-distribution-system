-- Idempotent PostgreSQL CHECK constraints (safe to re-run after `prisma db push`).
-- Prisma 6 does not emit @@check from schema; apply for stronger DB-level integrity.

ALTER TABLE providers DROP CONSTRAINT IF EXISTS provider_monthly_quota_positive;
ALTER TABLE providers
  ADD CONSTRAINT provider_monthly_quota_positive CHECK (monthly_quota > 0);

ALTER TABLE providers DROP CONSTRAINT IF EXISTS provider_remaining_quota_non_negative;
ALTER TABLE providers
  ADD CONSTRAINT provider_remaining_quota_non_negative CHECK (remaining_quota >= 0);

ALTER TABLE providers DROP CONSTRAINT IF EXISTS provider_remaining_lte_monthly;
ALTER TABLE providers
  ADD CONSTRAINT provider_remaining_lte_monthly CHECK (remaining_quota <= monthly_quota);

ALTER TABLE allocation_states DROP CONSTRAINT IF EXISTS allocation_state_index_non_negative;
ALTER TABLE allocation_states
  ADD CONSTRAINT allocation_state_index_non_negative CHECK (last_assigned_provider_index >= -1);
