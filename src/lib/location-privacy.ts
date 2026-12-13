export function memberLocation(location: {
  city: string | null; state: string | null; show_city_or_state: string; location_hidden: boolean;
}, miles: number | null = null) {
  if (location.location_hidden) return { city: null, state: null, miles: null };
  return { city: location.show_city_or_state === "city" ? location.city : null, state: location.state, miles };
}

export function requireLocationPrivacyEnabled(enabled: boolean) {
  if (!enabled) throw new Error("Location privacy changes are currently unavailable. Your existing choice is unchanged.");
}

export function requireLocationPrivacyOwner(owner: boolean) {
  if (!owner) throw new Error("Only the owner can change location privacy availability.");
}