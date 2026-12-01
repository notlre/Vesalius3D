-- Vesalius3D Supabase Schema (Notes, Inline References, Learn Progress)
-- Run once in the Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL DEFAULT 'Untitled note' CHECK (char_length(title) <= 120),
  body TEXT NOT NULL DEFAULT '' CHECK (char_length(body) <= 40000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notes_owner_updated_at_idx
  ON public.notes (owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.note_references (
  note_id UUID NOT NULL REFERENCES public.notes (id) ON DELETE CASCADE,
  system VARCHAR(10) NOT NULL CHECK (system IN ('skeletal', 'muscular')),
  part_id INTEGER NOT NULL CHECK (part_id >= 0),
  PRIMARY KEY (note_id, system, part_id)
);

CREATE TABLE IF NOT EXISTS public.learn_progress (
  owner_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  system VARCHAR(10) NOT NULL CHECK (system IN ('skeletal', 'muscular')),
  region VARCHAR(40) NOT NULL CHECK (region IN (
    'head-and-neck',
    'chest-and-upper-back',
    'abdomen-and-lower-back',
    'arm-and-hand',
    'leg-and-foot'
  )),
  mode VARCHAR(10) NOT NULL CHECK (mode IN ('nameIt', 'findIt')),
  correct INTEGER NOT NULL CHECK (correct >= 0 AND correct <= total),
  total INTEGER NOT NULL CHECK (total > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, system, region, mode)
);

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notes_owner_all ON public.notes;
CREATE POLICY notes_owner_all ON public.notes
  FOR ALL TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS note_references_owner_all ON public.note_references;
CREATE POLICY note_references_owner_all ON public.note_references
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id AND n.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.notes n
      WHERE n.id = note_id AND n.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS learn_progress_owner_all ON public.learn_progress;
CREATE POLICY learn_progress_owner_all ON public.learn_progress
  FOR ALL TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Atomically updates a note and replaces its anatomy references under caller RLS.
CREATE OR REPLACE FUNCTION public.save_note(
  p_note_id UUID,
  p_title TEXT,
  p_body TEXT,
  p_refs JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_note public.notes%ROWTYPE;
  v_refs JSONB;
BEGIN
  IF p_refs IS NULL OR jsonb_typeof(p_refs) <> 'array' THEN
    RAISE EXCEPTION 'References must be a JSON array.';
  END IF;
  IF jsonb_array_length(p_refs) > 20 THEN
    RAISE EXCEPTION 'A note can have at most 20 references.';
  END IF;

  UPDATE public.notes
  SET title = COALESCE(NULLIF(btrim(p_title), ''), 'Untitled note'),
      body = COALESCE(p_body, ''),
      updated_at = now()
  WHERE id = p_note_id AND owner_id = auth.uid()
  RETURNING * INTO v_note;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  DELETE FROM public.note_references WHERE note_id = p_note_id;

  INSERT INTO public.note_references (note_id, system, part_id)
  SELECT DISTINCT p_note_id, r.system, r.part_id
  FROM jsonb_to_recordset(p_refs) AS r(system VARCHAR(10), part_id INTEGER);

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('system', system, 'partId', part_id) ORDER BY system, part_id),
    '[]'::jsonb
  )
  INTO v_refs
  FROM public.note_references
  WHERE note_id = p_note_id;

  RETURN jsonb_build_object(
    'id', v_note.id,
    'title', v_note.title,
    'body', v_note.body,
    'createdAt', v_note.created_at,
    'updatedAt', v_note.updated_at,
    'references', v_refs
  );
END;
$$;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.note_references TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.learn_progress TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_note(UUID, TEXT, TEXT, JSONB) TO authenticated;
