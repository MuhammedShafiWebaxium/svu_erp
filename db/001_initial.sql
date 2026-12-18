CREATE TABLE admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  actor_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'student')),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expiry ON sessions (expires_at);
CREATE TABLE login_attempts (
  key text NOT NULL,
  bucket bigint NOT NULL,
  attempts integer NOT NULL DEFAULT 1,
  PRIMARY KEY (key, bucket)
);
CREATE INDEX login_attempts_bucket ON login_attempts (bucket);
CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE
);
CREATE TABLE branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id),
  name text NOT NULL,
  UNIQUE (course_id, name),
  UNIQUE (course_id, id)
);
CREATE TABLE students (
  id text PRIMARY KEY,
  course_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  enrollment_id text,
  application_id text,
  profile jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (course_id, branch_id) REFERENCES branches(course_id, id)
);
CREATE INDEX students_updated ON students (updated_at DESC);
CREATE INDEX students_enrollment ON students (enrollment_id);
CREATE INDEX students_application ON students (application_id);
CREATE TABLE evaluations (
  student_id text PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  stage integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Pending'
);
CREATE TABLE evaluation_subjects (
  student_id text NOT NULL REFERENCES evaluations(student_id) ON DELETE CASCADE,
  position integer NOT NULL,
  details jsonb NOT NULL,
  PRIMARY KEY (student_id, position)
);
CREATE TABLE previous_subjects (
  student_id text PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  details jsonb NOT NULL
);
CREATE TABLE campus_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('assignments','classes','internships','projects','announcements')),
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campus_items_list ON campus_items (kind, created_at DESC);
CREATE TABLE support_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  subject text NOT NULL,
  category text NOT NULL,
  priority text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  resolution_requested_at timestamptz,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_threads_student ON support_threads (student_id, last_message_at DESC);
CREATE TABLE support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
  sender_id text NOT NULL,
  sender_type text NOT NULL,
  sender_name text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE support_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
  actor_type text NOT NULL,
  actor_name text NOT NULL,
  event_type text NOT NULL,
  old_value text,
  new_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_by_thread ON support_messages (thread_id, created_at);
CREATE INDEX events_by_thread ON support_events (thread_id, created_at);
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id text REFERENCES students(id) ON DELETE CASCADE,
  recipient_type text NOT NULL CHECK (recipient_type IN ('ADMIN', 'STUDENT')),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link text,
  read_at timestamptz,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((recipient_type = 'STUDENT') = (student_id IS NOT NULL))
);
CREATE INDEX notifications_inbox ON notifications (recipient_type, student_id, created_at DESC) WHERE NOT is_deleted;
CREATE TABLE stored_files (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  owner_role text NOT NULL CHECK (owner_role IN ('admin','student')),
  object_key text NOT NULL UNIQUE,
  name text NOT NULL,
  content_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
