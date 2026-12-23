import { supabase } from "@/integrations/supabase/client";

export type PackageId = "practice" | "bronze" | "silver" | "gold";
export type Lang = "sr-latin" | "sr-cyrillic" | "en";
export interface Sponsor { name: string; package: PackageId; status: "pending" | "confirmed" }
export interface Slot {
  id: string; date: string; kind: "practice" | "event"; event_key: "saint_sava" | "folklorama" | null;
  start: string | null; end: string | null; bookable: boolean; sponsors: Sponsor[];
}
export interface BookingInput {
  package: PackageId; slotId: string; displayName: string; contactName: string;
  email: string; phone: string; message: string; language: Lang; website: string;
}
export type BookingResult =
  | { ok: true; id: string; slot_id: string; date: string; package: PackageId; amount: number; name: string }
  | { ok: false; error: string };

export const BOARD_EMAIL = "saintsavaoplenac@gmail.com";
export const PRICE: Record<PackageId, number> = { practice: 200, bronze: 500, silver: 1000, gold: 2000 };
export const COLOR: Record<PackageId, string> = { practice: "#0C4076", bronze: "#6B7380", silver: "#2F63D6", gold: "#C6363C" };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = async (fn: string, args: Record<string, unknown> = {}): Promise<any> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data;
};

export const fetchCalendar = (): Promise<Slot[]> => rpc("get_sponsor_calendar");

export const book = (b: BookingInput): Promise<BookingResult> =>
  rpc("book_sponsorship", {
    p_package: b.package, p_display_name: b.displayName, p_contact_name: b.contactName, p_email: b.email,
    p_slot_id: b.slotId, p_phone: b.phone, p_message: b.message, p_language: b.language, p_website: b.website,
  });

/** True only when the email service accepted the message to the board. */
export const notifyBoard = async (id: string): Promise<boolean> => {
  try {
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), 12000));
    const res = await Promise.race([supabase.functions.invoke("notify-sponsor-board", { body: { id } }), timeout]);
    return !!res && !res.error && res.data?.notified === true;
  } catch {
    return false;
  }
};

export const boardCall = (key: string, action = "list", id?: string, value?: boolean) =>
  rpc("sponsor_board", { p_key: key, p_action: action, p_id: id ?? null, p_value: value ?? null });

/* ---------- words ---------- */

const PAIRS: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m",
  н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š",
};
export const toLatin = (s: string) =>
  s.replace(/[\u0400-\u04FF]/g, (ch) => {
    const low = ch.toLowerCase();
    const out = PAIRS[low] ?? ch;
    return ch === low ? out : out.charAt(0).toUpperCase() + out.slice(1);
  });

