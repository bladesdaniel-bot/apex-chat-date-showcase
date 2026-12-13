-- Verified selfie: a live camera photo that stays on the member's profile.
-- Stored in member-photos under verified/<member id>/ so members can view it but never upload or delete there.
-- Only the server (service role) sets selfie_path. It can be replaced by a new selfie, never removed,
-- and selfie_taken_at is always stamped by the database.
alter table public.members
  add column if not exists selfie_path text,
  add column if not exists selfie_taken_at timestamptz;

create or replace function public.protect_verified_selfie() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.selfie_path is distinct from old.selfie_path then
    if new.selfie_path is null then
      raise exception 'A verified selfie can be replaced but not removed.';
    end if;
    if new.selfie_path not like ('verified/' || new.id::text || '/selfie-%') then
      raise exception 'Invalid verified selfie path.';
    end if;
    new.selfie_taken_at := now();
  elsif new.selfie_taken_at is distinct from old.selfie_taken_at then
    new.selfie_taken_at := old.selfie_taken_at;
  end if;
  return new;
end $$;

drop trigger if exists protect_verified_selfie on public.members;
create trigger protect_verified_selfie before update on public.members
  for each row execute function public.protect_verified_selfie();
