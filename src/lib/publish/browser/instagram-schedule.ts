/** Adapted from RepoReel: platform logic only; no accounts, sessions or data. */
import type { Page } from "playwright-core";
import type { PublishLog } from "../types";
import { humanClick, pause } from "./actions";
import { localParts } from "../../schedule/reference-time";
import { appendFileSync, mkdirSync } from "node:fs";

/**
 * The Schedule part of Instagram's "New reel" screen, driven and read back.
 *
 * From the real screen (the operator's screenshots):
 *  - a "Schedule content" row with a `[role="switch"]`; turning it on reveals two fields.
 *  - "Date", a control that shows the day it is set to ("Sat, 17 Oct 2026").
 *  - "Time", a text box holding a 24-hour time ("15:32").
 *  - the top-right button then reads "Schedule" instead of "Share".
 *
 * Nothing here is found by position. The switch is reached from its own label text
 * (the same way the AI-label switch is), the date and time by their field labels, and
 * the final button by its exact word. Every step reads back what it did, and the caller
 * presses the final button only on a clean read-back and never presses "Share".
 *
 * Instagram shows no time-zone control, so the wall time is worked out in the schedule's
 * own zone; the browser is launched in that zone, which is the time Instagram reads.
 */

const SEEN = "data-rr-ig-sched";