const W = {
  title: ["Sponsors", "Спонзори"],
  kicker: ["Sponsorship opportunities · Season 2026–27", "Могућности спонзорства · Сезона 2026–27"],
  h1: ["Put your name in the circle.", "Уђите у наше коло."],
  intro: ["Every rehearsal and every stage needs support. Sponsors keep costumes mended, the hall open and the music playing for our young dancers.", "Свака проба и сваки наступ траже подршку. Спонзори помажу да ношње буду сређене, сала отворена и музика свира за наше младе играче."],
  photo1: ["On stage.", "На бини."],
  photo2: ["Folklorama at our church hall.", "Фолклорама у нашој црквеној сали."],
  jump: ["See the sponsor calendar", "Погледајте календар спонзора"],
  step1: ["Choose a sponsorship", "Изаберите спонзорство"],
  practiceHead: ["Practice sponsor", "Спонзор пробе"],
  eventHead: ["Main event sponsorships", "Спонзорство главних догађаја"],
  eventSub: ["Folklorama at our church hall (May) and the Saint Sava concert (January)", "Фолклорама у нашој црквеној сали (мај) и концерт за Светог Саву (јануар)"],
  perPractice: ["per practice session", "по проби"],
  perEvent: ["per event", "по догађају"],
  ideal: ["Ideal for local shops, trades and family businesses.", "Идеално за локалне радње, мајсторе и породичне фирме."],
  choose: ["Choose", "Изаберите"],
  chosen: ["Chosen", "Изабрано"],
  step2: ["Choose a date", "Изаберите датум"],
  step2wait: ["Choose a sponsorship above first, or click any open date on the calendar.", "Прво изаберите спонзорство, или кликните на слободан датум у календару."],
  next: ["Give me the next open date", "Дајте ми први слободан датум"],
  pick: ["Pick a date on the calendar", "Изаберите датум у календару"],
  noneOpen: ["No dates are open for this package right now. Please write to us.", "Тренутно нема слободних датума за овај пакет. Пишите нам."],
  change: ["Change", "Промените"],
  step3: ["Your details", "Ваши подаци"],
  name: ["Name or company to display", "Име или фирма за приказ"],
  nameHint: ["This name will appear on our public sponsor calendar.", "Ово име ће бити приказано у нашем јавном календару спонзора."],
  contact: ["Contact person", "Контакт особа"],
  email: ["Email", "Имејл"],
  phone: ["Phone (optional)", "Телефон (није обавезно)"],
  message: ["Message (optional)", "Порука (није обавезно)"],
  summary: ["Your sponsorship", "Ваше спонзорство"],
  noPay: ["No payment is taken here. A board member will contact you to arrange your donation.", "Овде се ништа не плаћа. Члан управе ће вам се јавити да договорите донацију."],
  submit: ["Reserve this date", "Резервишите овај датум"],
  sending: ["Reserving…", "Резервишемо…"],
  thanks: ["Thank you. Your date is reserved.", "Хвала вам. Ваш датум је резервисан."],
  notified: ["The board has been notified and will follow up to arrange your donation.", "Управа је обавештена и јавиће вам се да договорите донацију."],
  saved: ["Your reservation is saved. Please send the board a short email so they can follow up.", "Ваша резервација је сачувана. Пошаљите управи кратак имејл да би вам се јавили."],
  mailBoard: ["Email the board", "Пошаљите имејл управи"],
  another: ["Sponsor another date", "Спонзоришите још један датум"],
  seeCal: ["See your name on the calendar", "Погледајте своје име у календару"],
  calTitle: ["Sponsor calendar", "Календар спонзора"],
  calSub: ["Click an open date to sponsor it.", "Кликните на слободан датум да га спонзоришете."],
  open: ["Open", "Слободно"],
  taken: ["Reserved", "Резервисано"],
  confirmed: ["Confirmed", "Потврђено"],
  closed: ["Closed", "Затворено"],
  practice: ["Practice", "Проба"],
  event: ["Main event", "Главни догађај"],
  selected: ["Your choice", "Ваш избор"],
  noDates: ["No practices or events this month.", "Овог месеца нема проба ни догађаја."],
  prev: ["Previous month", "Претходни месец"],
  nextMonth: ["Next month", "Следећи месец"],
  ourSponsors: ["Our sponsors this season", "Наши спонзори ове сезоне"],
  beFirst: ["The first name on this calendar could be yours.", "Прво име у овом календару може бити ваше."],
  ctaTitle: ["Become a sponsor", "Постаните спонзор"],
  ctaKick: ["Interested? Write to us", "Заинтересовани? Пишите нам"],
  ctaText: ["Or speak to any board member. We will confirm your package, collect your logo and thank you on every channel listed.", "Или се обратите било ком члану управе. Потврдићемо пакет, узети ваш лого и захвалити вам на свим наведеним местима."],
  saint_sava: ["Saint Sava concert", "Концерт за Светог Саву"],
  folklorama: ["Folklorama", "Фолклорама"],
  bronze: ["Bronze", "Бронза"], silver: ["Silver", "Сребро"], gold: ["Gold", "Злато"],
  loadFail: ["The calendar could not load. Please refresh the page or write to us.", "Календар није могао да се учита. Освежите страницу или нам пишите."],
  loading: ["Loading the calendar…", "Учитавамо календар…"],
  err_taken: ["Someone just took that date. Please choose another. Your details are still here.", "Неко је управо заузео тај датум. Изаберите други. Ваши подаци су сачувани."],
  err_limit: ["That is a lot of reservations at once. Please write to us and we will set them up.", "То је много резервација одједном. Пишите нам и ми ћемо их уписати."],
  err_name: ["Please enter a name of 2 to 60 characters, without a web address.", "Унесите име од 2 до 60 знакова, без веб адресе."],
  err_contact: ["Please enter a contact person.", "Унесите контакт особу."],
  err_email: ["Please enter a valid email.", "Унесите исправан имејл."],
  err_other: ["Something went wrong and nothing was reserved. Please try again or write to us.", "Дошло је до грешке и ништа није резервисано. Покушајте поново или нам пишите."],
} as const;
export type Word = keyof typeof W;

