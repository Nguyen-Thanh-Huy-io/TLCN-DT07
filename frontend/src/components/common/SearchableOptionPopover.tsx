'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';

export interface SearchableOptionItem {
  readonly value: string;
  readonly label: string;
  readonly subtitle?: string | null;
}

export interface SearchableOptionPopoverProps {
  readonly items: readonly SearchableOptionItem[];
  readonly selectedValue: string;
  readonly onSelect: (value: string) => void;
  readonly trigger: React.ReactNode;
  readonly searchableThreshold?: number;
  readonly align?: 'left' | 'right';
  readonly panelClassName?: string;
  readonly triggerClassName?: string;
  readonly emptyLabel?: string;
  readonly searchPlaceholder?: string;
  readonly ariaLabel?: string;
  readonly alwaysShowSearch?: boolean;
  readonly footer?: React.ReactNode;
}

const DEFAULT_SEARCHABLE_THRESHOLD = 6;
const DEFAULT_EMPTY_LABEL = 'Không có kết quả phù hợp';
const DEFAULT_SEARCH_PLACEHOLDER = 'Tìm kiếm...';
const KEY_ESCAPE = 'Escape';
const KEY_ENTER = 'Enter';
const KEY_SPACE = ' ';

const PANEL_ALIGN_CLASSES: Readonly<Record<'left' | 'right', string>> = {
  left: 'left-0',
  right: 'right-0',
};

function matchesOptionQuery(item: SearchableOptionItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const labelText = item.label.toLowerCase();
  if (labelText.includes(normalizedQuery)) return true;
  return item.subtitle ? item.subtitle.toLowerCase().includes(normalizedQuery) : false;
}

export function SearchableOptionPopover({
  items,
  selectedValue,
  onSelect,
  trigger,
  searchableThreshold = DEFAULT_SEARCHABLE_THRESHOLD,
  align = 'left',
  panelClassName,
  triggerClassName,
  emptyLabel = DEFAULT_EMPTY_LABEL,
  searchPlaceholder = DEFAULT_SEARCH_PLACEHOLDER,
  ariaLabel,
  alwaysShowSearch = false,
  footer,
}: SearchableOptionPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showSearch = alwaysShowSearch || items.length > searchableThreshold;

  const filteredItems = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!showSearch || !normalized) return items;
    return items.filter((item) => matchesOptionQuery(item, normalized));
  }, [items, searchQuery, showSearch]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleMouseDown = (event: MouseEvent) => {
      const root = containerRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KEY_ESCAPE) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && showSearch) {
      searchInputRef.current?.focus();
    }
  }, [isOpen, showSearch]);

  const closePopover = () => {
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleToggle = () => {
    if (isOpen) {
      closePopover();
    } else {
      setIsOpen(true);
    }
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === KEY_ENTER || event.key === KEY_SPACE) {
      event.preventDefault();
      handleToggle();
    }
  };

  const handleSelectItem = (value: string) => {
    onSelect(value);
    closePopover();
  };

  const panelClasses = [
    'absolute top-full z-50 mt-1.5 min-w-[220px] max-w-[360px] rounded-xl border border-[#B8893F]/35 bg-[#FFFBF2] text-[#4F3B2C] shadow-xl',
    PANEL_ALIGN_CLASSES[align],
    panelClassName ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={containerRef} className={`relative inline-block max-w-full ${triggerClassName ?? ''}`}>
      <div
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className="inline-flex w-full max-w-full cursor-pointer items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B8893F]/50 focus-visible:ring-offset-1"
      >
        {trigger}
      </div>

      {isOpen && (
        <div className={panelClasses}>
          {showSearch && (
            <div className="border-b border-[#B8893F]/20 p-2">
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8A7058]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full rounded-lg border border-[#B8893F]/30 bg-white/80 py-1.5 pr-2.5 pl-8 text-sm text-[#4F3B2C] placeholder:text-[#8A7058]/75 focus:border-[#B8893F] focus:ring-1 focus:ring-[#B8893F]/40 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div role="listbox" aria-label={ariaLabel} className="max-h-72 overflow-y-auto p-1.5">
            {filteredItems.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[#6F5744]">
                {emptyLabel}
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = item.value === selectedValue;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectItem(item.value)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#B8893F]/15 text-[#4F3B2C]'
                        : 'text-[#4F3B2C] hover:bg-[#B8893F]/10'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words whitespace-normal text-sm leading-snug font-medium">
                        {item.label}
                      </span>
                      {item.subtitle ? (
                        <span className="mt-0.5 block break-words whitespace-normal text-xs leading-snug text-[#6F5744]">
                          {item.subtitle}
                        </span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#8B1E24]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {footer ? (
            <div className="border-t border-[#B8893F]/20 p-1.5">{footer}</div>
          ) : null}
        </div>
      )}
    </div>
  );
}
