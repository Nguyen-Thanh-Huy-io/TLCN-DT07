'use client';

import React, { useMemo } from 'react';
import { MapRouteLinePattern } from '@/features/lessons/types/block-builder.types';

export interface HistoricalMapDynamicKeyTerritory {
  readonly id: string;
  readonly name: string;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly dashed?: boolean;
}

export interface HistoricalMapDynamicKeyRoute {
  readonly id: string;
  readonly color?: string | null;
  readonly label?: string | null;
  readonly linePattern?: string | null;
}

export interface HistoricalMapDynamicKeyProps {
  readonly territories: readonly HistoricalMapDynamicKeyTerritory[];
  readonly previousTerritoryName?: string | null;
  readonly routes: readonly HistoricalMapDynamicKeyRoute[];
}

enum DynamicKeyItemKind {
  TERRITORY = 'TERRITORY',
  PREVIOUS = 'PREVIOUS',
  ROUTE = 'ROUTE',
}

interface DynamicKeyEntry {
  readonly key: string;
  readonly kind: DynamicKeyItemKind;
  readonly label: string;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly dashed: boolean;
  readonly bidirectional: boolean;
}

const MAX_KEY_ITEMS = 5;
const DEFAULT_ROUTE_COLOR = '#7A1F24';
const DEFAULT_ROUTE_LABEL = 'Hướng tiến quân / liên kết';
const PREVIOUS_FILL_COLOR = 'rgba(148, 163, 184, 0.14)';
const PREVIOUS_STROKE_COLOR = '#475569';

function buildRouteEntries(
  routes: readonly HistoricalMapDynamicKeyRoute[],
): DynamicKeyEntry[] {
  const seen = new Set<string>();
  const entries: DynamicKeyEntry[] = [];

  for (const route of routes) {
    const color = route.color?.trim() || DEFAULT_ROUTE_COLOR;
    const label = route.label?.trim() || DEFAULT_ROUTE_LABEL;
    const dashed = route.linePattern === MapRouteLinePattern.DASHED;
    const bidirectional =
      route.linePattern === MapRouteLinePattern.BIDIRECTIONAL;
    const dedupeKey = `${color}|${label}|${dashed ? 1 : 0}|${bidirectional ? 1 : 0}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    entries.push({
      key: `route-${route.id}`,
      kind: DynamicKeyItemKind.ROUTE,
      label,
      fillColor: color,
      strokeColor: color,
      dashed,
      bidirectional,
    });
  }

  return entries;
}

function buildKeyEntries(
  territories: readonly HistoricalMapDynamicKeyTerritory[],
  previousTerritoryName: string | null | undefined,
  routes: readonly HistoricalMapDynamicKeyRoute[],
): { visible: DynamicKeyEntry[]; overflowCount: number } {
  const allEntries: DynamicKeyEntry[] = territories.map((territory) => ({
    key: `terr-${territory.id}`,
    kind: DynamicKeyItemKind.TERRITORY,
    label: territory.name,
    fillColor: territory.fillColor,
    strokeColor: territory.strokeColor,
    dashed: Boolean(territory.dashed),
    bidirectional: false,
  }));

  const trimmedPrevName = previousTerritoryName?.trim();
  if (trimmedPrevName) {
    allEntries.push({
      key: 'prev-territory',
      kind: DynamicKeyItemKind.PREVIOUS,
      label: `Mốc trước: ${trimmedPrevName}`,
      fillColor: PREVIOUS_FILL_COLOR,
      strokeColor: PREVIOUS_STROKE_COLOR,
      dashed: true,
      bidirectional: false,
    });
  }

  allEntries.push(...buildRouteEntries(routes));

  return {
    visible: allEntries.slice(0, MAX_KEY_ITEMS),
    overflowCount: Math.max(0, allEntries.length - MAX_KEY_ITEMS),
  };
}

function KeySwatch({ entry }: { entry: DynamicKeyEntry }) {
  if (entry.kind === DynamicKeyItemKind.ROUTE) {
    return (
      <span
        aria-hidden="true"
        className="flex w-5 shrink-0 items-center justify-center"
      >
        <svg width="20" height="10" viewBox="0 0 20 10" fill="none">
          <line
            x1={entry.bidirectional ? '4' : '1'}
            y1="5"
            x2="15"
            y2="5"
            stroke={entry.strokeColor}
            strokeWidth="2"
            strokeDasharray={entry.dashed ? '3 2' : undefined}
          />
          {entry.bidirectional && (
            <path d="M5 2L1 5L5 8" fill={entry.strokeColor} />
          )}
          <path d="M14 2L19 5L14 8" fill={entry.strokeColor} />
        </svg>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="h-3 w-4 shrink-0 rounded-[3px] border-[1.5px]"
      style={{
        backgroundColor: entry.fillColor,
        borderColor: entry.strokeColor,
        borderStyle: entry.dashed ? 'dashed' : 'solid',
      }}
    />
  );
}

export function HistoricalMapDynamicKey({
  territories,
  previousTerritoryName = null,
  routes,
}: HistoricalMapDynamicKeyProps) {
  const { visible, overflowCount } = useMemo(
    () => buildKeyEntries(territories, previousTerritoryName, routes),
    [territories, previousTerritoryName, routes],
  );

  if (visible.length === 0) return null;

  return (
    <aside
      aria-label="Chú giải bản đồ"
      className="pointer-events-none absolute left-3 bottom-3 z-[460] max-w-[240px] rounded-xl border border-[#B8893F]/35 bg-[#FFFBF2]/95 px-2.5 py-2 text-[11px] text-[#4F3B2C] shadow-sm backdrop-blur-sm"
    >
      <p className="m-0 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#7A1F24]">
        Chú giải
      </p>
      <ul className="m-0 list-none space-y-1 p-0">
        {visible.map((entry) => (
          <li key={entry.key} className="flex items-center gap-2 leading-tight">
            <KeySwatch entry={entry} />
            <span className="truncate font-medium text-[#4F3B2C]">
              {entry.label}
            </span>
          </li>
        ))}
      </ul>
      {overflowCount > 0 && (
        <p className="m-0 mt-1 text-[10px] text-[#8A6D4F]">
          +{overflowCount} lớp khác
        </p>
      )}
    </aside>
  );
}
