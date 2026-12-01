import { useSearch } from "@tanstack/react-router";
import { normalizeAudienceFilter } from "@/lib/audience";

export function useAudience() {
  const search = useSearch({ strict: false });
  return normalizeAudienceFilter(search.audience);
}