/** A peek at the schedule fields, on only when BOOKREEL_IG_SCHED_DEBUG names a folder. */
async function igShot(page: Page, name: string): Promise<void> {
  const dir = process.env.BOOKREEL_IG_SCHED_DEBUG;
  if (!dir) return;
  try {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/ig-sched-${name}.png` }).catch(() => {});
    const text = await page
      .evaluate(() => {
        const d = document.querySelector('div[role="dialog"]') as HTMLElement | null;
        return ((d ? d.innerText : document.body.innerText) || "").replace(/\s+/g, " ").trim().slice(0, 2500);
      })
      .catch(() => "");
    appendFileSync(`${dir}/ig-sched-dump.txt`, `\n=== ${name} ===\n${text}\n`);
  } catch {
    /* diagnostics must never affect the run */
  }
}

export interface ReelTarget {
  year: number;
  month: number;
  day: number;
  /** 24-hour HH:mm, kept for logging. */
  timeText: string;
  /** 12-hour, as Instagram's Time box shows it, e.g. "3:32 PM". */
  timeText12: string;
  /** Minutes past midnight, for comparing a read-back in either clock. */
  minutes: number;
  /** YYYY-MM-DD, for logging. */
  date: string;
  /** The month's short name, e.g. "Oct", for matching and for the picker. */
  monthShort: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Parse a calendar header such as "November 2026" or "Dec 2026" into 1-based month + year. */
export function parseCalendarMonthYear(raw: string | null | undefined): { month: number; year: number; label: string } | null {
  if (!raw) return null;
  const label = raw.replace(/\s+/g, " ").trim();
  const m = label.match(/^([A-Za-z]+)\.?\s+(\d{4})$/);
  if (!m) return null;
  const word = m[1].toLowerCase();
  const year = Number(m[2]);
  if (!Number.isFinite(year) || year < 2000 || year > 2100) return null;
  const longIdx = MONTHS_LONG.findIndex((n) => n.toLowerCase() === word);
  if (longIdx >= 0) return { month: longIdx + 1, year, label };
  const shortIdx = MONTHS.findIndex((n) => n.toLowerCase() === word);
  if (shortIdx >= 0) return { month: shortIdx + 1, year, label };
  return null;
}

/** What to type/pick for a go-live instant, worked out in the schedule's own zone. */
export function reelScheduleTarget(instant: Date, zone: string): ReelTarget {
  const { date, time } = localParts(instant, zone);
  const [year, month, day] = date.split("-").map(Number);
  const [h24, mi] = time.split(":").map(Number);
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    year, month, day,
    timeText: time,
    timeText12: `${h12}:${String(mi).padStart(2, "0")} ${ampm}`,
    minutes: h24 * 60 + mi,
    date,
    monthShort: MONTHS[month - 1],
  };
}

/** Minutes past midnight from a clock string, 24-hour or 12-hour (AM/PM), or null. */
export function parseClock(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.match(/(\d{1,2})\s*:\s*(\d{2})\s*([AaPp])\.?\s*[Mm]\.?/) ?? raw.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (!m) return null;
  let h = Number(m[1]);
  const mi = Number(m[2]);
  const ap = m[3]?.toUpperCase();
  if (ap === "P" && h < 12) h += 12;
  if (ap === "A" && h === 12) h = 0;
  return h * 60 + mi;
}

/** Whether a read-back date string is the target day: its day, month name and year all appear. */
export function dateMatches(shown: string | null, target: ReelTarget): boolean {
  if (!shown) return false;
  const t = shown.replace(/\s+/g, " ").trim();
  const dayRe = new RegExp(`\\b0?${target.day}\\b`);
  return dayRe.test(t) && new RegExp(target.monthShort, "i").test(t) && t.includes(String(target.year));
}

/* ------------------------------------------------------------- the toggle -- */

/** Where the "Schedule content" switch sits among all the switches on the page. */
export async function scheduleSwitchIndex(page: Page): Promise<number | null> {
  return page
    .evaluate(() => {
      const all = [...document.querySelectorAll('[role="switch"]')];
      const label = [...document.querySelectorAll("span,div,label")].find(
        (el) => el.children.length === 0 && /^\s*schedule content\s*$/i.test(el.textContent ?? ""),
      );
      if (!label) return -1;
      let node: HTMLElement | null = label.parentElement;
      for (let depth = 0; depth < 8 && node; depth++, node = node.parentElement) {
        const found = node.querySelectorAll('[role="switch"]');
        if (found.length === 1) return all.indexOf(found[0]);
      }
      return -1;
    })
    .then((i) => (i >= 0 ? i : null))
    .catch(() => null);
}

const switchIsOn = async (page: Page, index: number): Promise<boolean> =>
  (await page.locator('[role="switch"]').nth(index).getAttribute("aria-checked").catch(() => null)) === "true";

/** Turn "Schedule content" on, and wait for the Date/Time fields it reveals. Returns whether it is on. */
export async function enableScheduleContent(page: Page, log: PublishLog): Promise<boolean> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const index = await scheduleSwitchIndex(page);
    if (index === null) {
      log("Schedule: no “Schedule content” toggle on this screen");
      return false;
    }
    if (await switchIsOn(page, index)) {
      log(attempt === 1 ? "Schedule: content toggle already ON" : "Schedule: content toggle verified ON");
    } else {
      log(attempt === 1 ? "Schedule: turning the content toggle ON" : "Schedule: toggle still OFF — trying once more");
      await page.locator('[role="switch"]').nth(index).click({ timeout: 10_000 });
      await pause(1000, 1800);
      if (!(await switchIsOn(page, index))) continue;
      log("Schedule: content toggle verified ON");
    }
    // The Date and Time fields arrive as the toggle turns on.
    for (let i = 0; i < 20; i++) {
      if (await scheduleFieldsPresent(page)) {
        await igShot(page, "01-fields-open");
        return true;
      }
      await page.waitForTimeout(400);
    }
    return true;
  }
  log("Schedule: the content toggle could not be turned on");
  return false;
}

/** The Date field (shows a date) and the Time field (a 24-hour time) are both on screen. */
async function scheduleFieldsPresent(page: Page): Promise<boolean> {
  return (await markTimeInput(page)) && (await markDateControl(page));
}

/* ----------------------------------------------------------- the fields -- */

/** Mark the Time box: an input or small element holding a time (12- or 24-hour), inside the dialog. */
async function markTimeInput(page: Page): Promise<boolean> {
  return page
    .evaluate((attr) => {
      for (const old of document.querySelectorAll(`[${attr}="time"]`)) old.removeAttribute(attr);
      const root = document.querySelector('div[role="dialog"]') || document.body;
      const timeRe = /\b\d{1,2}\s*:\s*\d{2}\s*(?:[AaPp]\.?\s*[Mm]\.?)?\b/;
      // Instagram's Time is three role="spinbutton" segments (Hours, Minutes, AM/PM): mark the
      // smallest element that holds the Hours and Minutes ones.
      let host: HTMLElement | null = null;
      let hostArea = Infinity;
      for (const el of root.querySelectorAll("div,span")) {
        const h = el as HTMLElement;
        if (h.getClientRects().length === 0) continue;
        const spins = [...h.querySelectorAll('[role="spinbutton"]')];
        if (spins.length < 2 || spins.length > 4) continue;
        const labels = spins.map((s) => (s.getAttribute("aria-label") || "").toLowerCase()).join(" ");
        if (!/hour/.test(labels) || !/min/.test(labels)) continue;
        const r = h.getBoundingClientRect();
        const area = r.width * r.height;
        if (area > 0 && area < hostArea) {
          host = h;
          hostArea = area;
        }
      }
      if (host) {
        host.setAttribute(attr, "time");
        return true;
      }
      // A plain input next: some builds show "05:33 PM" in one text box.
      const input = [...root.querySelectorAll("input")].find(
        (i) => timeRe.test((i as HTMLInputElement).value || "") || /time/i.test(i.getAttribute("aria-label") || i.getAttribute("name") || ""),
      );
      if (input) {
        (input as HTMLElement).setAttribute(attr, "time");
        return true;
      }
      // Otherwise the smallest element whose text is a time.
      let best: HTMLElement | null = null;
      let bestArea = Infinity;
      for (const el of root.querySelectorAll("div,span,button,[role='button'],[role='textbox']")) {
        const h = el as HTMLElement;
        if (h.getClientRects().length === 0) continue;
        const txt = (h.innerText || "").replace(/\s+/g, " ").trim();
        if (txt.length > 16 || !timeRe.test(txt)) continue;
        const r = h.getBoundingClientRect();
        const area = r.width * r.height;
        if (area > 0 && area < bestArea) {
          best = h;
          bestArea = area;
        }
      }
      if (best) best.setAttribute(attr, "time");
      return !!best;
    }, SEEN)
    .catch(() => false);
}

/** Mark the Date control: the element that shows the set date (a button/input near a "Date" label). */
async function markDateControl(page: Page): Promise<boolean> {
  return page
    .evaluate(
      ({ attr, months }) => {
        for (const old of document.querySelectorAll(`[${attr}="date"]`)) old.removeAttribute(attr);
        const root = document.querySelector('div[role="dialog"]') || document.body;
        const dateRe = new RegExp(`\\b\\d{1,2}\\s+(${months})\\s+\\d{4}\\b|\\b(${months})\\s+\\d{1,2},?\\s+\\d{4}\\b`, "i");
        // A date input first (its value is the date), else the smallest element whose text is a date.
        const input = [...root.querySelectorAll("input")].find(
          (i) => dateRe.test((i as HTMLInputElement).value || "") || /date/i.test(i.getAttribute("aria-label") || i.getAttribute("name") || ""),
        );
        if (input) {
          (input as HTMLElement).setAttribute(attr, "date");
          return true;
        }
        let best: HTMLElement | null = null;
        let bestArea = Infinity;
        for (const el of root.querySelectorAll("div,span,button,[role='button']")) {
          const h = el as HTMLElement;
          if (h.getClientRects().length === 0) continue;
          const txt = (h.innerText || "").replace(/\s+/g, " ").trim();
          if (txt.length > 40 || !dateRe.test(txt)) continue;
          const r = h.getBoundingClientRect();
          const area = r.width * r.height;
          if (area > 0 && area < bestArea) {
            best = h;
            bestArea = area;
          }
        }
        if (best) best.setAttribute(attr, "date");
        return !!best;
      },
      { attr: SEEN, months: MONTHS.join("|") },
    )
    .catch(() => false);
}

const marked = (kind: "time" | "date") => `[${SEEN}="${kind}"]`;

/** The value or text the Time box holds now. */
async function timeValue(page: Page): Promise<string | null> {
  if (!(await markTimeInput(page))) return null;
  const el = page.locator(marked("time")).first();
  const v = (await el.inputValue().catch(() => "")) || (await el.innerText().catch(() => ""));
  return v.replace(/\s+/g, " ").trim() || null;
}

/** The value or text the Date control shows now. */
async function dateShown(page: Page): Promise<string | null> {
  if (!(await markDateControl(page))) return null;
  const el = page.locator(marked("date")).first();
  const v = (await el.inputValue().catch(() => "")) || (await el.innerText().catch(() => ""));
  return v.replace(/\s+/g, " ").trim() || null;
}

/** The first spinbutton in the container whose aria-label matches, or null. */
async function spinByLabel(container: ReturnType<Page["locator"]>, re: RegExp): Promise<ReturnType<Page["locator"]> | null> {
  const spins = container.locator('[role="spinbutton"]');
  const n = await spins.count().catch(() => 0);
  for (let i = 0; i < n; i++) {
    const label = await spins.nth(i).getAttribute("aria-label").catch(() => "");
    if (label && re.test(label)) return spins.nth(i);
  }
  return null;
}

/** Focus a spinbutton and type its digits (it accumulates two digits for the minute). */
async function typeSpin(page: Page, loc: ReturnType<Page["locator"]>, digits: string): Promise<void> {
  await loc.scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
  await loc.click({ timeout: 8_000 });
  await pause(150, 300);
  for (const ch of digits) {
    await page.keyboard.type(ch);
  }
  await pause(200, 350);
}

/**
 * Set Instagram's Time, which is three `role="spinbutton"` segments (Hours, Minutes, AM/PM),
 * not a text box — typing a string into the box does nothing. Each segment is focused and set,
 * and the read-back is what proves it took.
 */
export async function setReelTime(page: Page, target: ReelTarget, log: PublishLog): Promise<void> {
  log(`Schedule: setting the time to ${target.timeText12}`);
  if (!(await markTimeInput(page))) throw new Error("the time box is not on the screen");
  const container = page.locator(marked("time")).first();
  if (await container.evaluate(el => el.tagName === "INPUT")) {
    const type = await container.getAttribute("type");
    const prior = await container.inputValue();
    await container.fill(type === "time" || !/[ap]\s*m/i.test(prior) ? target.timeText : target.timeText12);
    await container.press("Tab");
    if (parseClock(await timeValue(page)) !== target.minutes) throw new Error("Instagram did not retain the requested time. Nothing was scheduled.");
    return;
  }
  const m = target.timeText12.match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) throw new Error(`cannot read the target time "${target.timeText12}"`);
  const [, hh, mm, ap] = m;

  const spins = container.locator('[role="spinbutton"]');
  const count = await spins.count().catch(() => 0);
  if (process.env.BOOKREEL_IG_SCHED_DEBUG) {
    const labels = await spins
      .evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label")}=${e.getAttribute("aria-valuenow") ?? e.getAttribute("aria-valuetext") ?? (e as HTMLInputElement).value}`))
      .catch(() => []);
    log(`Schedule[debug]: ${count} spinbuttons: ${JSON.stringify(labels)}`);
  }

  const hours = (await spinByLabel(container, /hour/i)) ?? spins.nth(0);
  const minutes = (await spinByLabel(container, /min/i)) ?? spins.nth(1);
  // A 24-hour control has only Hours and Minutes. Never treat Minutes as AM/PM:
  // ArrowUp on that fallback silently changed 05:11 to 05:12 before submission.
  const period = await spinByLabel(container, /am\s*\/?\s*pm|period|meridiem/i);
  if (count < 2 || (count > 2 && !period)) throw new Error("Instagram's time segments could not be identified. Nothing was scheduled.");

  await typeSpin(page, hours, period ? String(Number(hh)) : target.timeText.slice(0, 2));
  await typeSpin(page, minutes, mm);

  // AM/PM: set only if it is not already the target, by its letter, then by stepping if needed.
  if (period) {
    await period.click({ timeout: 8_000 });
    await pause(120, 250);
    const cur = (await period.getAttribute("aria-valuetext").catch(() => null)) || (await period.getAttribute("aria-valuenow").catch(() => null)) || "";
    if (!new RegExp(ap, "i").test(String(cur))) {
      await page.keyboard.type(ap[0]);
      await pause(150, 300);
      const now = (await period.getAttribute("aria-valuetext").catch(() => null)) || "";
      if (!new RegExp(ap, "i").test(String(now))) {
        await page.keyboard.press("ArrowUp");
        await pause(150, 300);
      }
    }
  }
  await page.keyboard.press("Tab");
  if (parseClock(await timeValue(page)) !== target.minutes) throw new Error("Instagram did not retain the requested time. Nothing was scheduled.");
  await igShot(page, "02-time-set");
}

