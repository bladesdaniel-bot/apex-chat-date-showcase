
-- ===== Enums =====
CREATE TYPE public.staff_role AS ENUM ('owner','admin','moderator');
CREATE TYPE public.member_status AS ENUM ('active','on_hold','locked','banned','paused');
CREATE TYPE public.here_for AS ENUM ('dating','friends','just_chatting');
CREATE TYPE public.age_group AS ENUM ('18-24','25-34','35-44','45-54','55+');
CREATE TYPE public.location_display AS ENUM ('city','state');
CREATE TYPE public.verification_status AS ENUM ('pending','approved','rejected');
CREATE TYPE public.verification_type AS ENUM ('sign_up','re_verify');
CREATE TYPE public.room_type AS ENUM ('interest','city_age');
CREATE TYPE public.presence_status AS ENUM ('online','away');
CREATE TYPE public.message_status AS ENUM ('posted','hidden','held');
CREATE TYPE public.request_status AS ENUM ('pending','accepted','declined');
CREATE TYPE public.ticket_status AS ENUM ('open','waiting_on_member','solved');
CREATE TYPE public.flag_type AS ENUM ('location','spam','scam','voice','banned_match');
CREATE TYPE public.risk_level AS ENUM ('low','medium','high');

-- ===== staff_roles (only source of roles) =====
CREATE TABLE public.staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.staff_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_roles TO authenticated;
GRANT ALL ON public.staff_roles TO service_role;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_staff_role(_user_id uuid, _role public.staff_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_roles WHERE user_id = _user_id)
$$;
CREATE OR REPLACE FUNCTION public.is_admin_or_owner(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_roles WHERE user_id = _user_id AND role IN ('owner','admin'))
$$;

CREATE POLICY "Owner manages staff roles" ON public.staff_roles FOR ALL TO authenticated
  USING (public.has_staff_role(auth.uid(),'owner')) WITH CHECK (public.has_staff_role(auth.uid(),'owner'));

-- ===== audit_log =====
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_table text,
  target_id text,
  target_member_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads audit log" ON public.audit_log FOR SELECT TO authenticated
  USING (public.has_staff_role(auth.uid(),'owner'));

-- Explicit log entry (e.g. ID unlocks); only staff may call it, actor is taken from the session
CREATE OR REPLACE FUNCTION public.log_staff_action(_action text, _target_member uuid, _details jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'not allowed'; END IF;
  INSERT INTO public.audit_log(actor_id, action, target_member_id, details)
  VALUES (auth.uid(), _action, _target_member, coalesce(_details,'{}'::jsonb));
END $$;
REVOKE EXECUTE ON FUNCTION public.log_staff_action(text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_staff_action(text, uuid, jsonb) TO authenticated;

-- Automatic audit of every staff write
CREATE OR REPLACE FUNCTION public.audit_staff_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  IF auth.uid() IS NOT NULL AND public.is_staff(auth.uid()) THEN
    IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
    INSERT INTO public.audit_log(actor_id, action, target_table, target_id, details)
    VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, (to_jsonb(r)->>'id'),
      CASE WHEN TG_OP = 'UPDATE' THEN jsonb_build_object('before', to_jsonb(OLD) - 'id_number_hash', 'after', to_jsonb(NEW) - 'id_number_hash')
           ELSE jsonb_build_object('row', to_jsonb(r) - 'id_number_hash') END);
  END IF;
  RETURN NULL;
END $$;

-- ===== members (public profile fields only) =====
CREATE TABLE public.members (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 24),
  photo_path text,
  bio text CHECK (char_length(bio) <= 500),
  city text,
  state text,
  show_city_or_state public.location_display NOT NULL DEFAULT 'state',
  age_group public.age_group,
  here_for public.here_for NOT NULL DEFAULT 'just_chatting',
  verified boolean NOT NULL DEFAULT false,
  founding_badge boolean NOT NULL DEFAULT false,
  status public.member_status NOT NULL DEFAULT 'active',
  hidden_from_browse boolean NOT NULL DEFAULT false,
  last_active timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.members TO authenticated;
-- members may only set their own editable fields; verified/badge/status are server/staff only
GRANT INSERT (id, username, photo_path, bio, city, state, show_city_or_state, age_group, here_for, hidden_from_browse) ON public.members TO authenticated;
GRANT UPDATE (username, photo_path, bio, city, state, show_city_or_state, age_group, here_for, hidden_from_browse, last_active) ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_verified_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.members WHERE id = _user_id AND verified AND status = 'active')
$$;

CREATE POLICY "Verified members browse active members" ON public.members FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff(auth.uid())
    OR (public.is_verified_member(auth.uid()) AND status = 'active' AND verified AND NOT hidden_from_browse));
