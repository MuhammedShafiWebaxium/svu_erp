-- Leave existing rows undated rather than assigning inaccurate creation dates.
ALTER TABLE courses ADD COLUMN created_at timestamptz;
ALTER TABLE branches ADD COLUMN created_at timestamptz;
ALTER TABLE program_subjects ADD COLUMN created_at timestamptz;

ALTER TABLE courses ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE branches ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE program_subjects ALTER COLUMN created_at SET DEFAULT now();