/**
 * Set the Date to the target day.
 *
 * A date input takes it typed; a date that opens a picker is set by choosing the day in
 * the picker's grid for the target month. The exact picker is tuned against the live
 * screen; this is the shape most pickers take.
 */
export async function setReelDate(page: Page, target: ReelTarget, log: PublishLog): Promise<void> {
  log(`Schedule: setting the date to ${target.day} ${target.monthShort} ${target.year}`);
  if (!(await markDateControl(page))) throw new Error("the date control is not on the screen");
  const control = page.locator(marked("date")).first();

  // A plain date input: type it. (The read-back is what proves it took.)
  const tag = await control.evaluate((el) => el.tagName).catch(() => "");
  if (tag === "INPUT") {
    await control.click({ timeout: 8_000 }).catch(() => {});
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Delete");
    await page.keyboard.type(`${target.day} ${target.monthShort} ${target.year}`);
    await page.keyboard.press("Enter");
    await pause(300, 600);
    if (dateMatches(await dateShown(page), target)) {
      await igShot(page, "03-date-set");
      return;
    }
  }

  // Otherwise open the control, navigate `<` / `>` until the displayed `<Month> <Year>`
  // matches the target month & year, and choose the day in that month's calendar grid.
  await control.click({ timeout: 8_000 });
  await pause(600, 1000);
  await igShot(page, "03-date-picker");

  const targetMonthLong = MONTHS_LONG[target.month - 1];
  const targetYm = target.year * 12 + target.month;

  type CalendarStepState =
    | { found: false }
    | { found: true; matchedMonth: true; shownLabel: string; shownYm: number; hasDay: boolean }
    | { found: true; matchedMonth: false; shownLabel: string; shownYm: number; dir: "next" | "prev"; hasNav: boolean };

  const inspectCalendar = (): Promise<CalendarStepState> =>
    page
      .evaluate(
        ({ attr, day, targetMonth, targetYear, monthsLong, monthsShort }): CalendarStepState => {
          for (const old of document.querySelectorAll(`[${attr}="day"],[${attr}="month-nav"]`)) {
            old.removeAttribute(attr);
          }

          const headerRe = /^([A-Za-z]+)\.?\s+(\d{4})$/;
          const monthsLongLower = monthsLong.map((n) => n.toLowerCase());
          const monthsShortLower = monthsShort.map((n) => n.toLowerCase());

          // Pick innermost leaf elements matching `<Month> <Year>` so a header row `<div>`
          // wrapping `<button><svg/></button><span>November 2026</span><button><svg/></button>`
          // never shadows the centered `<span>November 2026</span>`.
          const rawHeadings = [...document.querySelectorAll("div,span,button,h1,h2,h3,h4,p,strong")].filter((el) => {
            if ((el as HTMLElement).getClientRects().length === 0) return false;
            const lbl = (el.textContent ?? "").replace(/\s+/g, " ").trim();
            const m = lbl.match(headerRe);
            if (!m) return false;
            const w = m[1].toLowerCase();
            const yr = Number(m[2]);
            return yr >= 2000 && yr <= 2100 && (monthsLongLower.includes(w) || monthsShortLower.includes(w));
          });
          const leafHeadings = rawHeadings.filter(
            (el) => !rawHeadings.some((other) => other !== el && el.contains(other)),
          );

          let calendar: HTMLElement | null = null;
          let heading: HTMLElement | null = null;
          let parsed: { month: number; year: number; label: string } | null = null;

          for (const h of leafHeadings) {
            const lbl = (h.textContent ?? "").replace(/\s+/g, " ").trim();
            const m = lbl.match(headerRe);
            if (!m) continue;
            const w = m[1].toLowerCase();
            const yr = Number(m[2]);
            const lIdx = monthsLongLower.indexOf(w);
            const sIdx = monthsShortLower.indexOf(w);
            const mo = lIdx >= 0 ? lIdx + 1 : sIdx >= 0 ? sIdx + 1 : 0;
            if (!mo) continue;
            let root = h.parentElement;
            for (let depth = 0; root && depth < 8; depth++, root = root.parentElement) {
              const text = (root as HTMLElement).innerText ?? root.textContent ?? "";
              const days = [...root.querySelectorAll('button,td,div,span,[role="gridcell"],[role="option"]')].filter(
                (el) =>
                  (el as HTMLElement).getClientRects().length > 0 &&
                  /^(?:[1-9]|[12]\d|3[01])$/.test((el.textContent ?? "").trim()),
              );
              if (
                ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].every((wd) => text.includes(wd)) &&
                new Set(days.map((el) => (el.textContent ?? "").trim())).size >= 7
              ) {
                calendar = root as HTMLElement;
                heading = h as HTMLElement;
                parsed = { month: mo, year: yr, label: lbl };
                break;
              }
            }
            if (calendar && heading && parsed) break;
          }

          if (!calendar || !heading || !parsed) return { found: false };

          const shownYm = parsed.year * 12 + parsed.month;
          const wantYm = targetYear * 12 + targetMonth;

          if (shownYm !== wantYm) {
            const dir: "next" | "prev" = wantYm > shownYm ? "next" : "prev";
            const hRect = heading.getBoundingClientRect();
            const hCy = (hRect.top + hRect.bottom) / 2;

            const rawControls = [...calendar.querySelectorAll('button,[role="button"],svg,a,span,div')];
            const seen = new Set<HTMLElement>();
            const candidates: HTMLElement[] = [];

            for (const el of rawControls) {
              const promoted =
                (el.closest('button,[role="button"]') as HTMLElement | null) ??
                (el.tagName.toLowerCase() === "svg"
                  ? ((el.parentElement as HTMLElement | null) ?? (el as unknown as HTMLElement))
                  : (el as HTMLElement));
              if (!promoted || seen.has(promoted)) continue;
              seen.add(promoted);
              if (!calendar.contains(promoted)) continue;
              if (promoted === calendar || promoted.contains(heading) || heading.contains(promoted)) continue;
              if (
                promoted.matches('[disabled],[aria-disabled="true"]') ||
                promoted.closest('[disabled],[aria-disabled="true"]')
              ) {
                continue;
              }
              const r = promoted.getBoundingClientRect();
              if (r.width < 6 || r.height < 6 || r.width > 160 || r.height > 110) continue;
              const cy = (r.top + r.bottom) / 2;
              // Stay strictly on the month-header band above the weekday row
              if (Math.abs(cy - hCy) > 44) continue;
              const txt = (promoted.textContent ?? "").replace(/\s+/g, " ").trim();
              if (/^(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat|[1-9]|[12]\d|3[01])$/i.test(txt)) continue;
              candidates.push(promoted);
            }

            const semanticRe =
              dir === "next"
                ? /\b(next|forward|following)\b|^(?:>|›|»|→|▶)$/i
                : /\b(prev|previous|back|prior)\b|^(?:<|‹|«|←|◀)$/i;

            let chosen =
              candidates.find((c) => {
                const combined = [
                  c.getAttribute("aria-label") ?? "",
                  c.getAttribute("title") ?? "",
                  c.textContent ?? "",
                  ...[...c.querySelectorAll("[aria-label],title")].map(
                    (ch) => ch.getAttribute("aria-label") ?? ch.textContent ?? "",
                  ),
                ]
                  .join(" ")
                  .replace(/\s+/g, " ")
                  .trim();
                return semanticRe.test(combined);
              }) ?? null;

            if (!chosen) {
              // Exact header geometry: `<` sits to the left of `<Month> <Year>`, `>` sits to the right.
              const sideMatches = candidates.filter((c) => {
                const r = c.getBoundingClientRect();
                const cx = (r.left + r.right) / 2;
                const onSide = dir === "next" ? cx > hRect.right : cx < hRect.left;
                if (!onSide) return false;
                return (
                  c.matches('button,[role="button"]') ||
                  Boolean(c.querySelector("svg")) ||
                  getComputedStyle(c).cursor === "pointer"
                );
              });
              sideMatches.sort((a, b) => {
                const aBtn = a.matches('button,[role="button"]') ? 0 : 1;
                const bBtn = b.matches('button,[role="button"]') ? 0 : 1;
                if (aBtn !== bBtn) return aBtn - bBtn;
                const ra = a.getBoundingClientRect();
                const rb = b.getBoundingClientRect();
                return Math.abs((ra.top + ra.bottom) / 2 - hCy) - Math.abs((rb.top + rb.bottom) / 2 - hCy);
              });
              chosen = sideMatches[0] ?? null;
            }

            if (chosen) {
              chosen.setAttribute(attr, "month-nav");
              return { found: true, matchedMonth: false, shownLabel: parsed.label, shownYm, dir, hasNav: true };
            }
            return { found: true, matchedMonth: false, shownLabel: parsed.label, shownYm, dir, hasNav: false };
          }

          // Displayed month & year match the target: mark the target day cell in this calendar.
          const cells = [...calendar.querySelectorAll('[role="option"],[role="gridcell"],button,[role="button"],td,div,span')].filter(
            (el) =>
              (el as HTMLElement).getClientRects().length > 0 &&
              (el.textContent ?? "").trim() === String(day) &&
              !el.closest('[aria-disabled="true"],[disabled],[aria-hidden="true"]'),
          );
          const leaves = cells.filter((el) => !cells.some((other) => other !== el && el.contains(other)));
          const targets = [
            ...new Set(
              leaves.map((el) => el.closest('button,[role="button"],[role="option"],[role="gridcell"],td') ?? el),
            ),
          ].filter((el) => calendar!.contains(el));

          let wanted: Element | null = null;
          if (targets.length === 1) {
            wanted = targets[0];
          } else if (targets.length > 1) {
            const sorted = [...targets].sort(
              (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top,
            );
            wanted = day <= 15 ? sorted[0] : sorted[sorted.length - 1];
          }
          if (wanted) wanted.setAttribute(attr, "day");
          return { found: true, matchedMonth: true, shownLabel: parsed.label, shownYm, hasDay: Boolean(wanted) };
        },
        {
          attr: SEEN,
          day: target.day,
          targetMonth: target.month,
          targetYear: target.year,
          monthsLong: MONTHS_LONG,
          monthsShort: MONTHS,
        },
      )
      .catch((): CalendarStepState => ({ found: false }));

  const MAX_MONTH_STEPS = 24;
  for (let step = 0; step <= MAX_MONTH_STEPS; step++) {
    const state = await inspectCalendar();
    if (!state.found) break;

    if (state.matchedMonth) {
      if (state.hasDay) {
        await page.locator(`[${SEEN}="day"]`).first().scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
        await humanClick(page, `[${SEEN}="day"]`);
        await pause(400, 800);
      }
      break;
    }

    if (!state.hasNav || step === MAX_MONTH_STEPS) {
      log(`Schedule: calendar shows ${state.shownLabel}, cannot navigate ${state.dir} toward ${targetMonthLong} ${target.year}`);
      break;
    }

    log(
      `Schedule: calendar shows ${state.shownLabel}; clicking ${state.dir === "next" ? "next" : "previous"} month toward ${targetMonthLong} ${target.year}`,
    );
    const prevYm = state.shownYm;
    await page.locator(`[${SEEN}="month-nav"]`).first().scrollIntoViewIfNeeded({ timeout: 5_000 }).catch(() => {});
    await humanClick(page, `[${SEEN}="month-nav"]`);

    // Wait up to 2.5s for Instagram's calendar header to advance to the new month.
    let moved = false;
    for (let waitIdx = 0; waitIdx < 16; waitIdx++) {
      await page.waitForTimeout(150);
      const after = await inspectCalendar();
      if (after.found && after.shownYm !== prevYm) {
        moved = true;
        break;
      }
    }
    if (!moved) {
      // Fallback direct click if coordinate click hit a clipped popover edge.
      await inspectCalendar();
      await page.locator(`[${SEEN}="month-nav"]`).first().click({ timeout: 5_000 }).catch(() => {});
      await pause(350, 650);
      const retryCheck = await inspectCalendar();
      if (!retryCheck.found || retryCheck.shownYm === prevYm) {
        log(`Schedule: calendar month stayed on ${state.shownLabel} after clicking ${state.dir}`);
        break;
      }
    } else {
      await pause(200, 400);
    }
    await igShot(page, `03-date-month-step-${step + 1}`);
  }

  if (!dateMatches(await dateShown(page), target)) throw new Error(`Instagram did not select ${target.day} ${target.monthShort} ${target.year} in the displayed calendar. Nothing was scheduled.`);
  await igShot(page, "03-date-set");
}