CREATE POLICY "Members create own profile" ON public.members FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "Members edit own profile" ON public.members FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Members delete own profile" ON public.members FOR DELETE TO authenticated USING (id = auth.uid());

-- ===== member_private =====
CREATE TABLE public.member_private (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  email text,
  phone text,
  birth_date date,
  device_ids text[] NOT NULL DEFAULT '{}',
  ip_state_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_private TO authenticated;
GRANT ALL ON public.member_private TO service_role;
ALTER TABLE public.member_private ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Member reads own private data" ON public.member_private FOR SELECT TO authenticated USING (member_id = auth.uid());

-- ===== verifications =====
CREATE TABLE public.verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  id_photo_path text,
  selfie_path text,
  id_number_hash text,  -- salted hash computed server-side; raw number never stored
  status public.verification_status NOT NULL DEFAULT 'pending',
  type public.verification_type NOT NULL DEFAULT 'sign_up',
  reviewer_id uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.verifications TO authenticated;
GRANT ALL ON public.verifications TO service_role;
ALTER TABLE public.verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Member sees own verification" ON public.verifications FOR SELECT TO authenticated USING (member_id = auth.uid());
CREATE POLICY "Owner reviews verifications" ON public.verifications FOR SELECT TO authenticated USING (public.has_staff_role(auth.uid(),'owner'));
GRANT UPDATE (status, reviewer_id, reviewed_at) ON public.verifications TO authenticated;
CREATE POLICY "Owner updates verifications" ON public.verifications FOR UPDATE TO authenticated
  USING (public.has_staff_role(auth.uid(),'owner')) WITH CHECK (public.has_staff_role(auth.uid(),'owner'));

-- ===== banned_identities =====
CREATE TABLE public.banned_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  id_number_hash text,
  card_fingerprint text,
  phone text,
  email text,
  device_id text,
  area text,
  banned_member_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.banned_identities TO authenticated;
GRANT ALL ON public.banned_identities TO service_role;
ALTER TABLE public.banned_identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner and admins manage bans" ON public.banned_identities FOR ALL TO authenticated
  USING (public.is_admin_or_owner(auth.uid())) WITH CHECK (public.is_admin_or_owner(auth.uid()));

-- ===== rooms =====
CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.room_type NOT NULL,
  name text NOT NULL,
  city text,
  state text,
  age_group public.age_group,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verified members see rooms" ON public.rooms FOR SELECT TO authenticated
  USING (public.is_verified_member(auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Admins manage rooms" ON public.rooms FOR ALL TO authenticated
  USING (public.is_admin_or_owner(auth.uid())) WITH CHECK (public.is_admin_or_owner(auth.uid()));

-- ===== room_members =====
CREATE TABLE public.room_members (
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  presence public.presence_status NOT NULL DEFAULT 'online',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, member_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_members TO authenticated;
GRANT ALL ON public.room_members TO service_role;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verified members see who is in rooms" ON public.room_members FOR SELECT TO authenticated
  USING (public.is_verified_member(auth.uid()) OR public.is_staff(auth.uid()));
CREATE POLICY "Verified members join rooms" ON public.room_members FOR INSERT TO authenticated
  WITH CHECK (member_id = auth.uid() AND public.is_verified_member(auth.uid()));
CREATE POLICY "Members update own presence" ON public.room_members FOR UPDATE TO authenticated
  USING (member_id = auth.uid()) WITH CHECK (member_id = auth.uid());
CREATE POLICY "Members leave rooms; staff remove" ON public.room_members FOR DELETE TO authenticated
  USING (member_id = auth.uid() OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.is_in_room(_user_id uuid, _room_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.room_members WHERE member_id = _user_id AND room_id = _room_id)
$$;

-- ===== blocks =====
CREATE TABLE public.blocks (
  blocker_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;
GRANT ALL ON public.blocks TO service_role;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Blocker manages own blocks" ON public.blocks FOR ALL TO authenticated
  USING (blocker_id = auth.uid()) WITH CHECK (blocker_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_blocked_between(_a uuid, _b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.blocks WHERE (blocker_id=_a AND blocked_id=_b) OR (blocker_id=_b AND blocked_id=_a))
$$;

-- ===== messages (room) =====
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  status public.message_status NOT NULL DEFAULT 'posted',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_room_created_idx ON public.messages(room_id, created_at DESC);
GRANT SELECT ON public.messages TO authenticated;
GRANT INSERT (room_id, sender_id, body) ON public.messages TO authenticated;
GRANT UPDATE (status) ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Room members read posted messages" ON public.messages FOR SELECT TO authenticated
  USING (public.is_staff(auth.uid()) OR sender_id = auth.uid()
    OR (status = 'posted' AND public.is_verified_member(auth.uid()) AND public.is_in_room(auth.uid(), room_id)
        AND NOT public.is_blocked_between(auth.uid(), sender_id)));
CREATE POLICY "Room members post as themselves" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_verified_member(auth.uid()) AND public.is_in_room(auth.uid(), room_id));
CREATE POLICY "Staff moderate messages" ON public.messages FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ===== chat_requests =====
CREATE TABLE public.chat_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  to_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  note text CHECK (char_length(note) <= 200),
  status public.request_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (from_id <> to_id)
);
GRANT SELECT ON public.chat_requests TO authenticated;
GRANT INSERT (from_id, to_id, note) ON public.chat_requests TO authenticated;
GRANT UPDATE (status) ON public.chat_requests TO authenticated;
GRANT ALL ON public.chat_requests TO service_role;
ALTER TABLE public.chat_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sender and receiver see requests" ON public.chat_requests FOR SELECT TO authenticated
  USING (from_id = auth.uid() OR to_id = auth.uid());
CREATE POLICY "Verified members send requests" ON public.chat_requests FOR INSERT TO authenticated
  WITH CHECK (from_id = auth.uid() AND public.is_verified_member(auth.uid()) AND NOT public.is_blocked_between(from_id, to_id));
CREATE POLICY "Receiver answers requests" ON public.chat_requests FOR UPDATE TO authenticated
  USING (to_id = auth.uid() AND status = 'pending') WITH CHECK (to_id = auth.uid() AND status IN ('accepted','declined'));

-- ===== chats / chat_messages =====
CREATE TABLE public.chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid UNIQUE REFERENCES public.chat_requests(id) ON DELETE SET NULL,
  member_a uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  member_b uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chats TO authenticated;
GRANT ALL ON public.chats TO service_role;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Chat members see chat" ON public.chats FOR SELECT TO authenticated
  USING (auth.uid() IN (member_a, member_b));

CREATE OR REPLACE FUNCTION public.is_chat_member(_user_id uuid, _chat_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.chats WHERE id = _chat_id AND _user_id IN (member_a, member_b))
$$;

-- Accepting a request opens the chat (no browser-side chat creation)
CREATE OR REPLACE FUNCTION public.open_chat_on_accept()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.responded_at := now();
  IF NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    INSERT INTO public.chats(request_id, member_a, member_b) VALUES (NEW.id, NEW.from_id, NEW.to_id)
    ON CONFLICT (request_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER chat_requests_open_chat BEFORE UPDATE OF status ON public.chat_requests
  FOR EACH ROW EXECUTE FUNCTION public.open_chat_on_accept();

CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_chat_created_idx ON public.chat_messages(chat_id, created_at);
GRANT SELECT ON public.chat_messages TO authenticated;
GRANT INSERT (chat_id, sender_id, body) ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Chat members read messages" ON public.chat_messages FOR SELECT TO authenticated
  USING (public.is_chat_member(auth.uid(), chat_id));
CREATE POLICY "Chat members send as themselves" ON public.chat_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_chat_member(auth.uid(), chat_id));

-- ===== reports =====
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  reported_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) <= 1000),
  location text,
  clip_id uuid,
  message_ids uuid[] NOT NULL DEFAULT '{}',
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reports TO authenticated;
GRANT INSERT (reporter_id, reported_id, reason, location, clip_id, message_ids) ON public.reports TO authenticated;
GRANT UPDATE (resolved) ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members file reports" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Staff read reports" ON public.reports FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff resolve reports" ON public.reports FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ===== voice_clips =====
CREATE TABLE public.voice_clips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  speaker_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  room_id uuid REFERENCES public.rooms(id) ON DELETE SET NULL,
  file_path text NOT NULL,
  length_seconds integer NOT NULL DEFAULT 0,
  flagged boolean NOT NULL DEFAULT false,
  delete_after timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.voice_clips TO authenticated;
GRANT ALL ON public.voice_clips TO service_role;
ALTER TABLE public.voice_clips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner and admins manage clips" ON public.voice_clips FOR ALL TO authenticated
  USING (public.is_admin_or_owner(auth.uid())) WITH CHECK (public.is_admin_or_owner(auth.uid()));

-- ===== support =====
CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  topic text NOT NULL CHECK (char_length(topic) <= 120),
  message text NOT NULL CHECK (char_length(message) <= 4000),
  status public.ticket_status NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT INSERT (member_id, topic, message) ON public.support_tickets TO authenticated;
GRANT UPDATE (status, updated_at) ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner and staff see tickets" ON public.support_tickets FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "Members open tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK (member_id = auth.uid());
CREATE POLICY "Staff update tickets" ON public.support_tickets FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.owns_ticket(_user_id uuid, _ticket_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.support_tickets WHERE id = _ticket_id AND member_id = _user_id)
$$;

CREATE TABLE public.support_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  from_staff boolean NOT NULL DEFAULT false,
  message text NOT NULL CHECK (char_length(message) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_replies TO authenticated;
GRANT INSERT (ticket_id, author_id, message) ON public.support_replies TO authenticated;
GRANT ALL ON public.support_replies TO service_role;
ALTER TABLE public.support_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ticket owner and staff read replies" ON public.support_replies FOR SELECT TO authenticated
  USING (public.owns_ticket(auth.uid(), ticket_id) OR public.is_staff(auth.uid()));
CREATE POLICY "Ticket owner and staff reply" ON public.support_replies FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND (public.owns_ticket(auth.uid(), ticket_id) OR public.is_staff(auth.uid())));

-- from_staff is set by the database, never by the browser
CREATE OR REPLACE FUNCTION public.set_reply_from_staff()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.from_staff := public.is_staff(NEW.author_id); RETURN NEW; END $$;
CREATE TRIGGER support_replies_from_staff BEFORE INSERT ON public.support_replies
  FOR EACH ROW EXECUTE FUNCTION public.set_reply_from_staff();

-- ===== subscriptions (written by server/Stripe webhook only) =====
CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL UNIQUE REFERENCES public.members(id) ON DELETE CASCADE,
  plan text NOT NULL,
  price_cents integer NOT NULL DEFAULT 0,
  trial_ends timestamptz,
  status text NOT NULL DEFAULT 'inactive',
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Member and owner read subscription" ON public.subscriptions FOR SELECT TO authenticated
  USING (member_id = auth.uid() OR public.has_staff_role(auth.uid(),'owner'));

-- ===== founding_spots (single counter row, public read) =====
CREATE TABLE public.founding_spots (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  free_total integer NOT NULL DEFAULT 200,
  free_used integer NOT NULL DEFAULT 0,
  paid_total integer NOT NULL DEFAULT 300,
  paid_used_or_held integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (free_used BETWEEN 0 AND free_total),
  CHECK (paid_used_or_held BETWEEN 0 AND paid_total)
);
INSERT INTO public.founding_spots(id) VALUES (1);
GRANT SELECT ON public.founding_spots TO anon, authenticated;
GRANT ALL ON public.founding_spots TO service_role;
ALTER TABLE public.founding_spots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads spot counts" ON public.founding_spots FOR SELECT TO anon, authenticated USING (true);

-- ===== flags =====
CREATE TABLE public.flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid REFERENCES public.members(id) ON DELETE CASCADE,
  type public.flag_type NOT NULL,
  risk public.risk_level NOT NULL DEFAULT 'low',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.flags TO authenticated;
GRANT ALL ON public.flags TO service_role;
ALTER TABLE public.flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read flags" ON public.flags FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff update flags" ON public.flags FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- ===== Audit triggers on every table staff can change =====
CREATE TRIGGER audit_staff_roles AFTER INSERT OR UPDATE OR DELETE ON public.staff_roles FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_members AFTER INSERT OR UPDATE OR DELETE ON public.members FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_verifications AFTER INSERT OR UPDATE OR DELETE ON public.verifications FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_banned_identities AFTER INSERT OR UPDATE OR DELETE ON public.banned_identities FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_rooms AFTER INSERT OR UPDATE OR DELETE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_room_members AFTER DELETE ON public.room_members FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_messages AFTER UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_reports AFTER UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_voice_clips AFTER UPDATE OR DELETE ON public.voice_clips FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_support_tickets AFTER UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_support_replies AFTER INSERT ON public.support_replies FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();
CREATE TRIGGER audit_flags AFTER UPDATE ON public.flags FOR EACH ROW EXECUTE FUNCTION public.audit_staff_change();

-- Helper functions are for policies only; keep them away from anonymous callers
REVOKE EXECUTE ON FUNCTION public.has_staff_role(uuid, public.staff_role), public.is_staff(uuid), public.is_admin_or_owner(uuid),
  public.is_verified_member(uuid), public.is_in_room(uuid, uuid), public.is_blocked_between(uuid, uuid),
  public.is_chat_member(uuid, uuid), public.owns_ticket(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_staff_role(uuid, public.staff_role), public.is_staff(uuid), public.is_admin_or_owner(uuid),
  public.is_verified_member(uuid), public.is_in_room(uuid, uuid), public.is_blocked_between(uuid, uuid),
  public.is_chat_member(uuid, uuid), public.owns_ticket(uuid, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_staff_change(), public.open_chat_on_accept(), public.set_reply_from_staff() FROM PUBLIC, anon, authenticated;
