import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { buildCsvDocument, triggerCsvDownload } from '../csvUtils';

export interface DataTableColumn<T> {
  id: string;
  label: string;
  widthPx: number;
  align?: 'left' | 'right' | 'center';
  defaultVisible?: boolean;
  sortAccessor?: (row: T) => string | number;
  csvAccessor?: (row: T) => string | number;
  render: (row: T, density: TableDensity) => React.ReactNode;
}

export interface SavedViewTab<T> {
  id: string;
  label: string;
  predicate: (row: T) => boolean;
}

export interface ComposableFilterChip<T> {
  id: string;
  label: string;
  group: string;
  predicate: (row: T) => boolean;
}

export interface BulkActionItem<T> {
  id: string;
  label: string;
  tone?: 'default' | 'primary' | 'danger';
  onExecute: (selectedRows: T[], clearSelection: () => void) => void;
}

export type TableDensity = 'compact' | 'comfortable';
export type PageSizeOption = 25 | 50 | 100 | 250 | 'ALL';

export interface VirtualizedDataTableProps<T> {
  tableId: string;
  rows: T[];
  getRowId: (row: T) => string;
  columns: DataTableColumn<T>[];
  searchPlaceholder?: string;
  searchTextAccessor: (row: T) => string;
  savedViews?: SavedViewTab<T>[];
  filterChips?: ComposableFilterChip<T>[];
  bulkActions?: BulkActionItem<T>[];
  exportFilename?: string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  viewportHeightPx?: number;
  onRowActivate?: (row: T) => void;
  defaultPageSize?: PageSizeOption;
}

interface CursorPageState {
  mode: 'start' | 'after' | 'before';
  cursor: string | null;
}

function encodeCursor(rowId: string): string {
  try {
    return btoa(`cur:${rowId}`);
  } catch {
    return `cur:${rowId}`;
  }
}

function decodeCursor(cursor: string | null): string | null {
  if (!cursor) return null;
  try {
    const decoded = atob(cursor);
    return decoded.startsWith('cur:') ? decoded.slice(4) : decoded;
  } catch {
    return cursor.startsWith('cur:') ? cursor.slice(4) : cursor;
  }
}

