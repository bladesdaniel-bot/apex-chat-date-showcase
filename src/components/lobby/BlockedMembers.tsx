import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Lists members you blocked, with Unblock. Only usernames are shown. */
export function BlockedMembers({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["my-blocks", userId],
    queryFn: async () => {
      const { data: rows } = await supabase.from("blocks").select("blocked_id, created_at").eq("blocker_id", userId).order("created_at", { ascending: false });
      const ids = (rows ?? []).map((r) => r.blocked_id);
      if (!ids.length) return [];
      const { data: ms } = await supabase.from("members").select("id, username").in("id", ids);
      const names = new Map((ms ?? []).map((m) => [m.id, m.username]));
      return ids.map((id) => ({ id, username: names.get(id) ?? "Member" }));
    },
  });

  async function unblock(id: string, username: string) {
    if (!window.confirm(`Unblock ${username}? They'll be able to find and message you again.`)) return;
    const { error } = await supabase.from("blocks").delete().eq("blocker_id", userId).eq("blocked_id", id);
    if (error) { toast.error("Couldn't unblock. Try again."); return; }
    toast.success(`${username} is unblocked.`);
    qc.invalidateQueries({ queryKey: ["my-blocks", userId] });
    qc.invalidateQueries({ queryKey: ["members-directory"] });
  }

  const list = q.data ?? [];
  return (
    <div className="mt-8">
      <h2 className="text-xl font-semibold">Blocked members</h2>
      {q.isLoading ? <p className="mt-3 text-secondary-foreground">Loading...</p>
        : list.length === 0 ? <p className="mt-3 text-secondary-foreground">You haven't blocked anyone.</p>
        : (
          <ul className="mt-3 space-y-2">
            {list.map((b) => (
              <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card px-5 py-3">
                <span className="min-w-0 truncate font-semibold">{b.username}</span>
                <button onClick={() => void unblock(b.id, b.username)} className="min-h-11 shrink-0 rounded-xl border border-border px-4 text-sm">Unblock</button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
