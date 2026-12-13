ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS status public.message_status NOT NULL DEFAULT 'posted';
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS offsite boolean NOT NULL DEFAULT false;
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS ended_at timestamptz;

-- Only server functions (scam shield) write DMs and chat requests.
DROP POLICY IF EXISTS "Chat members send as themselves" ON public.chat_messages;
REVOKE INSERT ON public.chat_messages FROM authenticated;
DROP POLICY IF EXISTS "Verified members send requests" ON public.chat_requests;
REVOKE INSERT ON public.chat_requests FROM authenticated;

DROP POLICY IF EXISTS "Chat members read messages" ON public.chat_messages;
CREATE POLICY "Chat members read messages" ON public.chat_messages FOR SELECT TO authenticated
  USING (public.is_chat_member(auth.uid(), chat_id) AND (status = 'posted' OR sender_id = auth.uid()));

-- Blocked members never see each other in browse.
DROP POLICY IF EXISTS "Verified members browse active members" ON public.members;
CREATE POLICY "Verified members browse active members" ON public.members FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid()) OR (public.is_verified_member(auth.uid()) AND status = 'active' AND verified AND NOT hidden_from_browse AND NOT public.is_blocked_between(auth.uid(), id)));

ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_requests;