export function VirtualizedDataTable<T>({
  tableId,
  rows,
  getRowId,
  columns,
  searchPlaceholder = 'Search records...',
  searchTextAccessor,
  savedViews = [],
  filterChips = [],
  bulkActions = [],
  exportFilename,
  loading = false,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust your search query, saved view tab, or active filter chips.',
  viewportHeightPx = 460,
  onRowActivate,
  defaultPageSize = 100,
}: VirtualizedDataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeViewId, setActiveViewId] = useState<string>(savedViews[0]?.id ?? 'all');
  const [activeChipIds, setActiveChipIds] = useState<string[]>([]);
  const [sortColId, setSortColId] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [density, setDensity] = useState<TableDensity>('compact');
  const [pageSize, setPageSize] = useState<PageSizeOption>(defaultPageSize);
  const [cursorState, setCursorState] = useState<CursorPageState>({ mode: 'start', cursor: null });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [columnOrder, setColumnOrder] = useState<string[]>(() => columns.map((c) => c.id));
  const [visibleColIds, setVisibleColIds] = useState<Set<string>>(
    () => new Set(columns.filter((c) => c.defaultVisible !== false).map((c) => c.id))
  );

  // Sync if column definitions change across entity tabs
  useEffect(() => {
    setColumnOrder(columns.map((c) => c.id));
    setVisibleColIds(new Set(columns.filter((c) => c.defaultVisible !== false).map((c) => c.id)));
    setSelectedIds(new Set());
    setActiveViewId(savedViews[0]?.id ?? 'all');
    setActiveChipIds([]);
    setSearchQuery('');
    setCursorState({ mode: 'start', cursor: null });
    setFocusedIndex(-1);
  }, [tableId]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const rowHeight = density === 'compact' ? 38 : 52;
  const overscan = 6;

  const orderedVisibleColumns = useMemo(() => {
    const colMap = new Map<string, DataTableColumn<T>>(columns.map((c) => [c.id, c]));
    return columnOrder
      .map((id) => colMap.get(id))
      .filter((c): c is DataTableColumn<T> => Boolean(c && visibleColIds.has(c.id)));
  }, [columns, columnOrder, visibleColIds]);

  const totalTableWidth = useMemo(
    () => 44 + orderedVisibleColumns.reduce((sum, c) => sum + c.widthPx, 0),
    [orderedVisibleColumns]
  );

  const viewCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of savedViews) {
      let c = 0;
      for (const r of rows) {
        if (v.predicate(r)) c += 1;
      }
      map[v.id] = c;
    }
    return map;
  }, [rows, savedViews]);

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeView = savedViews.find((v) => v.id === activeViewId);
    const activeChips = filterChips.filter((c) => activeChipIds.includes(c.id));

    let list = rows.filter((row) => {
      if (activeView && !activeView.predicate(row)) return false;
      for (const chip of activeChips) {
        if (!chip.predicate(row)) return false;
      }
      if (q && !searchTextAccessor(row).toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortColId) {
      const col = columns.find((c) => c.id === sortColId);
      if (col?.sortAccessor) {
        const accessor = col.sortAccessor;
        list = [...list].sort((a, b) => {
          const av = accessor(a);
          const bv = accessor(b);
          if (typeof av === 'number' && typeof bv === 'number') {
            return sortDir === 'asc' ? av - bv : bv - av;
          }
          const cmp = String(av).localeCompare(String(bv));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }

    return list;
  }, [rows, searchQuery, activeViewId, activeChipIds, savedViews, filterChips, searchTextAccessor, sortColId, sortDir, columns]);

  // Reset cursor when filter/search/sort changes
  useEffect(() => {
    setCursorState({ mode: 'start', cursor: null });
    setScrollTop(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [searchQuery, activeViewId, activeChipIds, sortColId, sortDir, pageSize]);

  // Keyset / Cursor pagination slice
  const pageSlice = useMemo(() => {
    const total = filteredAndSortedRows.length;
    if (total === 0) {
      return {
        items: [] as T[],
        startIndex: 0,
        endIndex: 0,
        hasPrev: false,
        hasNext: false,
        startCursor: null as string | null,
        endCursor: null as string | null,
      };
    }

    if (pageSize === 'ALL') {
      return {
        items: filteredAndSortedRows,
        startIndex: 0,
        endIndex: total,
        hasPrev: false,
        hasNext: false,
        startCursor: encodeCursor(getRowId(filteredAndSortedRows[0])),
        endCursor: encodeCursor(getRowId(filteredAndSortedRows[total - 1])),
      };
    }

    const decodedId = decodeCursor(cursorState.cursor);
    let startIdx = 0;

    if (cursorState.mode === 'after' && decodedId) {
      const found = filteredAndSortedRows.findIndex((r) => getRowId(r) === decodedId);
      startIdx = found >= 0 ? Math.min(found + 1, Math.max(0, total - 1)) : 0;
    } else if (cursorState.mode === 'before' && decodedId) {
      const found = filteredAndSortedRows.findIndex((r) => getRowId(r) === decodedId);
      startIdx = found >= 0 ? Math.max(0, found - pageSize) : 0;
    }

    const endIdx = Math.min(total, startIdx + pageSize);
    const items = filteredAndSortedRows.slice(startIdx, endIdx);

    return {
      items,
      startIndex: startIdx,
      endIndex: endIdx,
      hasPrev: startIdx > 0,
      hasNext: endIdx < total,
      startCursor: items.length > 0 ? encodeCursor(getRowId(items[0])) : null,
      endCursor: items.length > 0 ? encodeCursor(getRowId(items[items.length - 1])) : null,
    };
  }, [filteredAndSortedRows, pageSize, cursorState, getRowId]);

  // Windowed Row Virtualization Math
  const totalHeight = pageSlice.items.length * rowHeight;
  const visibleRowCount = Math.ceil(viewportHeightPx / rowHeight);
  const vStart = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const vEnd = Math.min(pageSlice.items.length, vStart + visibleRowCount + overscan * 2);
  const virtualItems = pageSlice.items.slice(vStart, vEnd);
  const topSpacerHeight = vStart * rowHeight;
  const bottomSpacerHeight = Math.max(0, (pageSlice.items.length - vEnd) * rowHeight);

  const selectedRows = useMemo(
    () => filteredAndSortedRows.filter((r) => selectedIds.has(getRowId(r))),
    [filteredAndSortedRows, selectedIds, getRowId]
  );

  const allPageSelected =
    pageSlice.items.length > 0 && pageSlice.items.every((r) => selectedIds.has(getRowId(r)));

  const toggleSelectRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectPage = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const r of pageSlice.items) next.delete(getRowId(r));
      } else {
        for (const r of pageSlice.items) next.add(getRowId(r));
      }
      return next;
    });
  }, [allPageSelected, pageSlice.items, getRowId]);

  const selectAllMatching = useCallback(() => {
    setSelectedIds(new Set(filteredAndSortedRows.map((r) => getRowId(r))));
  }, [filteredAndSortedRows, getRowId]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const moveColumn = (colId: string, dir: -1 | 1) => {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(colId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const toggleColumnVisibility = (colId: string) => {
    setVisibleColIds((prev) => {
      const next = new Set(prev);
      if (next.has(colId) && next.size > 1) next.delete(colId);
      else next.add(colId);
      return next;
    });
  };

  const handleSortClick = (col: DataTableColumn<T>) => {
    if (!col.sortAccessor) return;
    if (sortColId === col.id) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColId(col.id);
      setSortDir('desc');
    }
  };

  const handleExportCsv = () => {
    const targetRows = selectedRows.length > 0 ? selectedRows : filteredAndSortedRows;
    const headers = orderedVisibleColumns.map((c) => c.label);
    const matrix = targetRows.map((row) =>
      orderedVisibleColumns.map((c) => (c.csvAccessor ? c.csvAccessor(row) : getRowId(row)))
    );
    const csv = buildCsvDocument(headers, matrix);
    triggerCsvDownload(exportFilename || `${tableId}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (pageSlice.items.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = Math.min(pageSlice.items.length - 1, focusedIndex + 1);
      setFocusedIndex(nextIdx);
      if (scrollRef.current) {
        const bottomEdge = (nextIdx + 1) * rowHeight;
        if (bottomEdge > scrollRef.current.scrollTop + viewportHeightPx) {
          scrollRef.current.scrollTop = bottomEdge - viewportHeightPx;
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = Math.max(0, focusedIndex - 1);
      setFocusedIndex(prevIdx);
      if (scrollRef.current) {
        const topEdge = prevIdx * rowHeight;
        if (topEdge < scrollRef.current.scrollTop) {
          scrollRef.current.scrollTop = topEdge;
        }
      }
    } else if (e.key === ' ' && focusedIndex >= 0 && pageSlice.items[focusedIndex]) {
      e.preventDefault();
      toggleSelectRow(getRowId(pageSlice.items[focusedIndex]));
    } else if (e.key === 'Enter' && focusedIndex >= 0 && pageSlice.items[focusedIndex] && onRowActivate) {
      e.preventDefault();
      onRowActivate(pageSlice.items[focusedIndex]);
    }
  };

  const goNextPage = () => {
    if (!pageSlice.hasNext || !pageSlice.endCursor) return;
    setCursorState({ mode: 'after', cursor: pageSlice.endCursor });
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  };

  const goPrevPage = () => {
    if (!pageSlice.hasPrev || !pageSlice.startCursor) return;
    setCursorState({ mode: 'before', cursor: pageSlice.startCursor });
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  };

  return (
    <div className="bg-white border border-[#E3E3E3] rounded-xl overflow-hidden text-xs text-[#303030]">
      {/* Saved View Tabs */}
      {savedViews.length > 0 && (
        <div className="px-3 pt-2.5 pb-2 border-b border-[#EFEFEF] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {savedViews.map((tab) => {
              const active = activeViewId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveViewId(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#1A1A1A] text-white'
                      : 'text-[#616161] hover:bg-[#F4F4F4] hover:text-[#1A1A1A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-zinc-300' : 'text-[#8A8A8A]'
                    }`}
                  >
                    {(viewCounts[tab.id] ?? 0).toLocaleString()}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#616161] tabular-nums shrink-0">
            <span>{filteredAndSortedRows.length.toLocaleString()} matching</span>
            <span aria-hidden="true">·</span>
            <span>Keyboard: ↑/↓ Space Enter</span>
          </div>
        </div>
      )}

      {/* Search, Filter Chips & Column Ergonomics Toolbar */}
      <div className="px-3 py-2.5 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2.5 bg-[#FAFAFA]">
        <div className="flex-1 min-w-[220px] max-w-md relative">
          <Search className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-8 pl-8 pr-7 rounded-lg border border-[#D4D4D4] bg-white text-xs text-[#303030] placeholder-[#8A8A8A] focus:outline-none focus:border-[#1A1A1A]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#1A1A1A] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap relative">
          {filterChips.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilterDrawerOpen((v) => !v);
                setColMenuOpen(false);
              }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeChipIds.length > 0
                  ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                  : 'bg-white text-[#303030] border-[#D4D4D4] hover:bg-[#F4F4F4]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters{activeChipIds.length > 0 ? ` (${activeChipIds.length})` : ''}</span>
            </button>
          )}

          {/* Density Toggle */}
          <div className="inline-flex items-center p-0.5 bg-[#EBEBEB] rounded-lg">
            <button
              type="button"
              onClick={() => setDensity('compact')}
              title="Compact row density"
              className={`px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                density === 'compact' ? 'bg-white text-[#1A1A1A] shadow-2xs' : 'text-[#616161]'
              }`}
            >
              <Rows3 className="w-3 h-3" />
              <span>Compact</span>
            </button>
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              title="Comfortable row density"
              className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                density === 'comfortable' ? 'bg-white text-[#1A1A1A] shadow-2xs' : 'text-[#616161]'
              }`}
            >
              Comfortable
            </button>
          </div>

          {/* Columns Visibility & Reorder */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setColMenuOpen((v) => !v);
                setFilterDrawerOpen(false);
              }}
              className="h-8 px-2.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F4F4F4] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Columns</span>
            </button>

            {colMenuOpen && (
              <div className="absolute right-0 top-9 z-40 w-64 bg-white border border-[#D4D4D4] rounded-xl shadow-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#EFEFEF]">
                  <span className="font-bold text-[#1A1A1A]">Columns &amp; Order</span>
                  <button
                    type="button"
                    onClick={() => setColMenuOpen(false)}
                    className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1">
                  {columnOrder.map((colId, idx) => {
                    const col = columns.find((c) => c.id === colId);
                    if (!col) return null;
                    const visible = visibleColIds.has(col.id);
                    return (
                      <div
                        key={col.id}
                        className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-md hover:bg-[#F7F7F7]"
                      >
                        <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={() => toggleColumnVisibility(col.id)}
                            className="accent-[#008060] cursor-pointer"
                          />
                          <span className="truncate text-xs text-[#303030]">{col.label}</span>
                        </label>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveColumn(col.id, -1)}
                            title="Move left"
                            className="p-1 rounded hover:bg-[#E5E5E5] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === columnOrder.length - 1}
                            onClick={() => moveColumn(col.id, 1)}
                            title="Move right"
                            className="p-1 rounded hover:bg-[#E5E5E5] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-8 px-2.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F4F4F4] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV{selectedRows.length > 0 ? ` (${selectedRows.length})` : ''}</span>
          </button>
        </div>
      </div>

      {/* Composable Filter Chips Drawer */}
      {(filterDrawerOpen || activeChipIds.length > 0) && filterChips.length > 0 && (
        <div className="px-3 py-2 border-b border-[#EFEFEF] bg-white flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => {
            const active = activeChipIds.includes(chip.id);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() =>
                  setActiveChipIds((prev) =>
                    prev.includes(chip.id) ? prev.filter((id) => id !== chip.id) : [...prev, chip.id]
                  )
                }
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#008060] text-white border-[#008060]'
                    : 'bg-[#F7F7F7] text-[#4A4A4A] border-[#E3E3E3] hover:border-[#A3A3A3]'
                }`}
              >
                {chip.group}: {chip.label}
              </button>
            );
          })}
          {activeChipIds.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveChipIds([])}
              className="px-2 py-1 text-[11px] font-semibold text-[#B91C1C] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Contextual Bulk Action Bar */}
      {selectedRows.length > 0 && (
        <div className="px-3 py-2 border-b border-[#1A1A1A] bg-[#1A1A1A] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-semibold tabular-nums">
              {selectedRows.length.toLocaleString()} selected
            </span>
            {selectedRows.length < filteredAndSortedRows.length && (
              <button
                type="button"
                onClick={selectAllMatching}
                className="text-[11px] text-[#95BF47] hover:underline font-semibold cursor-pointer"
              >
                Select all {filteredAndSortedRows.length.toLocaleString()} matching
              </button>
            )}
            <button
              type="button"
              onClick={clearSelection}
              className="text-[11px] text-zinc-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {bulkActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => act.onExecute(selectedRows, clearSelection)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  act.tone === 'primary'
                    ? 'bg-[#95BF47] text-[#1A1A1A] hover:bg-[#A6CE5B]'
                    : act.tone === 'danger'
                      ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                      : 'bg-[#303030] text-white hover:bg-[#404040]'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Virtualized Table Viewport */}
      <div
        ref={scrollRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        style={{ height: viewportHeightPx }}
        className="overflow-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008060]/40 relative"
      >
        <div style={{ minWidth: totalTableWidth }}>
          {/* Sticky Header Row */}
          <div className="sticky top-0 z-10 flex items-center bg-[#F7F7F7] border-b border-[#E3E3E3] text-[11px] font-semibold text-[#525252] h-9">
            <div className="w-11 shrink-0 flex items-center justify-center">
              <input
                type="checkbox"
                checked={allPageSelected}
                onChange={toggleSelectPage}
                aria-label="Select current page"
                className="accent-[#008060] cursor-pointer"
              />
            </div>
            {orderedVisibleColumns.map((col) => {
              const sortable = Boolean(col.sortAccessor);
              const isSorted = sortColId === col.id;
              return (
                <div
                  key={col.id}
                  style={{ width: col.widthPx }}
                  className={`shrink-0 px-2.5 truncate flex items-center gap-1 ${
                    col.align === 'right'
                      ? 'justify-end'
                      : col.align === 'center'
                        ? 'justify-center'
                        : 'justify-start'
                  }`}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSortClick(col)}
                      className="inline-flex items-center gap-1 hover:text-[#1A1A1A] cursor-pointer truncate"
                    >
                      <span className="truncate">{col.label}</span>
                      {isSorted &&
                        (sortDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ) : (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        ))}
                    </button>
                  ) : (
                    <span className="truncate">{col.label}</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Loading Skeleton */}
          {loading ? (
            <div className="divide-y divide-[#F0F0F0]">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} style={{ height: rowHeight }} className="flex items-center px-3 gap-3 animate-pulse">
                  <div className="w-4 h-4 rounded bg-[#E5E5E5]" />
                  <div className="h-3.5 w-32 rounded bg-[#EBEBEB]" />
                  <div className="h-3.5 w-48 rounded bg-[#F1F1F1]" />
                  <div className="h-3.5 w-20 rounded bg-[#EBEBEB] ml-auto" />
                </div>
              ))}
            </div>
          ) : pageSlice.items.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-1.5">
              <div className="text-sm font-bold text-[#303030]">{emptyTitle}</div>
              <p className="text-xs text-[#616161] max-w-md mx-auto">{emptyDescription}</p>
            </div>
          ) : (
            <div style={{ height: totalHeight, position: 'relative' }}>
              {topSpacerHeight > 0 && <div style={{ height: topSpacerHeight }} />}
              {virtualItems.map((row, localIdx) => {
                const absIdx = vStart + localIdx;
                const rowId = getRowId(row);
                const selected = selectedIds.has(rowId);
                const focused = focusedIndex === absIdx;
                return (
                  <div
                    key={rowId}
                    role="row"
                    aria-selected={selected}
                    style={{ height: rowHeight }}
                    onClick={() => {
                      setFocusedIndex(absIdx);
                      if (onRowActivate) onRowActivate(row);
                    }}
                    className={`flex items-center border-b border-[#F0F0F0] transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EEF8F3]'
                        : focused
                          ? 'bg-[#F4F4F5]'
                          : 'bg-white hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <div
                      className="w-11 shrink-0 flex items-center justify-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectRow(rowId);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => {}}
                        aria-label={`Select row ${rowId}`}
                        className="accent-[#008060] cursor-pointer"
                      />
                    </div>
                    {orderedVisibleColumns.map((col) => (
                      <div
                        key={col.id}
                        style={{ width: col.widthPx }}
                        className={`shrink-0 px-2.5 truncate ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        }`}
                      >
                        {col.render(row, density)}
                      </div>
                    ))}
                  </div>
                );
              })}
              {bottomSpacerHeight > 0 && <div style={{ height: bottomSpacerHeight }} />}
            </div>
          )}
        </div>
      </div>

      {/* Keyset / Cursor Pagination Footer */}
      <div className="px-3 py-2 border-t border-[#EFEFEF] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525252]">
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            Showing{' '}
            <strong className="text-[#1A1A1A]">
              {pageSlice.items.length === 0 ? 0 : pageSlice.startIndex + 1}–{pageSlice.endIndex}
            </strong>{' '}
            of <strong className="text-[#1A1A1A]">{filteredAndSortedRows.length.toLocaleString()}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#737373]">
            Virtualized DOM rows: {virtualItems.length}
          </span>
          {pageSlice.endCursor && pageSize !== 'ALL' && (
            <>
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className="hidden md:inline font-mono text-[10px] text-[#737373]">
                cursor:{pageSlice.endCursor.slice(0, 12)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5">
            <span className="text-[#616161]">Page size</span>
            <select
              value={String(pageSize)}
              onChange={(e) => {
                const v = e.target.value;
                setPageSize(v === 'ALL' ? 'ALL' : (Number(v) as PageSizeOption));
              }}
              className="h-7 px-2 rounded-md border border-[#D4D4D4] bg-white text-[11px] font-semibold text-[#1A1A1A] cursor-pointer"
            >
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="250">250</option>
              <option value="ALL">All (Virtualized)</option>
            </select>
          </label>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={!pageSlice.hasPrev}
              onClick={goPrevPage}
              className="h-7 px-2 rounded-md border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] disabled:opacity-40 inline-flex items-center gap-1 font-semibold text-[#1A1A1A] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Before</span>
            </button>
            <button
              type="button"
              disabled={!pageSlice.hasNext}
              onClick={goNextPage}
              className="h-7 px-2 rounded-md border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] disabled:opacity-40 inline-flex items-center gap-1 font-semibold text-[#1A1A1A] cursor-pointer"
            >
              <span>After</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
