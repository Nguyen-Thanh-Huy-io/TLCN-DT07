'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { extractErrorMessage } from '@/services/api';
import {
  AI_SOURCE_KIND_META,
  AI_SOURCE_LIMITS,
  AiSourceKind,
} from '../constants/ai-source.constants';
import {
  AiSourceApiService,
  extractAiSourceIds,
  type AiSourceCatalogItem,
} from '../services/ai-source.service';

export interface UseAiSourcePickerOptions {
  allowedKinds: ReadonlyArray<AiSourceKind>;
  initialKind?: AiSourceKind;
  hasTextInput: boolean;
  enabled?: boolean;
  preselectFirstKind?: AiSourceKind | null;
}

export function useAiSourcePicker({
  allowedKinds,
  initialKind,
  hasTextInput,
  enabled = true,
  preselectFirstKind = null,
}: UseAiSourcePickerOptions) {
  const defaultKind =
    initialKind && allowedKinds.includes(initialKind)
      ? initialKind
      : allowedKinds[0] ?? AiSourceKind.ARTICLE;

  const [activeKind, setActiveKind] = useState<AiSourceKind>(defaultKind);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);

  const [items, setItems] = useState<AiSourceCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedItems, setSelectedItems] = useState<AiSourceCatalogItem[]>([]);
  const [ragOverride, setRagOverride] = useState<boolean | null>(null);
  const [preselectedDone, setPreselectedDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, AI_SOURCE_LIMITS.SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const supportsSaved = AI_SOURCE_KIND_META[activeKind].supportsSavedFilter;
    Promise.resolve()
      .then(() => {
        if (!alive) return;
        setLoading(true);
        setLoadError(null);
        return AiSourceApiService.fetchCatalog({
          kind: activeKind,
          q: debouncedQuery,
          onlySaved: supportsSaved ? onlySaved : false,
        });
      })
      .then((list) => {
        if (!alive || !list) return;
        setItems(list);
        if (
          preselectFirstKind &&
          !preselectedDone &&
          activeKind === preselectFirstKind &&
          list.length > 0
        ) {
          setPreselectedDone(true);
          setSelectedItems((prev) => {
            const existing = new Set(prev.map((p) => `${p.kind}:${p.id}`));
            const limit = AI_SOURCE_KIND_META[preselectFirstKind].maxCount;
            const next = [...prev];
            for (const item of list.slice(0, limit)) {
              if (!existing.has(`${item.kind}:${item.id}`)) {
                next.push(item);
              }
            }
            return next;
          });
        }
      })
      .catch((err) => {
        if (!alive) return;
        setLoadError(extractErrorMessage(err, 'Không tải được danh sách tài liệu.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [
    activeKind,
    debouncedQuery,
    enabled,
    onlySaved,
    preselectFirstKind,
    preselectedDone,
  ]);

  const toggleItem = useCallback((item: AiSourceCatalogItem) => {
    setSelectedItems((prev) => {
      const key = `${item.kind}:${item.id}`;
      const exists = prev.some((p) => `${p.kind}:${p.id}` === key);
      if (exists) {
        return prev.filter((p) => `${p.kind}:${p.id}` !== key);
      }
      const maxForKind = AI_SOURCE_KIND_META[item.kind].maxCount;
      const currentKindCount = prev.filter((p) => p.kind === item.kind).length;
      if (currentKindCount >= maxForKind) {
        return prev;
      }
      return [...prev, item];
    });
  }, []);

  const removeItem = useCallback((kind: AiSourceKind, id: string) => {
    setSelectedItems((prev) =>
      prev.filter((item) => !(item.kind === kind && item.id === id)),
    );
  }, []);

  const clearAll = useCallback(() => {
    setSelectedItems([]);
  }, []);

  const selectedIds = useMemo(
    () => extractAiSourceIds(selectedItems),
    [selectedItems],
  );

  // Tự động bật RAG khi có nhập chủ đề hoặc chưa chọn tài liệu nào;
  // tự động tắt khi user chỉ chọn tài liệu đích danh (trừ khi user tự gạt tay).
  const defaultUseRag = hasTextInput || selectedItems.length === 0;
  const useRagExpansion = ragOverride ?? defaultUseRag;

  return {
    activeKind,
    setActiveKind,
    searchQuery,
    setSearchQuery,
    onlySaved,
    setOnlySaved,
    items,
    loading,
    loadError,
    selectedItems,
    selectedIds,
    toggleItem,
    removeItem,
    clearAll,
    useRagExpansion,
    setUseRagExpansion: (next: boolean) => setRagOverride(next),
  };
}
