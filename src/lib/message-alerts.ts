export type MessageAlertRow = {
  sender_id?: string;
  status?: string;
};

export type ChatRequestAlertRow = {
  from_id?: string;
  to_id?: string;
  status?: string;
};

/** Only a newly posted private message from the other member makes a sound. */
export function shouldSoundForPrivateMessage(row: MessageAlertRow, memberId: string) {
  return row.status === "posted" && !!row.sender_id && row.sender_id !== memberId;
}

/** Only a new request addressed to this member makes a sound. */
export function shouldSoundForChatRequest(row: ChatRequestAlertRow, memberId: string) {
  return row.status === "pending" && row.to_id === memberId && !!row.from_id && row.from_id !== memberId;
}

/** A short, soft two-note chime; the context must already be unlocked by a user gesture. */
export function scheduleMessageChime(context: AudioContext) {
  const start = context.currentTime;
  [659.25, 987.77].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = start + index * 0.12;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    oscillator.start(at);
    oscillator.stop(at + 0.24);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  });
}