const BENEFITS: Record<PackageId, [string, string, boolean?][]> = {
  practice: [["Thank-you post on our Instagram", "Захвалница на нашем Инстаграму"], ["Your sign or banner in the hall at that practice", "Ваш знак или банер у сали на тој проби"], ["Name announced to dancers and parents", "Име прочитано играчима и родитељима"]],
  bronze: [["Instagram thank-you post", "Захвалница на Инстаграму"], ["Logo on main event signage", "Лого на главним знаковима догађаја"]],
  silver: [["Instagram thank-you post", "Захвалница на Инстаграму"], ["Logo on main event signage", "Лого на главним знаковима догађаја"], ["Logo on event tickets", "Лого на улазницама", true], ["Logo on table signage", "Лого на столовима", true]],
  gold: [["Instagram feature post and story", "Инстаграм објава и прича"], ["Largest logo on main event signage", "Највећи лого на главним знаковима"], ["Logo on event tickets", "Лого на улазницама"], ["Logo on table signage", "Лого на столовима"], ["Logo and link on our website for the season", "Лого и линк на нашем сајту током сезоне", true], ["Thank-you from the stage", "Захвалница са бине", true]],
};
const MONTHS = [["January", "јануар"], ["February", "фебруар"], ["March", "март"], ["April", "април"], ["May", "мај"], ["June", "јун"], ["July", "јул"], ["August", "август"], ["September", "септембар"], ["October", "октобар"], ["November", "новембар"], ["December", "децембар"]];
const DAYS = [["Monday", "понедељак"], ["Tuesday", "уторак"], ["Wednesday", "среда"], ["Thursday", "четвртак"], ["Friday", "петак"], ["Saturday", "субота"], ["Sunday", "недеља"]];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const words = (lang: Lang) => {
  const say = (p: readonly [string, string, boolean?] | readonly string[]) =>
    lang === "en" ? (p[0] as string) : lang === "sr-cyrillic" ? (p[1] as string) : toLatin(p[1] as string);
  const w = (k: Word) => say(W[k]);
  const dow = (iso: string) => (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7;
  return {
    w,
    benefits: (p: PackageId) => BENEFITS[p].map((b) => ({ text: say(b), plus: !!b[2] })),
    money: (n: number) => "$" + n.toLocaleString("en-CA").replace(",", lang === "en" ? "," : "."),
    pkg: (p: PackageId) => (p === "practice" ? w("practiceHead") : w(p)),
    month: (y: number, m: number) => `${cap(say(MONTHS[m]))} ${y}${lang === "en" ? "" : "."}`,
    weekdays: DAYS.map((d) => cap(say(d)).slice(0, 3)),
    dow,
    time: (a: string, b: string) => {
      if (lang !== "en") return `${a}–${b}`;
      const f = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")}`; };
      return `${f(a)}–${f(b)} p.m.`;
    },
    date: (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number);
      const day = cap(say(DAYS[dow(iso)]));
      return lang === "en" ? `${day}, ${MONTHS[m - 1][0]} ${d}, ${y}` : `${day}, ${d}. ${say(MONTHS[m - 1])} ${y}.`;
    },
  };
};
