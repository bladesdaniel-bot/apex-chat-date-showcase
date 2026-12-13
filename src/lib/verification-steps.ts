export const verificationSteps = [
  { key: "contact", title: "Confirm email and phone", body: "One account per person. Cuts down on spam and fake profiles." },
  { key: "location", title: "Your location", body: "Show your city and roughly how far away you are. Your exact spot stays private." },
  { key: "photo", title: "Take your verified selfie", body: "A live photo of your face. It stays on your profile so members know you're real. You can pick a different main photo later." },
  { key: "id", title: "Scan a government ID", body: "Confirms you are 18 or older." },
  { key: "selfie", title: "Take a selfie", body: "We check it matches your ID photo." },
  { key: "rules", title: "Agree to the room rules", body: "No harassment, no selling, no asking for money." },
] as const;
export function activeVerificationSteps(idRequired: boolean) {
  return idRequired ? [...verificationSteps] : verificationSteps.filter((s) => s.key !== "id" && s.key !== "selfie");
}
