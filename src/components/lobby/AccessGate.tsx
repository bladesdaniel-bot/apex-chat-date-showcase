import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";

// Public pages anyone can see. Everything else needs an active member who is approved or waiting on review.
const OPEN = ["/", "/join", "/verify", "/rules", "/privacy", "/safety", "/support", "/pricing", "/admin/login", "/location", "/account-hold", "/account-locked"];

export function AccessGate() {
  const { ready, session, member, isStaff, pendingReview, idRequired } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready || !session || isStaff) return;
    if (OPEN.includes(pathname)) return;
    if (member?.status === "on_hold") return void navigate({ to: "/account-hold", replace: true });
    if (member && ["locked", "banned"].includes(member.status)) return void navigate({ to: "/account-locked", replace: true });
    if (!member?.verified && !pendingReview && !(!idRequired && member?.photo_path)) navigate({ to: "/verify", replace: true });
  }, [ready, session, member, isStaff, pendingReview, idRequired, pathname, navigate]);

  return null;
}
