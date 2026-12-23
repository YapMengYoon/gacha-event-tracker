import { eventId, type GachaEvent, type EventType } from "../../shared/schema.ts";
import type { ParseContext } from "../adapters/types.ts";
import type { SourceParser } from "./types.ts";

interface Activity {
  name?: unknown;
  kind?: unknown;
  description?: unknown;
  startTime?: unknown;
  endTime?: unknown;
}

function activitiesOf(body: string): Activity[] | null {
  try {
    const data = JSON.parse(body);
    return Array.isArray(data?.activities)
      ? data.activities.filter((a: unknown) =>
          typeof a === "object" && a !== null)
      : null;
  } catch {
    return null;
  }
}

function instant(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value)) {
    return null;
  }

  // Assume UTC+8 when SRA supplies no timezone.
  const zoned = /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
    ? value
    : `${value}+08:00`;

  const ms = Date.parse(zoned);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function eventType(kind: string): EventType {
  if (/login|check.?in/i.test(kind)) return "login";
  if (/supply|banner|gacha/i.test(kind)) return "banner";
  if (/shop|exchange/i.test(kind)) return "shop";
  if (/story|narrative/i.test(kind)) return "story";
  if (/challenge/i.test(kind)) return "challenge";
  return "other";
}

export function parseSraEvents(
  body: string,
  ctx: ParseContext,
): GachaEvent[] {
  const events: GachaEvent[] = [];
  const seen = new Set<string>();

  for (const a of activitiesOf(body) ?? []) {
    if (typeof a.name !== "string" || !a.name.trim()) continue;

    const title = a.name.trim().slice(0, 200);
    const startsAt = instant(a.startTime);
    const endsAt = instant(a.endTime);

    if (!startsAt || !endsAt || endsAt <= startsAt) continue;

    const id = eventId(ctx.game, title, startsAt);
    if (seen.has(id)) continue;
    seen.add(id);

    events.push({
      id,
      game: ctx.game,
      title,
      type: eventType(typeof a.kind === "string" ? a.kind : ""),
      summary: typeof a.description === "string"
        ? a.description.slice(0, 500)
        : null,
      startsAt,
      startPrecision: "exact",
      endsAt,
      endPrecision: "exact",
      regionScoped: false,
      regionEnds: null,
      sourceUrl: ctx.sourceUrl,
      sourceId: ctx.sourceId,
      status: "published",
      confidence: 0.9,
      extractionMethod: "parser",
      version: 1,
      firstSeenAt: ctx.now,
      updatedAt: ctx.now,
    });
  }

  return events;
}

export const sraParser: SourceParser = {
  id: "sra",
  label: "StarRailAssistant",
  canParse: (body) => activitiesOf(body) !== null,
  parse: parseSraEvents,
};
