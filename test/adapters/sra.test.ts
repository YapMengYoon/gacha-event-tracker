import { describe, expect, test } from "bun:test";
import { parseSraEvents, sraParser } from "../../src/ingest/parsers/sra.ts";

const ctx = {
  game: "hi3" as const,
  sourceId: "hi3-sra-events",
  sourceUrl: "https://starrailassistant.top/api/v1/activity/bh3-en-US.json",
  now: "2026-12-23T00:00:00.000Z",
};

describe("SRA activity parser", () => {
  test("reads activities and converts UTC+8 times", () => {
    const body = JSON.stringify({
      activities: [{
        name: "Test Event",
        kind: "Login Event",
        startTime: "2026-12-23T11:00:00",
        endTime: "2026-12-24T04:00:00",
      }],
    });

    const events = parseSraEvents(body, ctx);

    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("login");
    expect(events[0]?.startsAt).toBe("2026-12-23T03:00:00.000Z");
    expect(events[0]?.endsAt).toBe("2026-12-23T20:00:00.000Z");
  });

  test("rejects invalid JSON", () => {
    expect(sraParser.canParse("invalid")).toBe(false);
    expect(parseSraEvents("invalid", ctx)).toHaveLength(0);
  });

  test("skips events with invalid dates", () => {
    const body = JSON.stringify({
      activities: [{
        name: "Invalid Event",
        startTime: "invalid",
        endTime: "2026-12-24T04:00:00",
      }],
    });

    expect(parseSraEvents(body, ctx)).toHaveLength(0);
  });
});
