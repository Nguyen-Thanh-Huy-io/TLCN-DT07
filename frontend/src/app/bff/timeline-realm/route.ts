import { NextRequest, NextResponse } from "next/server";
import { buildEraDataset } from "@/components/timeline/sk-adapter";
import {
  fetchTimelineRealmBundle,
  TIMELINE_REALM_ALL,
} from "@/services/entities/landing.service";
import { extractEventCategories } from "@/services/public/public-content.service";

const REALM_QUERY_PARAM = "realm";
const NODE_LIMIT_QUERY_PARAM = "nodeLimit";
const MIN_NODE_LIMIT = 1;
const MAX_NODE_LIMIT = 100;
const CACHE_CONTROL_HEADER = "Cache-Control";
const CACHE_CONTROL_VALUE = "public, max-age=60, stale-while-revalidate=300";

const ERROR_MESSAGES = {
  MISSING_REALM: "Thiếu tham số realm",
  NOT_FOUND: "Không tìm thấy nhánh dòng thời gian",
} as const;

function parseNodeLimit(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed)) return undefined;
  return parsed >= MIN_NODE_LIMIT && parsed <= MAX_NODE_LIMIT ? parsed : undefined;
}

export async function GET(request: NextRequest) {
  const realmParam = request.nextUrl.searchParams.get(REALM_QUERY_PARAM)?.trim();
  if (!realmParam) {
    return NextResponse.json({ message: ERROR_MESSAGES.MISSING_REALM }, { status: 400 });
  }

  const nodeLimit = parseNodeLimit(request.nextUrl.searchParams.get(NODE_LIMIT_QUERY_PARAM));
  const { periods, events, categories, resolvedRealmId } = await fetchTimelineRealmBundle(
    realmParam,
    nodeLimit ? { nodeLimit } : undefined,
  );

  if (!resolvedRealmId) {
    return NextResponse.json({ message: ERROR_MESSAGES.NOT_FOUND }, { status: 404 });
  }

  const eras = buildEraDataset(periods, events, extractEventCategories(categories));
  const headers = { [CACHE_CONTROL_HEADER]: CACHE_CONTROL_VALUE };

  if (resolvedRealmId === TIMELINE_REALM_ALL) {
    return NextResponse.json({ eras }, { headers });
  }

  const matched = eras.find(
    (era) => era.id === resolvedRealmId || era.slug === realmParam || era.topicId === realmParam,
  );
  if (!matched) {
    return NextResponse.json({ message: ERROR_MESSAGES.NOT_FOUND }, { status: 404 });
  }

  return NextResponse.json({ eras: [matched] }, { headers });
}
