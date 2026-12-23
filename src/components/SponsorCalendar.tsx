import { Check, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { COLOR, PackageId, Slot, words } from "@/lib/sponsorship";

interface Props {
  slots: Slot[]; pkg: PackageId | null; selectedId: string | null; month: string;
  onMonth: (m: string) => void; onPick: (s: Slot) => void; w: ReturnType<typeof words>;
}
const pad = (n: number) => String(n).padStart(2, "0");
const shift = (m: string, by: number) => {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

const SponsorCalendar = ({ slots, pkg, selectedId, month, onMonth, onPick, w: L }: Props) => {
  const { w } = L;
  const months = [...new Set(slots.map((s) => s.date.slice(0, 7)))].sort();
  const [y, m] = month.split("-").map(Number);
  const lead = L.dow(`${month}-01`);
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const byDate = new Map(slots.map((s) => [s.date, s]));
  const inMonth = slots.filter((s) => s.date.startsWith(month));
  const fits = (s: Slot) => s.bookable && (!pkg || (pkg === "practice") === (s.kind === "practice"));

  const slotBox = (s: Slot, wide: boolean) => {
    const event = s.kind === "event";
    const can = fits(s);
    const mine = s.id === selectedId;
    const title = event ? w(s.event_key!) : w("practice");
    const state = mine ? w("selected") : s.sponsors.length && !event ? (s.sponsors[0].status === "confirmed" ? w("confirmed") : w("taken")) : s.bookable ? w("open") : s.sponsors.length ? "" : w("closed");
    const tone = mine
      ? "border-[#0C4076] bg-[#0C4076] text-white"
      : event ? "border-[#C6363C] bg-[#FDF1F1] text-[#22263F]"
      : s.sponsors.length ? "border-[#D1D7E0] bg-[#F5F7F9] text-[#22263F]"
      : s.bookable ? "border-dashed border-[#0C4076] bg-white text-[#0C4076]" : "border-transparent bg-[#F5F7F9] text-[#5B6472]";
    const body = (
      <>
        <span className="flex items-center justify-between gap-1 text-xs font-semibold">
          <span className="flex min-w-0 items-center gap-1">{event && <Star className="h-3.5 w-3.5 shrink-0" aria-hidden />}<span className="break-words">{title}</span></span>
          {wide && s.start && <span className="shrink-0 font-normal opacity-80">{L.time(s.start, s.end!)}</span>}
        </span>
        {s.sponsors.map((p, i) => (
          <span key={i} className="mt-1 block break-words text-sm font-bold leading-tight" style={{ color: mine ? undefined : COLOR[p.package] }}>
            {p.name}{event && <span className="font-normal"> · {L.pkg(p.package)}</span>}
          </span>
        ))}
        {state && <span className="mt-1 flex items-center gap-1 text-xs">{(mine || state === w("confirmed")) && <Check className="h-3 w-3" aria-hidden />}{state}</span>}
      </>
    );
    const cls = `flex h-full w-full flex-col justify-start rounded-md border p-2 text-left transition-colors ${tone}`;
    return can ? (
      <button type="button" onClick={() => onPick(s)} aria-pressed={mine} aria-label={`${L.date(s.date)}, ${title}, ${state}`}
        className={`${cls} cursor-pointer hover:border-solid hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C4076] ${mine ? "" : "hover:bg-[#EAF1FA]"}`}>{body}</button>
    ) : <div className={`${cls} ${pkg && s.bookable ? "opacity-45" : ""}`}>{body}</div>;
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" aria-label={w("prev")} disabled={month <= months[0]} onClick={() => onMonth(shift(month, -1))} className="rounded-md border p-3 text-[#0C4076] hover:bg-[#EAF1FA] disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>
        <h3 className="text-xl font-bold text-[#0C4076] md:text-2xl" aria-live="polite">{L.month(y, m - 1)}</h3>
        <button type="button" aria-label={w("nextMonth")} disabled={month >= months[months.length - 1]} onClick={() => onMonth(shift(month, 1))} className="rounded-md border p-3 text-[#0C4076] hover:bg-[#EAF1FA] disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
      </div>

      <div className="hidden md:block">
        <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-semibold uppercase tracking-wider text-[#5B6472]">{L.weekdays.map((d) => <div key={d}>{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            const s = d ? byDate.get(`${month}-${pad(d)}`) : undefined;
            return (
              <div key={i} data-date={d ? `${month}-${pad(d)}` : undefined} className={`flex min-h-[104px] min-w-0 flex-col rounded-md p-1 ${d ? "border border-[#E6E9EE]" : ""}`}>
                {d && <span className="px-1 text-xs text-[#5B6472]">{d}</span>}
                {s && <div className="flex-1">{slotBox(s, false)}</div>}
              </div>
            );
          })}
        </div>
      </div>

      <ul className="space-y-2 md:hidden">
        {inMonth.length === 0 && <li className="rounded-md bg-[#F5F7F9] p-4 text-sm">{w("noDates")}</li>}
        {inMonth.map((s) => (
          <li key={s.id} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3">
            <div className="pt-2 text-center leading-none"><div className="text-xs text-[#5B6472]">{L.weekdays[L.dow(s.date)]}</div><div className="mt-1 text-2xl font-bold text-[#0C4076]">{Number(s.date.slice(8))}</div></div>
            {slotBox(s, true)}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#3F4A5A]">
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded border border-dashed border-[#0C4076]" />{w("open")}</span>
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded border border-[#D1D7E0] bg-[#F5F7F9]" />{w("taken")}</span>
        <span className="flex items-center gap-2"><Star className="h-4 w-4 text-[#C6363C]" />{w("event")}</span>
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded bg-[#0C4076]" />{w("selected")}</span>
      </div>
    </div>
  );
};
export default SponsorCalendar;
