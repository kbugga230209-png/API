import { useMemo } from "react";
import type { ContributionDay } from "../data/github";

interface Day {
  date: string;
  count: number;
  inRange: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function level(count: number): number {
  if (count <= 0) return 0;
  if (count <= 5) return 1;
  if (count <= 14) return 2;
  return 3;
}

function longDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Weeks run Sunday → Saturday, like GitHub's own graph. Starts at the first active day's week. */
function buildWeeks(days: ContributionDay[]): { weeks: Day[][]; first: string; last: string } {
  if (days.length === 0) return { weeks: [], first: "", last: "" };
  const counts = new Map(days.map((d) => [d.date, d.count]));
  const first = days[0].date;
  const last = days[days.length - 1].date;

  const start = new Date(`${first}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  const end = new Date(`${last}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));

  const weeks: Day[][] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const week: Day[] = [];
    for (let i = 0; i < 7; i++) {
      const date = iso(cursor);
      week.push({ date, count: counts.get(date) ?? 0, inRange: date >= first && date <= last });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return { weeks, first, last };
}

export function ContributionCalendar({ days, total, activeDays }: { days: ContributionDay[]; total: number; activeDays: number }) {
  const { weeks, first, last } = useMemo(() => buildWeeks(days), [days]);

  // One label per week, but only where a new month begins inside that week — and only for
  // months that actually contain an active day (trailing padding weeks stay unlabelled).
  const monthLabels = weeks.map((week) => {
    const firstOfMonth = week.find((d) => d.date.endsWith("-01") && d.inRange);
    if (!firstOfMonth) return "";
    const d = new Date(`${firstOfMonth.date}T00:00:00Z`);
    return MONTHS[d.getUTCMonth()];
  });

  const summary = `Contribution calendar from ${longDate(first)} to ${longDate(last)}: ${total} contributions across ${activeDays} active days.`;

  return (
    <div className="cal">
      <p className="sr-only">{summary}</p>
      <div className="cal__scroll">
        <div
          className="cal__months"
          aria-hidden="true"
          style={{ gridTemplateColumns: `var(--cal-label-col) repeat(${weeks.length}, minmax(0, 1fr))` }}
        >
          <span className="cal__corner" />
          {monthLabels.map((label, i) => (
            <span key={i} className={i === weeks.length - 1 ? "cal__month cal__month--end" : "cal__month"}>
              {label}
            </span>
          ))}
        </div>
        <div className="cal__body">
          <div className="cal__weekdays" aria-hidden="true">
            {WEEKDAYS.map((d, i) => (
              <span key={d} className={i % 2 === 1 ? "cal__weekday" : "cal__weekday cal__weekday--blank"}>
                {i % 2 === 1 ? d : ""}
              </span>
            ))}
          </div>
          <div className="cal__grid" aria-hidden="true">
            {weeks.map((week, wi) =>
              week.map((day, di) => (
                <span
                  key={day.date}
                  className={`cal__cell cal__cell--l${level(day.count)}${day.inRange ? "" : " cal__cell--out"}`}
                  title={day.count > 0 ? `${day.count} contribution${day.count === 1 ? "" : "s"} on ${longDate(day.date)}` : undefined}
                  // Weeks flow as columns: 7 rows per column.
                  style={{ gridColumn: wi + 1, gridRow: di + 1 }}
                />
              )),
            )}
          </div>
        </div>
      </div>
      <ul className="sr-only">
        {days.map((d) => (
          <li key={d.date}>
            {longDate(d.date)}: {d.count} contribution{d.count === 1 ? "" : "s"}
          </li>
        ))}
      </ul>
      <div className="cal__legend" aria-hidden="true">
        <span>Less</span>
        <span className="cal__cell cal__cell--l0" />
        <span className="cal__cell cal__cell--l1" />
        <span className="cal__cell cal__cell--l2" />
        <span className="cal__cell cal__cell--l3" />
        <span>More</span>
      </div>
    </div>
  );
}
