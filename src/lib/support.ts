export const SUPPORT_TOPICS = ["Billing", "Verification", "Account locked", "Safety", "Something's broken"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

/** Expected first-reply time shown after sending. */
export function replyTime(topic: SupportTopic): string {
  if (topic === "Safety") return "a few hours";
  if (topic === "Something's broken") return "48 hours";
  return "24 hours";
}
