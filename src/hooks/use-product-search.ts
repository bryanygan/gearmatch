/**
 * Product Search Hooks
 *
 * React hooks for Fuse.js client-side product search.
 */

import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MAX_QUERY_LENGTH,
  searchProducts,
  initSearchIndex,
  isSearchIndexReady,
  type SearchResult,
} from "@/lib/search";
import {
  getMouseProducts,
  getAudioProducts,
  getKeyboardProducts,
  getMonitorProducts,
} from "@/data/products";
import type { Product } from "@/types/products";

/**
 * Initialize the Fuse.js search index by loading all product categories.
 * Should be triggered when the search dialog opens.
 */
export function useInitSearchIndex(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["search-index-init"],
    queryFn: async () => {
      if (isSearchIndexReady()) return true;
      const [mice, audio, keyboards, monitors] = await Promise.all([
        getMouseProducts(),
        getAudioProducts(),
        getKeyboardProducts(),
        getMonitorProducts(),
      ]);
      initSearchIndex([
        ...mice,
        ...audio,
        ...keyboards,
        ...monitors,
      ] as Product[]);
      return true;
    },
    enabled: options?.enabled !== false,
    staleTime: Infinity,
    gcTime: Infinity,
    // Fail visibly when offline instead of pausing, and leave retries to the user
    networkMode: "always",
    retry: 1,
  });
}

export type ProductSearchStatus = "loading" | "error" | "ready";

export interface UseProductSearchResult {
  results: SearchResult[];
  query: string;
  setQuery: (query: string) => void;
  /** Whether the product index can be searched yet */
  status: ProductSearchStatus;
  /** True while the results still belong to an earlier query */
  isDebouncing: boolean;
  /** Loads the product index again after an error */
  retry: () => void;
}

/**
 * Hook for fuzzy product search with 150ms debounce.
 * Loads the index when enabled; a query typed meanwhile runs once it is ready.
 */
export function useProductSearch(options?: {
  category?: Product["category"];
  limit?: number;
  enabled?: boolean;
}): UseProductSearchResult {
  const category = options?.category;
  const limit = options?.limit;
  const index = useInitSearchIndex({ enabled: options?.enabled });
  const isReady = index.isSuccess;

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 150);
    return () => clearTimeout(timer);
  }, [query]);

  const isDebouncing = query !== debouncedQuery;
  const results = useMemo(() => {
    if (!isReady || isDebouncing || debouncedQuery.length < 2) return [];
    return searchProducts(debouncedQuery, { category, limit });
  }, [isReady, isDebouncing, debouncedQuery, category, limit]);

  return {
    results,
    query,
    setQuery: (value) => setQuery(value.slice(0, MAX_QUERY_LENGTH)),
    status: isReady ? "ready" : index.isError && !index.isFetching ? "error" : "loading",
    isDebouncing,
    retry: () => void index.refetch(),
  };
}
