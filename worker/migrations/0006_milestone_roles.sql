-- 30 Dec 2026 code review: one milestone role code per account per milestone, whatever the
-- league. role_asked = 1 on the row that handed out the code.
ALTER TABLE milestones ADD COLUMN role_asked INTEGER NOT NULL DEFAULT 0;
UPDATE milestones SET role_asked = 1 WHERE claim_hash IS NOT NULL OR claim_user IS NOT NULL;
