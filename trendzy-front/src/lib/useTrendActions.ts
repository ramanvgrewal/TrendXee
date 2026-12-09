import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  archiveTrend,
  archivePiece,
  archivedPiecesKey,
  archivedTrendsKey,
  deleteTrendPermanently,
  getArchivedPieces,
  getArchivedTrends,
  getArchiveStatus,
  unarchiveTrend,
  unarchivePiece,
  updateTrendPrice,
  updateTrendScore,
  type ArchiveTarget,
  type ArchivedPiece,
} from "@/lib/archiveApi";
import { businessApiFetch } from "@/lib/api";
import { productKeyOf } from "@/lib/edit";
import { currentUserQuery } from "@/lib/user";
import type { Trend } from "@/lib/mock-data";

export function useSession() {
  const { data: user } = useQuery(currentUserQuery);
  return {
    user,
    isSignedIn: !!user,
    isAdmin: user?.role === "ADMIN" || user?.email === "ramanvgrewal@gmail.com",
  };
}

/** Catalogue cards share the archive lists, so a shelf never sends a request per product. */
export function useArchiveStatus(target: ArchiveTarget, knownArchived = false) {
  const { isSignedIn } = useSession();
  const trendId = "trendId" in target ? target.trendId : undefined;
  const pieces = useQuery({
    queryKey: archivedPiecesKey,
    queryFn: getArchivedPieces,
    enabled: isSignedIn && "productKey" in target && !knownArchived,
    staleTime: 60_000,
  });
  // A ranked pick may already be saved in the older archive under a trend ID.
  const legacy = useQuery({
    queryKey: archivedTrendsKey,
    queryFn: getArchivedTrends,
    enabled: isSignedIn && "productKey" in target && !knownArchived,
    staleTime: 60_000,
  });
  const trend = useQuery({
    queryKey: ["archiveStatus", trendId],
    queryFn: () => getArchiveStatus(trendId!),
    enabled: isSignedIn && !!trendId && !knownArchived,
    staleTime: 5 * 60_000,
  });
  if (!("productKey" in target)) return { saved: knownArchived || trend.data === true, loading: trend.isLoading, target };
  const savedPiece = pieces.data?.some(piece => piece.productKey === target.productKey);
  const savedTrend = !savedPiece && !knownArchived && legacy.data?.find(entry =>
    productKeyOf(entry.trendSnapshot.products.underdog?.shopUrl) === target.productKey);
  return {
    saved: knownArchived || !!savedPiece || !!savedTrend,
    loading: pieces.isLoading || legacy.isLoading,
    target: savedTrend ? { trendId: savedTrend.trendSnapshot.id, archiveId: savedTrend.id } : target,
  };
}

export function useToggleArchive(target: ArchiveTarget, onUnarchived?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (archived: boolean) => {
      if ("productKey" in target) {
        if (archived) await unarchivePiece(target.productKey);
        else return { saved: true, piece: await archivePiece(target) };
      } else if (archived) await unarchiveTrend(target.trendId, target.archiveId);
      else await archiveTrend(target.trendId);
      return { saved: !archived };
    },
    onSuccess: ({ saved, piece }) => {
      if ("productKey" in target) {
        queryClient.setQueryData<ArchivedPiece[]>(archivedPiecesKey, current => {
          const rest = (current ?? []).filter(entry => entry.productKey !== target.productKey);
          return piece ? [piece, ...rest] : rest;
        });
        void queryClient.invalidateQueries({ queryKey: archivedPiecesKey });
      } else {
        queryClient.setQueryData(["archiveStatus", target.trendId], saved);
        void queryClient.invalidateQueries({ queryKey: archivedTrendsKey });
        if (saved && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("trendxee:outfit-action", { detail: { trendId: target.trendId, type: "SAVE" } }));
        }
      }
      if (saved) {
        toast.success("Saved to your archive");
      }
      else {
        toast("Removed from your archive");
        onUnarchived?.();
      }
    },
    onError: () => toast.error("That didn't save. Please try again."),
  });
}

/** `source` names where the click happened (max 50 chars), e.g. "hero" or "todays-fit". */
export function trackProductClick(trendId: string, url: string, source = "underdog") {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('trendxee:outfit-action', { detail: { trendId, type: 'SHOP_CLICK' } }));
  businessApiFetch("/api/analytics/click", {
    method: "POST",
    body: JSON.stringify({ trendId, source, url }),
    keepalive: true,
  }).catch(() => {});
}

export const adminActions = {
  score: (id: string, score: number) => updateTrendScore(id, score) as Promise<Trend>,
  price: (id: string, price: number) => updateTrendPrice(id, price) as Promise<Trend>,
  remove: (id: string) => deleteTrendPermanently(id),
};
