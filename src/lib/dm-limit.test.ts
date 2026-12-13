import { describe, it, expect } from "vitest";
import { mustWaitForReply } from "./dm-limit";
const me = "a", them = "b";
describe("two messages until first reply", () => {
  it("allows a second message", () => expect(mustWaitForReply([{ sender_id: me }], me)).toBe(false));
  it("blocks a third message before any reply", () => expect(mustWaitForReply([{ sender_id: me }, { sender_id: me }], me)).toBe(true));
  it("no limit after they have replied once", () => expect(mustWaitForReply([{ sender_id: me }, { sender_id: me }, { sender_id: me }, { sender_id: them }, { sender_id: me }, { sender_id: me }], me)).toBe(false));
});
