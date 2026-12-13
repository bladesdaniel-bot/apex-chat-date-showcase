import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Ban, CheckCircle, PauseCircle, PlayCircle, ShieldCheck } from "lucide-react";
import { actOnMemberProfile } from "@/lib/admin.functions";
import { type MemberAction, validatePersonalApproval } from "@/lib/admin-member-policy";
import { GhostButton, PrimaryButton, FormError, TextInput } from "@/components/lobby/ui";

type Props = {
  member: { id: string; username: string; status: string; verified: boolean; birth_date?: string | null; isStaffAccount: boolean };
  onChanged: () => Promise<void>;
};

export function MemberAccountControls({ member, onChanged }: Props) {
  const act = useServerFn(actOnMemberProfile);
  const [approving, setApproving] = useState(false);
  const [birth, setBirth] = useState(member.birth_date ?? "");
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function run(action: MemberAction) {
    setError(null); setSuccess(null);
    if (action === "approve") {
      try { validatePersonalApproval(birth, attested); }
      catch (e) { setError(e instanceof Error ? e.message : "Check their birth date."); return; }
    }
    const prompts: Record<MemberAction, string> = {
      restore: `Restore ${member.username} to Active? This does not approve an unverified member.`,
      hold: `Put ${member.username} on hold? They lose member access until restored.`,
      suspend: `Suspend ${member.username}? They lose member access until restored.`,
      ban: `Ban ${member.username}? They lose access until you restore them.`,
      approve: `Personally approve ${member.username}'s identity and adult age, without requiring ID uploads?`,
    };
    if (!window.confirm(prompts[action])) return;
    setBusy(true);
    try {
      await act({ data: { memberId: member.id, action, ...(action === "approve" ? { birthDate: birth, confirmedIdentityAndAge: attested } : {}) } });
      await onChanged();
      setApproving(false);
      setSuccess(action === "approve" ? "Personally approved. Verified and active." : action === "restore" ? "Account restored to Active." : action === "hold" ? "Account placed on hold." : action === "suspend" ? "Account suspended." : "Account banned.");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't update this account. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-5 space-y-3 border-t border-border pt-4" aria-label="Account controls">
      <h4 className="font-semibold">Account controls</h4>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {member.status !== "active" && <GhostButton disabled={busy} onClick={() => void run("restore")}><PlayCircle className="mr-2 h-5 w-5 shrink-0" />Restore account</GhostButton>}
        {!member.isStaffAccount && member.status === "active" && <GhostButton disabled={busy} onClick={() => void run("hold")}><PauseCircle className="mr-2 h-5 w-5 shrink-0" />Put on hold</GhostButton>}
        {!member.isStaffAccount && !["locked", "banned"].includes(member.status) && <GhostButton disabled={busy} onClick={() => void run("suspend")}><PauseCircle className="mr-2 h-5 w-5 shrink-0" />Suspend account</GhostButton>}
        {!member.isStaffAccount && member.status !== "banned" && <GhostButton className="border-destructive text-destructive" disabled={busy} onClick={() => void run("ban")}><Ban className="mr-2 h-5 w-5 shrink-0" />Ban account</GhostButton>}
      </div>
      {!member.verified && !member.isStaffAccount && member.status !== "banned" && (
        approving ? <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void run("approve"); }}>
          <TextInput label="Birth date" type="date" required value={birth} disabled={busy} onChange={(event) => setBirth(event.target.value)} />
          <label className="flex min-h-11 items-start gap-3 py-2 text-sm">
            <input className="mt-1 h-5 w-5 shrink-0 accent-primary" type="checkbox" required checked={attested} disabled={busy} onChange={(event) => setAttested(event.target.checked)} />
            <span>I personally know this member and confirm their identity and that they are 18 or older.</span>
          </label>
          <PrimaryButton type="submit" disabled={busy || !attested || !birth}><CheckCircle className="mr-2 h-5 w-5 shrink-0" />Approve without ID</PrimaryButton>
          <GhostButton type="button" disabled={busy} onClick={() => setApproving(false)}>Cancel</GhostButton>
        </form> : <PrimaryButton disabled={busy} onClick={() => setApproving(true)}><ShieldCheck className="mr-2 h-5 w-5 shrink-0" />Personally approve</PrimaryButton>
      )}
      <FormError>{error}</FormError>
      {success && <p role="status" className="text-sm text-success">{success}</p>}
    </section>
  );
}