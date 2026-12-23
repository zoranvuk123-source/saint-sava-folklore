import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, Check, Mail, Plus } from "lucide-react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SponsorCalendar from "@/components/SponsorCalendar";
import { useLanguage } from "@/contexts/LanguageContext";
import { BOARD_EMAIL, book, BookingResult, COLOR, fetchCalendar, notifyBoard, PackageId, PRICE, Slot, Word, words } from "@/lib/sponsorship";
import stagePhoto from "@/assets/sponsor-on-stage.jpg";
import hallPhoto from "@/assets/sponsor-folklorama-hall.jpg";

const EMPTY = { displayName: "", contactName: "", email: "", phone: "", message: "", website: "" };
type Done = Extract<BookingResult, { ok: true }> & { notified: boolean; mail: string };
const field = "mt-1 w-full rounded-md border border-[#C5CCD6] bg-white px-3 py-3 text-base text-[#22263F] focus:outline-none focus:ring-2 focus:ring-[#0C4076]";

const Sponsorships = () => {
  const { language } = useLanguage();
  const L = useMemo(() => words(language), [language]);
  const { w } = L;
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pkg, setPkg] = useState<PackageId | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [month, setMonth] = useState("2027-01");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<Word | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const flow = useRef<HTMLDivElement>(null);
  const packages = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchCalendar();
      setSlots(data); setFailed(false);
      return data;
    } catch { setFailed(true); return null; }
  }, []);
  useEffect(() => {
    load().then((d) => { const first = d?.find((s) => s.bookable); if (first) setMonth(first.date.slice(0, 7)); });
  }, [load]);

  const slot = slots?.find((s) => s.id === slotId) ?? null;
  const go = (r: React.RefObject<HTMLElement>) =>
    setTimeout(() => r.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
  const matches = (p: PackageId, s: Slot) => (p === "practice") === (s.kind === "practice");

  const choosePackage = (p: PackageId) => {
    setPkg(p); setDone(null); setError(null);
    if (slot && !matches(p, slot)) setSlotId(null);
    go(flow);
  };
  const pickSlot = (s: Slot) => {
    setSlotId(s.id); setDone(null); setError(null); setMonth(s.date.slice(0, 7));
    if (s.kind === "practice") setPkg("practice");
    if (s.kind === "event" && (!pkg || pkg === "practice")) { setPkg(null); go(packages); } else go(flow);
  };
  const openFor = pkg ? slots?.filter((s) => s.bookable && matches(pkg, s)) ?? [] : [];
  const slotName = (s: Slot) => (s.kind === "event" ? w(s.event_key!) : w("practice"));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pkg || !slot || busy) return;
    if (form.displayName.trim().length < 2) return setError("err_name");
    if (form.contactName.trim().length < 2) return setError("err_contact");
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(form.email.trim())) return setError("err_email");
    setBusy(true); setError(null);
    try {
      const r = await book({ ...form, package: pkg, slotId: slot.id, language });
      if (r.ok === false) {
        setError(({ taken: "err_taken", limit: "err_limit", name: "err_name", contact: "err_contact", email: "err_email" } as Record<string, Word>)[r.error] ?? "err_other");
        if (r.error === "taken") { setSlotId(null); await load(); }
        return;
      }
      const lines = [`Package: ${words("en").pkg(r.package)} ($${r.amount})`, `Date: ${words("en").date(r.date)}`, `Sponsor: ${r.name}`, `Contact: ${form.contactName}`, `Email: ${form.email}`, form.phone && `Phone: ${form.phone}`, form.message && `Message: ${form.message}`].filter(Boolean).join("\n");
      const mail = `mailto:${BOARD_EMAIL}?subject=${encodeURIComponent(`New sponsor: ${r.name}, ${r.date}`)}&body=${encodeURIComponent(lines)}`;
      const [notified] = await Promise.all([notifyBoard(r.id), load()]);
      setDone({ ...r, notified, mail }); setMonth(r.date.slice(0, 7)); setForm(EMPTY); setPkg(null); setSlotId(null); go(flow);
    } catch { setError("err_other"); } finally { setBusy(false); }
  };

  const card = (p: PackageId) => {
    const on = pkg === p;
    return (
      <button key={p} type="button" aria-pressed={on} onClick={() => choosePackage(p)} style={{ borderTopColor: COLOR[p] }}
        className={`flex h-full w-full flex-col border-t-[6px] bg-[#F5F7F9] p-5 text-left transition-shadow hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C4076] ${on ? "shadow-lg ring-2 ring-[#0C4076]" : ""}`}>
        {p !== "practice" && <span className="text-xs font-bold uppercase tracking-[.14em]" style={{ color: COLOR[p] }}>{w(p as Word)}</span>}
        <span className="mt-1 text-4xl font-extrabold tracking-tight text-[#0C4076]">{L.money(PRICE[p])}</span>
        <span className="mb-3 text-sm text-[#3F4A5A]">{p === "practice" ? w("perPractice") : w("perEvent")}</span>
        <span className="flex flex-col gap-2 text-sm text-[#1A1A1A]">
          {L.benefits(p).map((b) => (
            <span key={b.text} className={`grid grid-cols-[18px_minmax(0,1fr)] gap-1 ${b.plus ? "font-semibold text-[#0C4076]" : ""}`}>
              {b.plus ? <Plus className="mt-0.5 h-4 w-4" aria-hidden /> : <Check className="mt-0.5 h-4 w-4 text-[#C6363C]" aria-hidden />}{b.text}
            </span>
          ))}
        </span>
        {p === "practice" && <span className="mt-4 text-sm italic text-[#3F4A5A]">{w("ideal")}</span>}
        <span className="mt-auto pt-5"><span className={`flex items-center justify-center gap-2 rounded-md border-2 border-[#0C4076] px-3 py-2.5 text-sm font-bold ${on ? "bg-[#0C4076] text-white" : "bg-white text-[#0C4076]"}`}>{on && <Check className="h-4 w-4" aria-hidden />}{on ? w("chosen") : w("choose")}</span></span>
      </button>
    );
  };
  const step = (n: number, text: string) => (
    <h2 className="flex items-center gap-3 text-2xl font-bold text-[#0C4076]"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0C4076] text-base text-white">{n}</span>{text}</h2>
  );
  const kick = "text-xs font-bold uppercase tracking-[.12em] text-[#C6363C]";
  const named = slots?.flatMap((s) => s.sponsors.map((p) => ({ ...p, s }))) ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#22263F]">
      <Header />
      <main className="container mx-auto max-w-6xl flex-1 px-4 pb-16 pt-10 md:px-8">
        <p className={kick}>{w("kicker")}</p>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight text-[#0C4076] md:text-6xl">{w("h1")}</h1>
        <p className="mt-3 max-w-2xl text-lg italic leading-relaxed">{w("intro")}</p>
        <button type="button" onClick={() => go(calendar)} className="mt-4 inline-flex items-center gap-2 py-2 font-semibold text-[#0C4076] underline underline-offset-4"><CalendarCheck className="h-5 w-5" aria-hidden />{w("jump")}</button>
        <div className="mt-6 grid gap-3 sm:grid-cols-[1.15fr_1fr]">
          {([[stagePhoto, "photo1", "center 20%"], [hallPhoto, "photo2", "center 30%"]] as const).map(([src, k, pos]) => (
            <figure key={k}><img src={src} alt={w(k)} className="h-48 w-full object-cover md:h-64" style={{ objectPosition: pos }} /><figcaption className="mt-1 text-sm text-[#3F4A5A]">{w(k)}</figcaption></figure>
          ))}
        </div>

        <section ref={packages} className="mt-12 scroll-mt-24">
          {step(1, w("step1"))}
          {slot && !pkg && <p className="mt-3 rounded-md bg-[#EAF1FA] p-3 font-semibold text-[#0C4076]">{slotName(slot)} · {L.date(slot.date)}</p>}
          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_3fr]">
            <div className="flex flex-col gap-3"><p className={kick}>{w("practiceHead")}</p><div className="flex-1">{card("practice")}</div></div>
            <div className="flex flex-col gap-3">
              <p className={kick}>{w("eventHead")}<span className="mt-1 block text-sm font-normal normal-case tracking-normal text-[#3F4A5A]">{w("eventSub")}</span></p>
              <div className="grid flex-1 gap-4 sm:grid-cols-3">{(["bronze", "silver", "gold"] as PackageId[]).map(card)}</div>
            </div>
          </div>
        </section>

        <section ref={flow} className="mt-12 scroll-mt-24">
          {done ? (
            <div role="status" className="border-l-[6px] border-[#0C4076] bg-[#EAF1FA] p-6 md:p-8">
              <h2 className="flex items-center gap-3 text-2xl font-bold text-[#0C4076]"><Check className="h-7 w-7 shrink-0" aria-hidden />{w("thanks")}</h2>
              <p className="mt-3 text-lg"><b>{done.name}</b> · {L.pkg(done.package)} · {L.money(done.amount)}<br />{L.date(done.date)}</p>
              <p className="mt-3">{done.notified ? w("notified") : w("saved")}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {!done.notified && <a href={done.mail} className="inline-flex items-center gap-2 rounded-md bg-[#C6363C] px-5 py-3 font-bold text-white"><Mail className="h-5 w-5" aria-hidden />{w("mailBoard")}</a>}
                <button type="button" onClick={() => go(calendar)} className="rounded-md border-2 border-[#0C4076] bg-white px-5 py-3 font-bold text-[#0C4076]">{w("seeCal")}</button>
                <button type="button" onClick={() => { setDone(null); go(packages); }} className="px-3 py-3 font-semibold text-[#0C4076] underline underline-offset-4">{w("another")}</button>
              </div>
            </div>
          ) : (
            <>
              {step(2, w("step2"))}
              {!pkg ? <p className="mt-3 text-[#3F4A5A]">{w("step2wait")}</p> : slot ? (
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-lg"><b>{L.date(slot.date)}</b><span>{slotName(slot)}{slot.start && `, ${L.time(slot.start, slot.end!)}`}</span><button type="button" onClick={() => { setSlotId(null); go(calendar); }} className="py-2 font-semibold text-[#0C4076] underline underline-offset-4">{w("change")}</button></p>
              ) : openFor.length === 0 && slots ? <p className="mt-3">{w("noneOpen")}</p> : (
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="button" disabled={!openFor.length} onClick={() => pickSlot(openFor[0])} className="rounded-md bg-[#0C4076] px-5 py-3 font-bold text-white hover:bg-[#0a3560] disabled:opacity-40">{w("next")}</button>
                  <button type="button" onClick={() => { if (openFor[0]) setMonth(openFor[0].date.slice(0, 7)); go(calendar); }} className="rounded-md border-2 border-[#0C4076] px-5 py-3 font-bold text-[#0C4076] hover:bg-[#EAF1FA]">{w("pick")}</button>
                </div>
              )}
              {error === "err_taken" && !slot && <p role="alert" className="mt-4 rounded-md bg-[#FDF1F1] p-3 font-semibold text-[#A3262C]">{w("err_taken")}</p>}
              {pkg && slot && (
                <form onSubmit={submit} noValidate className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
                  <div>
                    {step(3, w("step3"))}
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <label className="font-semibold sm:col-span-2">{w("name")}<input required maxLength={60} autoComplete="organization" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className={field} /><span className="mt-1 block text-sm font-normal text-[#3F4A5A]">{w("nameHint")}</span></label>
                      <label className="font-semibold">{w("contact")}<input required maxLength={80} autoComplete="name" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className={field} /></label>
                      <label className="font-semibold">{w("email")}<input required type="email" maxLength={200} autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={field} /></label>
                      <label className="font-semibold">{w("phone")}<input type="tel" maxLength={40} autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={field} /></label>
                      <label className="font-semibold sm:col-span-2">{w("message")}<textarea rows={3} maxLength={500} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={field} /></label>
                      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="absolute -left-[9999px] h-0 w-0" />
                    </div>
                  </div>
                  <aside className="h-fit border-t-[6px] bg-[#F5F7F9] p-5" style={{ borderTopColor: COLOR[pkg] }}>
                    <p className={kick}>{w("summary")}</p>
                    <p className="mt-2 text-xl font-bold text-[#0C4076]">{L.pkg(pkg)}</p>
                    <p className="text-4xl font-extrabold text-[#0C4076]">{L.money(PRICE[pkg])}</p>
                    <p className="mt-2">{slotName(slot)}<br />{L.date(slot.date)}</p>
                    {error && <p role="alert" className="mt-4 rounded-md bg-[#FDF1F1] p-3 text-sm font-semibold text-[#A3262C]">{w(error)}</p>}
                    <button type="submit" disabled={busy} className="mt-5 w-full rounded-md bg-[#C6363C] px-5 py-4 text-lg font-bold text-white hover:bg-[#ad2d33] disabled:opacity-60">{busy ? w("sending") : w("submit")}</button>
                    <p className="mt-3 text-sm text-[#3F4A5A]">{w("noPay")}</p>
                  </aside>
                </form>
              )}
            </>
          )}
        </section>

        <section id="sponsor-calendar" ref={calendar} className="mt-14 scroll-mt-24 border-t pt-10">
          <h2 className="text-3xl font-bold text-[#0C4076]">{w("calTitle")}</h2>
          <p className="mb-6 mt-1 text-[#3F4A5A]">{w("calSub")}</p>
          {slots ? <SponsorCalendar slots={slots} pkg={pkg} selectedId={slotId} month={month} onMonth={setMonth} onPick={pickSlot} w={L} /> : <p className="rounded-md bg-[#F5F7F9] p-6">{failed ? w("loadFail") : w("loading")}</p>}
          {slots && (
            <div className="mt-10">
              <h3 className="text-xl font-bold text-[#0C4076]">{w("ourSponsors")}</h3>
              {named.length === 0 ? <p className="mt-2 text-[#3F4A5A]">{w("beFirst")}</p> : (
                <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">{named.map((n, i) => <li key={i} className="border-b py-3"><b>{n.name}</b><span className="block text-sm text-[#3F4A5A]">{L.pkg(n.package)} · {n.s.kind === "event" ? `${slotName(n.s)}, ` : ""}{L.date(n.s.date)}</span></li>)}</ul>
              )}
            </div>
          )}
        </section>

        <section className="mt-14 grid gap-4 bg-[#0C4076] p-6 text-white md:grid-cols-[220px_minmax(0,1fr)] md:items-center md:p-8">
          <h2 className="text-2xl font-extrabold">{w("ctaTitle")}</h2>
          <div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#F2A7AE]">{w("ctaKick")}</p><a href={`mailto:${BOARD_EMAIL}`} className="break-all text-xl font-bold underline-offset-4 hover:underline md:text-2xl">{BOARD_EMAIL}</a><p className="mt-1 text-sm">{w("ctaText")}</p></div>
        </section>
      </main>
      <Footer />
    </div>
  );
};
export default Sponsorships;
