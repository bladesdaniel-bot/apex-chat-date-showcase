export function showMaintenance(enabled: boolean, isStaff: boolean, pathname: string): boolean {
  return enabled && !isStaff && pathname.replace(/\/$/, "") !== "/admin/login";
}