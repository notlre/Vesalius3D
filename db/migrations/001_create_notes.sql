CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY,
  owner_id UUID NOT NULL,
  title VARCHAR(120) NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notes_owner_updated_at_idx
  ON notes (owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS note_references (
  note_id UUID NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
  system VARCHAR(10) NOT NULL CHECK (system IN ('skeletal', 'muscular')),
  part_id INTEGER NOT NULL CHECK (part_id >= 0),
  PRIMARY KEY (note_id, system, part_id)
);
