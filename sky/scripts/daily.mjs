// Runs every morning on GitHub Actions. Writes data/today.json for the app.
// 1) computes today's transits to the owner's chart (from the CHART_JSON secret, never stored in the repo)
// 2) pulls recent astrology + sky news from RSS feeds
// 3) if ANTHROPIC_API_KEY is set, asks Claude for a news digest and a daily reading
import fs from "node:fs";
import * as A from "astronomy-engine";
import { SIGNS, CARDS, sign, deg, HOUSE, transits, dayKey, dayCard, computeChart, houseOf, chartSummary } from "../core.js";

const FEEDS = [
  { name: "Astrology News Service", url: "https://astrologynewsservice.com/feed/", kind: "astrology" },
  { name: "Astrostyle", url: "https://astrostyle.com/feed/", kind: "astrology" },
  { name: "Joanna Watters", url: "https://joannawatters.com/feed/", kind: "astrology" },
  { name: "EarthSky", url: "https://earthsky.org/feed/", kind: "sky" }
];
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
const DAYS_BACK = 4;

const clean = s => String(s || "")
  .replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ")
  .replace(/&#8217;|&rsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"')
  .replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, ", ").replace(/&amp;/g, "&").replace(/&#\d+;|&\w+;/g, " ")
  .replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim();
const tag = (xml, t) => { const m = xml.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "i")); return m ? m[1] : ""; };

async function readFeed(f) {
  try {
    const res = await fetch(f.url, { headers: { "User-Agent": "MySky/1.0 (personal daily digest)" }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(res.status);
    const xml = await res.text();
    const items = xml.split(/<item[\s>]/i).slice(1).map(raw => ({
      source: f.name, kind: f.kind,
      title: clean(tag(raw, "title")),
      link: clean(tag(raw, "link")),
      date: new Date(clean(tag(raw, "pubDate")) || Date.now()).toISOString(),
      summary: clean(tag(raw, "description")).slice(0, 280)
    }));
    const cutoff = Date.now() - DAYS_BACK * 864e5;
    return items.filter(i => i.title && i.link.startsWith("https://") && new Date(i.date) > cutoff).slice(0, 5);
  } catch (e) { console.warn(`Feed failed: ${f.name}: ${e.message}`); return []; }
}

async function askClaude(prompt) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 1200, messages: [{ role: "user", content: prompt }] })
  });
  if (!res.ok) { console.warn("Claude API error", res.status, await res.text()); return null; }
  const j = await res.json();
  const text = (j.content || []).map(c => c.text || "").join("");
  const m = text.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
}

let birth = null;
try { birth = process.env.CHART_JSON ? JSON.parse(process.env.CHART_JSON) : null; } catch { console.warn("CHART_JSON secret is not valid JSON"); }
const chart = birth ? computeChart(A, birth) : null;
const TZ = (birth && birth.homeTz) || "America/Los_Angeles";
const now = new Date();
const key = dayKey(now, TZ);
const T = transits(A, now, chart);
const house = l => chart ? houseOf(chart, l) : 0;
const card = dayCard(key);
const c = CARDS[card.i];
const news = (await Promise.all(FEEDS.map(readFeed))).flat().sort((a, b) => b.date.localeCompare(a.date));

const sky = `Moon ${deg(T.pos.Moon)} ${SIGNS[sign(T.pos.Moon)]} (${T.phase})${chart ? `, in their house ${house(T.pos.Moon)} (${HOUSE[house(T.pos.Moon) - 1]})` : ""}. Sun ${deg(T.pos.Sun)} ${SIGNS[sign(T.pos.Sun)]}. Retrograde: ${Object.keys(T.rx).filter(k => T.rx[k]).join(", ") || "none"}.`;
const tr = T.aspects.slice(0, 7).map(a => `transiting ${a.t} ${a.name} natal ${a.n} (orb ${a.o.toFixed(1)})`).join("; ");
const headlines = news.slice(0, 12).map(n => `- [${n.source}] ${n.title}: ${n.summary.slice(0, 160)}`).join("\n");

const about = (birth && birth.about) ? `About them, in their words: ${birth.about}` : "";
const ai = await askClaude(`You write a private daily astrology briefing for one person. Write like a smart, warm, direct friend. Tie every point to a specific placement, transit, card or headline. Never vague filler. No em dashes or en dashes. No markdown.
${about}
${chart ? `Their natal chart (tropical, whole sign houses): ${chartSummary(chart)}.` : "No natal chart provided: keep the reading general to today's sky."}
Today (${key}): ${sky}
Tightest transits to their chart: ${tr || "none tight"}.
Card of the day: ${c[0]}${card.rev ? " (reversed)" : ""}: ${card.rev ? c[2] : c[1]}
Recent astrology and sky headlines:
${headlines || "(none fetched)"}
Return only JSON:
{"digest":"3 to 4 sentences: what the astrology world is talking about this week and the one sky event worth stepping outside for","reading":{"theme":"one striking sentence under 16 words","work":"2 to 3 sentences","body":"2 sentences","home":"2 sentences","money":"2 sentences","action":"one concrete thing to do today"}}`);

const strip = o => JSON.parse(JSON.stringify(o || null).replace(/\s*[—–]\s*/g, ", "));
const out = {
  date: key, generated: now.toISOString(),
  chartId: chart ? chart.id : null,
  card: { index: card.i, reversed: card.rev, name: c[0] },
  digest: ai ? strip(ai.digest) : null,
  reading: ai && chart ? strip(ai.reading) : null,
  news: news.slice(0, 12)
};
fs.mkdirSync("data", { recursive: true });
fs.writeFileSync("data/today.json", JSON.stringify(out, null, 2));
console.log(`Wrote data/today.json for ${key}: ${news.length} headlines, AI ${ai ? "on" : "off"}`);
