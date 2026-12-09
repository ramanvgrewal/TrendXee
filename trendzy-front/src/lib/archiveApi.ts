import { apiFetch, normalizeProduct, normalizeTrend } from "@/lib/api";
import { productKeyOf } from "@/lib/edit";
import type { Trend } from "@/lib/mock-data";
import type { Piece } from "@/lib/product-view";

export type ArchiveTarget = { trendId: string; archiveId?: string } | { brand: string; productKey: string };
export type ArchivedPiece = Piece & { id: string; productKey: string; archivedAt: string };
export type ArchivedTrend = { id: string; trendSnapshot: Trend; archivedAt: string };

export const archivedPiecesKey = ["archivedPieces"] as const;
export const archivedTrendsKey = ["archivedTrends"] as const;

export function pieceArchiveTarget(piece: Piece): ArchiveTarget {
  return { brand: piece.brand, productKey: productKeyOf(piece.product.shopUrl) };
}

export async function getArchivedPieces(): Promise<ArchivedPiece[]> {
  const res = await apiFetch("/api/v2/archive/pieces");
  if (!res.ok) throw new Error("Failed to load saved catalogue pieces");
  const rows: ArchivedPiece[] = await res.json();
  return rows.flatMap(row => {
    const product = normalizeProduct(row.product);
    return product ? [{ ...row, product }] : [];
  });
}

export async function archivePiece(target: Extract<ArchiveTarget, { productKey: string }>): Promise<ArchivedPiece> {
  const res = await apiFetch("/api/v2/archive/pieces", { method: "POST", body: JSON.stringify(target) });
  if (!res.ok) throw new Error("Failed to save catalogue piece");
  return res.json();
}

export async function unarchivePiece(key: string) {
  const res = await apiFetch(`/api/v2/archive/pieces?${new URLSearchParams({ key })}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to remove catalogue piece");
}

export const archiveTrend = async (trendId: string) => {
  const res = await apiFetch(`/api/v2/archive/trends/${trendId}`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Failed to archive trend');
  }
  return res.json();
};

export const unarchiveTrend = async (trendId: string, archiveId?: string) => {
  const path = archiveId ? `saved/${encodeURIComponent(archiveId)}` : encodeURIComponent(trendId);
  const res = await apiFetch(`/api/v2/archive/trends/${path}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Failed to unarchive trend');
  }
};

export const getArchivedTrends = async (): Promise<ArchivedTrend[]> => {
  const res = await apiFetch(`/api/v2/archive/trends`, {
    method: 'GET',
  });
  if (!res.ok) {
    throw new Error('Failed to fetch archived trends');
  }
  const archivedTrends: ArchivedTrend[] = await res.json();
  return archivedTrends.map(item => ({
    ...item,
    trendSnapshot: normalizeTrend(item.trendSnapshot),
  }));
};

export const getArchiveStatus = async (trendId: string): Promise<boolean> => {
  try {
    const res = await apiFetch(`/api/v2/archive/trends/${trendId}/status`, {
      method: 'GET',
    });
    if (!res.ok) {
      return false;
    }
    return await res.json();
  } catch {
    return false;
  }
};

export const deleteTrendPermanently = async (trendId: string) => {
  const res = await apiFetch(`/api/v2/trends/${trendId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Failed to delete trend permanently');
  }
  return res.json();
};

export const updateTrendPrice = async (trendId: string, price: number) => {
  const res = await apiFetch(`/api/v2/trends/${trendId}/price`, {
    method: 'PATCH',
    body: JSON.stringify({ price }),
  });
  if (!res.ok) {
    throw new Error('Failed to update trend price');
  }
  return normalizeTrend(await res.json());
};

export const updateTrendScore = async (trendId: string, score: number) => {
  const res = await apiFetch('/api/v2/trends/' + trendId + '/score', {
    method: 'PATCH',
    body: JSON.stringify({ score }),
  });
  if (!res.ok) throw new Error('Failed');
  return normalizeTrend(await res.json());
};