export interface ReelScheduleVerdict {
  ok: boolean;
  problems: string[];
  reading: { dateText: string | null; timeText: string | null };
}

/** Read the Date and Time back and judge them against the target. */
export async function readReelSchedule(page: Page): Promise<{ dateText: string | null; timeText: string | null }> {
  return { dateText: await dateShown(page), timeText: await timeValue(page) };
}

export function judgeReelSchedule(reading: { dateText: string | null; timeText: string | null }, target: ReelTarget): ReelScheduleVerdict {
  const problems: string[] = [];
  if (!dateMatches(reading.dateText, target)) {
    problems.push(`The schedule's date reads back as ${reading.dateText ? `"${reading.dateText}"` : "nothing"}, not ${target.day} ${target.monthShort} ${target.year}.`);
  }
  if (parseClock(reading.timeText) !== target.minutes) {
    problems.push(`The schedule's time reads back as ${reading.timeText ? `"${reading.timeText}"` : "nothing"}, not ${target.timeText12}.`);
  }
  return { ok: problems.length === 0, problems, reading };
}

/* ------------------------------------------------------- the final button -- */

const BTN = "data-rr-ig-btn";

/** Find a dialog button whose whole text is `label`, tag it, and say whether it is enabled. */
async function findButton(page: Page, label: string): Promise<{ found: boolean; enabled: boolean }> {
  return page
    .evaluate(
      ({ mark, want }) => {
        for (const stale of document.querySelectorAll(`[${mark}]`)) stale.removeAttribute(mark);
        const buttons = [...document.querySelectorAll('div[role="dialog"] [role="button"], div[role="dialog"] button')];
        const re = new RegExp(`^\\s*${want}\\s*$`, "i");
        const hit = buttons.find((b) => b.getClientRects().length > 0 && getComputedStyle(b).visibility !== "hidden" && re.test((b as HTMLElement).innerText || b.textContent || ""));
        if (!hit) return { found: false, enabled: false };
        hit.setAttribute(mark, "1");
        const disabled = hit.getAttribute("aria-disabled") === "true" || (hit as HTMLButtonElement).disabled === true;
        return { found: true, enabled: !disabled };
      },
      { mark: BTN, want: label },
    )
    .catch(() => ({ found: false, enabled: false }));
}

/** Whether the top-right button now reads "Schedule" (not "Share"). */
export async function scheduleButtonReady(page: Page): Promise<boolean> {
  const s = await findButton(page, "Schedule");
  return s.found && s.enabled;
}

/** Press Schedule. Throws, without pressing, when the button is not there or not enabled. Never presses Share. */
export async function pressSchedule(page: Page, log: PublishLog): Promise<void> {
  const deadline = Date.now() + 60_000;
  let state = await findButton(page, "Schedule");
  while (!(state.found && state.enabled) && Date.now() < deadline) {
    await page.waitForTimeout(1500);
    state = await findButton(page, "Schedule");
  }
  if (!state.found) {
    throw new Error('The "Schedule" button is not on the page, so nothing was scheduled. The reel is filled in in the open window.');
  }
  if (!state.enabled) {
    throw new Error('Instagram kept the "Schedule" button disabled, so nothing was scheduled. The reel is filled in in the open window.');
  }
  log("Pressing Schedule");
  await humanClick(page, `[${BTN}="1"]`);
}

export { igShot };
