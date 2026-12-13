import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type FriendState = "none" | "sent" | "received" | "friends";
type Row = { id: string; requester_id: string; addressee_id: string; status: string };

/** Mutual friends and pending requests for the signed-in member (RLS: only the two parties see a row). */
export function useFriends() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["friendships", user?.id];
  const q = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("friendships").select("id, requester_id, addressee_id, status");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const rows = q.data ?? [];
  const other = (r: Row) => (r.requester_id === user?.id ? r.addressee_id : r.requester_id);
  const byOther = new Map(rows.map((r) => [other(r), r]));
  const friendIds = new Set(rows.filter((r) => r.status === "accepted").map(other));
  const incoming = rows.filter((r) => r.status === "pending" && r.addressee_id === user?.id).map((r) => r.requester_id);

  function stateOf(id: string): FriendState {
    const r = byOther.get(id);
    if (!r) return "none";
    if (r.status === "accepted") return "friends";
    return r.requester_id === user?.id ? "sent" : "received";
  }
  const refresh = () => qc.invalidateQueries({ queryKey: key });

  async function send(id: string) {
    if (!user) return;
    const { error } = await supabase.from("friendships").insert({ requester_id: user.id, addressee_id: id });
    if (error && error.code !== "23505") throw error;
    await refresh();
  }
  async function accept(id: string) {
    const r = byOther.get(id);
    if (!r) return;
    const { error } = await supabase.from("friendships").update({ status: "accepted", responded_at: new Date().toISOString() }).eq("id", r.id);
    if (error) throw error;
    await refresh();
  }
  /** Decline, cancel or unfriend: removes the row for both people. */
  async function remove(id: string) {
    const r = byOther.get(id);
    if (!r) return;
    const { error } = await supabase.from("friendships").delete().eq("id", r.id);
    if (error) throw error;
    await refresh();
  }
  return { friendIds, incoming, stateOf, send, accept, remove };
}
