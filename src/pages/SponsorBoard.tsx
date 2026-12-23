import { FormEvent, useCallback, useEffect, useState } from "react";
import { boardCall, PackageId, words } from "@/lib/sponsorship";

interface Row { id: string; date: string; event_key: string | null; package: PackageId; amount_cents: number; display_name: string; contact_name: string; email: string; phone: string | null; message: string | null; status: "pending" | "confirmed" | "cancelled"; donation_received: boolean; notified_at: string | null }
interface Day { id: string; date: string; kind: string; event_key: string | null; is_open: boolean }
const L = words("en");
const STORE = "sponsorBoardKey";
const btn = "rounded-md border-2 border-[#0C4076] px-3 py-2 text-sm font-bold text-[#0C4076] hover:bg-[#EAF1FA] disabled:opacity-40";
const remember = (k: string | null) => { try { if (k) localStorage.setItem(STORE, k); else localStorage.removeItem(STORE); } catch { /* private mode */ } };

/** Board only. Opened with /sponsor-board#key=… */
const SponsorBoard = () => {
  const [key, setKey] = useState("");
  const [typed, setTyped] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [note, setNote] = useState("");
  const [ask, setAsk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (k: string, action = "list", id?: string, value?: boolean) => {
    setBusy(true); setNote("");
    try {
      const r = await boardCall(k, action, id, value);
      if (!r.ok) { remember(null); setKey(""); setRows(null); setNote("That board key is not right."); return; }
      remember(k); setKey(k); setRows(r.bookings); setDays(r.slots ?? []); setAsk(null);
    } catch { setNote("Could not reach the database. Please try again."); } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    document.title = "Sponsor board";
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    let k = new URLSearchParams(window.location.hash.slice(1)).get("key");
    if (k) window.history.replaceState(null, "", window.location.pathname);
    else { try { k = localStorage.getItem(STORE); } catch { /* private mode */ } }
    if (k) run(k);
    return () => meta.remove();
  }, [run]);

  const live = rows?.filter((r) => r.status !== "cancelled") ?? [];
  const sum = (l: Row[]) => L.money(l.reduce((a, r) => a + r.amount_cents / 100, 0));

  return (
    <main className="min-h-screen bg-white px-4 py-8 text-[#22263F] md:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-extrabold text-[#0C4076]">Sponsor board</h1>
        <p className="mt-1 text-[#3F4A5A]">Private page for the Sveti Sava Oplenac board. Contact details are not public.</p>
        {note && <p role="alert" className="mt-4 rounded-md bg-[#FDF1F1] p-3 font-semibold text-[#A3262C]">{note}</p>}
        {!rows ? (
          <form className="mt-6 flex max-w-md gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); run(typed.trim()); }}>
            <label className="flex-1 font-semibold">Board key<input type="password" value={typed} onChange={(e) => setTyped(e.target.value)} className="mt-1 w-full rounded-md border border-[#C5CCD6] px-3 py-3" /></label>
            <button className={`${btn} self-end py-3`} disabled={busy}>Open</button>
          </form>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[["Sponsors", String(live.length)], ["Pledged", sum(live)], ["Received", sum(live.filter((r) => r.donation_received))]].map(([a, b]) => <div key={a} className="border-t-[6px] border-[#0C4076] bg-[#F5F7F9] p-4"><div className="text-sm">{a}</div><div className="text-2xl font-extrabold text-[#0C4076] md:text-3xl">{b}</div></div>)}
            </div>
            <h2 className="mt-10 text-xl font-bold text-[#0C4076]">Reservations</h2>
            {rows.length === 0 && <p className="mt-2">No reservations yet.</p>}
            <ul className="mt-3 space-y-3">
              {rows.map((r) => (
                <li key={r.id} className={`rounded-md border p-4 ${r.status === "cancelled" ? "opacity-50" : ""}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-lg">{r.display_name}</b><span className="font-bold text-[#0C4076]">{L.pkg(r.package)} · {L.money(r.amount_cents / 100)}</span></div>
                  <p>{L.date(r.date)}{r.event_key && ` · ${L.w(r.event_key as "saint_sava")}`}</p>
                  <p className="mt-1 break-words text-sm">{r.contact_name} · <a className="underline" href={`mailto:${r.email}`}>{r.email}</a>{r.phone && <> · <a className="underline" href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>{r.phone}</a></>}</p>
                  {r.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm italic">{r.message}</p>}
                  <p className="mt-2 text-sm"><b>{{ pending: "Waiting for the board", confirmed: "Confirmed", cancelled: "Released" }[r.status]}</b> · Donation {r.donation_received ? "received" : "not received"} · Board email {r.notified_at ? "sent" : "not sent"}</p>
                  {r.status !== "cancelled" && (ask === r.id ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-[#FDF1F1] p-3"><span className="font-semibold">Release this date and remove {r.display_name} from the calendar?</span><button className={btn} disabled={busy} onClick={() => run(key, "cancel", r.id)}>Yes, release</button><button className={btn} onClick={() => setAsk(null)}>Keep</button></div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.status === "pending" && <button className={btn} disabled={busy} onClick={() => run(key, "confirm", r.id)}>Confirm</button>}
                      <button className={btn} disabled={busy} onClick={() => run(key, "donation", r.id, !r.donation_received)}>{r.donation_received ? "Mark not received" : "Donation received"}</button>
                      <button className={btn} disabled={busy} onClick={() => setAsk(r.id)}>Release date</button>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
            <h2 className="mt-10 text-xl font-bold text-[#0C4076]">Dates</h2>
            <p className="text-sm text-[#3F4A5A]">Close a date when there is no practice. Closed dates cannot be booked.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {days.map((d) => <li key={d.id} className="flex items-center justify-between gap-2 border-b py-2 text-sm"><span>{L.date(d.date)}{d.event_key && <b> · {L.w(d.event_key as "saint_sava")}</b>}</span><button className={btn} disabled={busy} aria-pressed={d.is_open} onClick={() => run(key, "slot_open", d.id, !d.is_open)}>{d.is_open ? "Open" : "Closed"}</button></li>)}
            </ul>
          </>
        )}
      </div>
    </main>
  );
};
export default SponsorBoard;
