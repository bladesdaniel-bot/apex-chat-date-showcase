export const BODY_TYPES = [
  { v: "slim", label: "Slim" },
  { v: "athletic", label: "Athletic" },
  { v: "average", label: "Average" },
  { v: "curvy", label: "Curvy" },
  { v: "a_few_extra", label: "A few extra pounds" },
  { v: "large", label: "Large" },
] as const;
export const GENDERS = [
  { v: "man", label: "Man" },
  { v: "woman", label: "Woman" },
  { v: "nonbinary", label: "Non-binary" },
] as const;
export function genderLabel(v: string | null | undefined) {
  return GENDERS.find((g) => g.v === v)?.label ?? null;
}
export const BIO_MAX = 800;
export const LOOKING_FOR_MAX = 300;
export function bodyTypeLabel(v: string | null | undefined) {
  return BODY_TYPES.find((b) => b.v === v)?.label ?? null;
}
export const LOOKING_TO_MEET = [
  { v: "women", label: "Women" },
  { v: "men", label: "Men" },
  { v: "everyone", label: "Everyone" },
] as const;
export const HERE_FOR_CHOICES = [
  { v: "dating", label: "Dating" },
  { v: "friends", label: "Friends" },
  { v: "just_chatting", label: "Just chatting" },
] as const;
export function lookingToMeetLabel(v: string | null | undefined) {
  return LOOKING_TO_MEET.find((o) => o.v === v)?.label ?? null;
}
