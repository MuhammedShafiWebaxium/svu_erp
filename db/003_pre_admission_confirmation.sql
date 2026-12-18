ALTER TABLE pre_admissions ALTER COLUMN admission_batch DROP NOT NULL;
ALTER TABLE pre_admissions ADD COLUMN admitted_at timestamptz;
