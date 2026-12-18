ALTER TABLE courses ADD COLUMN code text;
ALTER TABLE branches ADD COLUMN code text;
CREATE UNIQUE INDEX courses_code_unique ON courses (upper(code));
CREATE UNIQUE INDEX branches_code_unique ON branches (course_id, upper(code));

CREATE TABLE program_syllabuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES courses(id),
  name text NOT NULL,
  start_period date NOT NULL,
  end_period date NOT NULL CHECK (end_period >= start_period),
  file_id uuid NOT NULL REFERENCES stored_files(id),
  UNIQUE (course_id, id),
  UNIQUE (course_id, name, start_period)
);

CREATE TABLE program_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme text NOT NULL,
  course_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  syllabus_id uuid NOT NULL,
  semester integer NOT NULL CHECK (semester > 0),
  title text NOT NULL,
  code text NOT NULL,
  category text NOT NULL,
  credit numeric(6,2) NOT NULL CHECK (credit >= 0),
  FOREIGN KEY (course_id,branch_id) REFERENCES branches(course_id,id),
  FOREIGN KEY (course_id,syllabus_id) REFERENCES program_syllabuses(course_id,id)
);
CREATE UNIQUE INDEX program_subjects_code_unique
  ON program_subjects (syllabus_id, branch_id, upper(scheme), upper(code));
