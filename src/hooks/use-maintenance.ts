import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const maintenanceKey = ["maintenance-status"] as const;

export function useMaintenance() {
  return useQuery({
    queryKey: maintenanceKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("maintenance_settings").select("enabled").eq("id", true).single();
      if (error) throw new Error("Couldn't check site availability.");
      return data.enabled;
    },
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
    retry: 1,
  });
}