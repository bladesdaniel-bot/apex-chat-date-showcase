import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export function useMemberPhoto(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return setUrl(null);
    supabase.storage.from("member-photos").createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [path]);
  return url;
}

const tints = ["text-romance", "text-primary", "text-verified", "text-friends", "text-success"];
export function initialTint(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return tints[h % tints.length]!;
}

export function MemberAvatar({ name, path, className }: { name: string; path: string | null; className?: string }) {
  const url = useMemberPhoto(path);
  return (
    <div className={cn("flex items-center justify-center overflow-hidden bg-card font-display font-bold", initialTint(name), className)}>
      {url ? <img src={url} alt="" className="h-full w-full object-cover object-top" /> : name.charAt(0).toUpperCase()}
    </div>
  );
}

export function isOnline(lastActive: string) {
  return Date.now() - new Date(lastActive).getTime() < 45 * 1000;
}
export function activeLabel(lastActive: string) {
  if (isOnline(lastActive)) return "Online";
  const mins = Math.max(1, Math.floor((Date.now() - new Date(lastActive).getTime()) / 60000));
  if (mins < 60) return `Active ${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `Active ${h}h ago`;
  return `Active ${Math.floor(h / 24)}d ago`;
}
