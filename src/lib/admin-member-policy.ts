import { z } from "zod";
import { ageOn } from "@/lib/age";

export const memberActionSchema = z.object({
  memberId: z.string().uuid(),
  action: z.enum(["restore", "hold", "suspend", "ban", "approve"]),
  birthDate: z.string().optional(),
  confirmedIdentityAndAge: z.boolean().optional(),
});
export type MemberAction = z.infer<typeof memberActionSchema>["action"];

export function checkMemberAction(isOwner: boolean, targetIsStaff: boolean, action: MemberAction) {
  if (!isOwner) throw new Error("Only the owner can change accounts from a profile.");
  if (targetIsStaff && action !== "restore") throw new Error("Team accounts can only be restored here.");
}

export function validatePersonalApproval(birthDate: string | undefined, confirmed: boolean | undefined, now = new Date()) {
  if (!confirmed) throw new Error("Confirm that you personally know their identity and age.");
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) throw new Error("Enter their birth date.");
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthDate) throw new Error("Enter a real birth date.");
  const age = ageOn(birthDate, now);
  if (age < 18 || age > 120) throw new Error("Members must be adults aged 18 or older.");
  return birthDate;
}

export function memberActionPatch(action: MemberAction) {
  switch (action) {
    case "approve": return { status: "active" as const, verified: true };
    case "restore": return { status: "active" as const };
    case "hold": return { status: "on_hold" as const };
    case "suspend": return { status: "locked" as const };
    case "ban": return { status: "banned" as const, hidden_from_browse: true };
  }
}