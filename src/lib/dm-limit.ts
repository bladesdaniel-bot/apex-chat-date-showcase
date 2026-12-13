/** Before the other person's first reply, a member may send this many messages. */
export const MAX_UNANSWERED = 2;

/** True when the other person has never replied and `userId` already sent MAX_UNANSWERED messages. Once they reply once, no limit. */
export function mustWaitForReply(messages: { sender_id: string }[], userId: string): boolean {
  if (messages.some((m) => m.sender_id !== userId)) return false;
  return messages.filter((m) => m.sender_id === userId).length >= MAX_UNANSWERED;
}
