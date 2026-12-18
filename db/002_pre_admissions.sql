CREATE TABLE pre_admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  programme text NOT NULL,
  admission_batch text NOT NULL,
  application_details jsonb NOT NULL CHECK (jsonb_typeof(application_details) = 'object'),
  created_by uuid NOT NULL REFERENCES admins(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pre_admissions_recency ON pre_admissions (created_at DESC, id DESC);
