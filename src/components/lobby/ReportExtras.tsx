export const REPORT_OUTCOMES = ["Warn them", "Remove them from the room", "Suspend their account", "Ban them", "Just let staff know"];

export function ReportExtras({ notes, setNotes, outcome, setOutcome }: { notes: string; setNotes: (v: string) => void; outcome: string; setOutcome: (v: string) => void }) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1 flex justify-between"><span className="font-semibold">Tell us what happened</span><span className="text-sm text-muted-foreground">{notes.length}/1000</span></span>
        <textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Anything our team should know..."
          className="w-full rounded-2xl border border-border-strong bg-surface-2 p-3 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
      </label>
      <label className="block">
        <span className="mb-1 block font-semibold">What would you like us to do?</span>
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="min-h-12 w-full rounded-xl border border-border-strong bg-surface-2 px-3 text-base">
          <option value="">Let staff decide</option>
          {REPORT_OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </label>
    </div>
  );
}
