// Reads the private Airbnb and Vrbo calendar links and returns booked dates only.
// The links are stored in Netlify as environment variables, never in the site files:
//   AIRBNB_ICAL_URL, VRBO_ICAL_URL, and optionally GOOGLE_ICAL_URL

const day = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const nextDay = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);

export function parseIcal(text) {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error("Not a calendar");
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const ranges = [];
  let ev = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") ev = {};
    else if (line === "END:VEVENT") {
      if (ev && ev.start && !ev.cancelled) ranges.push([ev.start, ev.end && ev.end > ev.start ? ev.end : nextDay(ev.start)]);
      ev = null;
    } else if (ev) {
      const m = /^(DTSTART|DTEND|STATUS)[^:]*:(.*)$/.exec(line);
      if (!m) continue;
      if (m[1] === "STATUS") ev.cancelled = /CANCELLED/i.test(m[2]);
      else if (/^\d{8}/.test(m[2])) ev[m[1] === "DTSTART" ? "start" : "end"] = day(m[2]);
    }
  }
  return ranges;
}

export default async () => {
  const { AIRBNB_ICAL_URL, VRBO_ICAL_URL, GOOGLE_ICAL_URL } = process.env;
  // Both are required: with only one connected, nights booked on the other would look open.
  if (!AIRBNB_ICAL_URL || !VRBO_ICAL_URL) return Response.json({ error: "Calendars not connected" }, { status: 503 });
  const urls = [AIRBNB_ICAL_URL, VRBO_ICAL_URL, GOOGLE_ICAL_URL].filter(Boolean).map((u) => u.trim().replace(/^webcal:/i, "https:"));
  try {
    const feeds = await Promise.all(urls.map(async (u) => {
      const r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "calendar-sync/1.0", Accept: "text/calendar, */*" } });
      if (!r.ok) throw new Error(`Calendar returned ${r.status}`);
      return parseIcal(await r.text());
    }));
    return Response.json({ blocked: feeds.flat().sort() }, {
      headers: { "Cache-Control": "public, max-age=300", "Netlify-CDN-Cache-Control": "public, max-age=1800" },
    });
  } catch (e) {
    // If any calendar fails, say so rather than show booked dates as open.
    console.error("Calendar sync failed:", e.message);
    return Response.json({ error: "Calendar sync unavailable" }, { status: 502 });
  }
};

export const config = { path: "/api/availability" };
