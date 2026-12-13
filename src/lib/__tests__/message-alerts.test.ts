import { describe, expect, it } from "vitest";
import { scheduleMessageChime, shouldSoundForChatRequest, shouldSoundForPrivateMessage } from "../message-alerts";

const memberId = "11111111-1111-1111-1111-111111111111";
const otherId = "22222222-2222-2222-2222-222222222222";

describe("private message sounds", () => {
  it("sounds for a newly posted message from the other member", () => {
    expect(shouldSoundForPrivateMessage({ sender_id: otherId, status: "posted" }, memberId)).toBe(true);
  });

  it("does not sound for the member's own message", () => {
    expect(shouldSoundForPrivateMessage({ sender_id: memberId, status: "posted" }, memberId)).toBe(false);
  });

  it("does not sound for a held message", () => {
    expect(shouldSoundForPrivateMessage({ sender_id: otherId, status: "held" }, memberId)).toBe(false);
  });

  it("sounds only for a pending request addressed to this member", () => {
    expect(shouldSoundForChatRequest({ from_id: otherId, to_id: memberId, status: "pending" }, memberId)).toBe(true);
    expect(shouldSoundForChatRequest({ from_id: memberId, to_id: otherId, status: "pending" }, memberId)).toBe(false);
    expect(shouldSoundForChatRequest({ from_id: otherId, to_id: memberId, status: "accepted" }, memberId)).toBe(false);
  });

  it("plays two gentle tones when a sound is allowed", () => {
    const started: number[] = [];
    const context = {
      currentTime: 0,
      destination: {},
      createOscillator: () => ({
        type: "",
        frequency: { value: 0, setValueAtTime(value: number) { this.value = value; } },
        connect: () => {},
        disconnect: () => {},
        start() { started.push(this.frequency.value); },
        stop: () => {},
        onended: null,
      }),
      createGain: () => ({
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => {},
        disconnect: () => {},
      }),
    } as unknown as AudioContext;
    scheduleMessageChime(context);
    expect(started).toEqual([659.25, 987.77]);
  });
});
