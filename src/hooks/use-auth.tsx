import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useServerFn } from "@tanstack/react-start";
import { captureNextSignin } from "@/lib/signin-network.functions";

export type Member = Database["public"]["Tables"]["members"]["Row"];

type AuthState = {
  ready: boolean;
  session: Session | null;
  user: User | null;
  member: Member | null;
  isStaff: boolean;
  isOwner: boolean;
  pendingReview: boolean;
  idRequired: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [isStaff, setIsStaff] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [pendingReview, setPendingReview] = useState(false);
  const [idRequired, setIdRequired] = useState(true);
  const captureConnection = useServerFn(captureNextSignin);

  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const capture = async (attempt: number) => {
      try {
        const result = await captureConnection();
        if (result.ok) return;
      } catch { /* Connection capture must never prevent sign-in. */ }
      if (!cancelled && attempt < 3) retry = setTimeout(() => void capture(attempt + 1), 3000);
    };
    void capture(1);
    return () => { cancelled = true; clearTimeout(retry); };
  }, [ready, user?.id, captureConnection]);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    void supabase.from("verification_settings").select("id_required").eq("id", true).maybeSingle()
      .then(({ data }) => setIdRequired(data?.id_required ?? true));
    if (!s) {
      setUser(null);
      setMember(null);
      setIsStaff(false);
      setIsOwner(false);
      setPendingReview(false);
      setReady(true);
      return;
    }
    const [{ data: u }, { data: m }, { data: staff }, { data: owner }, { data: pend }, { data: ownLocation }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("members").select("*").eq("id", s.user.id).maybeSingle(),
      supabase.rpc("is_staff", { _user_id: s.user.id }),
      supabase.rpc("has_staff_role", { _user_id: s.user.id, _role: "owner" }),
      supabase.from("verifications").select("id").eq("member_id", s.user.id).eq("status", "pending").limit(1),
      supabase.from("member_private").select("location_city, location_state").eq("member_id", s.user.id).maybeSingle(),
    ]);
    setUser(u.user ?? s.user);
    // Only the signed-in member gets their private captured area, never another member.
    setMember(m ? { ...m, city: m.location_hidden ? ownLocation?.location_city ?? null : m.city, state: m.location_hidden ? ownLocation?.location_state ?? null : m.state } : null);
    setIsStaff(!!staff);
    setIsOwner(!!owner);
    setPendingReview((pend ?? []).length > 0);
    setReady(true);
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        // defer to avoid calling supabase inside the auth callback
        setTimeout(() => void load(s), 0);
      }
    });
    supabase.auth.getSession().then(({ data }) => load(data.session));
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session);
  }, [load]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ ready, session, user, member, isStaff, isOwner, pendingReview, idRequired, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
