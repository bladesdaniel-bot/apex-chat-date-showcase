import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FormError, PrimaryButton, TextInput } from "@/components/lobby/ui";
import { setStaffBirthDate, staffNeedsBirthDate, type StaffMissing } from "@/lib/admin.functions";
import { GENDERS, LOOKING_TO_MEET } from "@/lib/body-type";

const selectCls = "mt-1 min-h-12 w-full rounded-xl border border-border bg-surface-2 px-4 text-foreground";

/** Asks staff for any sign-up details they are still missing. */
export function StaffBirthForm({ onDone }: { onDone: () => void }) {
  const save = useServerFn(setStaffBirthDate);
  const check = useServerFn(staffNeedsBirthDate);
  const [missing, setMissing] = useState<StaffMissing | null>(null);
  const [birth, setBirth] = useState("");
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [gender, setGender] = useState("");
  const [meet, setMeet] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    check().then((r) => (r.needs ? setMissing(r.missing) : onDone())).catch(() => setError("Couldn't load. Refresh and try again."));
  }, [check, onDone]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!missing) return;
    setError(null);
    if (missing.first_name && !first.trim()) return setError("Enter your first name.");
    if (missing.last_name && !last.trim()) return setError("Enter your last name.");
    if (missing.birth_date && !birth) return setError("Enter your birth date.");
    setBusy(true);
    try {
      const r = await save({ data: { birthDate: birth || undefined, firstName: first || undefined, lastName: last || undefined, gender: gender || undefined, lookingToMeet: meet || undefined } });
      if (!r.ok) return setError(r.message);
      onDone();
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!missing) return <FormError>{error}</FormError>;
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">Please finish your sign-up details to continue. Only your first name shows on your profile.</p>
      {missing.first_name && <TextInput id="s-first" label="First name" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} />}
      {missing.last_name && <TextInput id="s-last" label="Last name" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} />}
      {missing.birth_date && (
        <label className="block">
          <span className="text-sm text-secondary-foreground">Your birth date</span>
          <input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} className={selectCls} />
        </label>
      )}
      {missing.gender && (
        <label className="block">
          <span className="text-sm text-secondary-foreground">I am a</span>
          <select value={gender} onChange={(e) => setGender(e.target.value)} className={selectCls}>
            <option value="">Prefer not to say</option>
            {GENDERS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
          </select>
        </label>
      )}
      {missing.looking_to_meet && (
        <label className="block">
          <span className="text-sm text-secondary-foreground">I am looking for</span>
          <select value={meet} onChange={(e) => setMeet(e.target.value)} className={selectCls}>
            <option value="">Prefer not to say</option>
            {LOOKING_TO_MEET.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
          </select>
        </label>
      )}
      <FormError>{error}</FormError>
      <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save and continue"}</PrimaryButton>
    </form>
  );
}
