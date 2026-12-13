import { z } from "zod";
import { ageOn } from "@/lib/age";

export const signupSchema = z.object({
  username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,20}$/, "Username: 3-20 letters, numbers or _"),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Password needs at least 8 characters").max(72),
  firstName: z.string().trim().min(1, "Enter your first name").max(40),
  lastName: z.string().trim().min(1, "Enter your last name").max(60),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your birth date"),
});

export const signupRequestSchema = signupSchema.extend({
  gender: z.enum(["", "man", "woman", "nonbinary"]),
  lookingToMeet: z.enum(["", "women", "men", "everyone"]),
  hereFor: z.enum(["", "dating", "friends", "just_chatting"]),
});

export function requireAdultSignup(birthDate: string) {
  const years = ageOn(birthDate);
  if (!Number.isFinite(years) || years > 120) throw new Error("Please enter a real birth date.");
  if (years < 18) throw new Error("You must be 18 or older to join.");
}

// Duplicate-email signups may return an obfuscated user. Never record those as new accounts.
export function isNewSignup(user: { identities?: unknown[] } | null) {
  return !!user?.identities?.length;
}