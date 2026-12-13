ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS read_at timestamptz;

CREATE OR REPLACE FUNCTION public.mark_chat_read(_chat_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_chat_member(auth.uid(), _chat_id) THEN RETURN 0; END IF;
  UPDATE public.chat_messages SET read_at = now()
   WHERE chat_id = _chat_id AND sender_id <> auth.uid() AND read_at IS NULL AND status = 'posted';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.unread_dm_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.chat_messages m
  JOIN public.chats c ON c.id = m.chat_id
  WHERE auth.uid() IS NOT NULL AND (c.member_a = auth.uid() OR c.member_b = auth.uid())
    AND m.sender_id <> auth.uid() AND m.read_at IS NULL AND m.status = 'posted' AND c.ended_at IS NULL
$$;

REVOKE ALL ON FUNCTION public.mark_chat_read(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unread_dm_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_chat_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unread_dm_count() TO authenticated;