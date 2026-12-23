// Emails the board about new sponsor reservations through the Lovable Gmail connector.
// Until Gmail is connected it answers {notified:false}; unsent reservations go out on the next call.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.78.0";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const oneLine = (s: unknown) => String(s ?? "").replace(/[\r\n]+/g, " ").trim();
const b64 = (s: string) => { let out = ""; for (const b of new TextEncoder().encode(s)) out += String.fromCharCode(b); return btoa(out); };
const header = (s: string) => { // RFC 2047, short chunks so no encoded word passes 75 characters
  const parts: string[] = []; let cur = "";
  for (const ch of oneLine(s)) { if (new TextEncoder().encode(cur + ch).length > 42) { parts.push(cur); cur = ch; } else cur += ch; }
  parts.push(cur); return parts.map((p) => `=?UTF-8?B?${b64(p)}?=`).join("\r\n ");
};

async function send(to: string, replyTo: string, subject: string, text: string): Promise<boolean> {
  const lovable = Deno.env.get("LOVABLE_API_KEY"), gmail = Deno.env.get("GOOGLE_MAIL_API_KEY");
  if (!lovable || !gmail) return false;
  const mime = [`To: ${oneLine(to)}`, `Reply-To: ${oneLine(replyTo)}`, `Subject: ${header(subject)}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", (b64(text).match(/.{1,76}/g) ?? []).join("\r\n")].join("\r\n");
  const res = await fetch("https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages/send", {
    method: "POST", signal: AbortSignal.timeout(9000),
    headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": gmail, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: b64(mime).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }),
  });
  if (!res.ok) console.error("gmail", res.status, (await res.text()).slice(0, 300));
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  try {
    const { id } = await req.json().catch(() => ({}));
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: to } = await db.from("sponsor_settings").select("value").eq("key", "board_email").single();
    const { data: rows, error } = await db.from("sponsor_bookings").select("*, sponsor_slots(slot_date, event_key)").is("notified_at", null).neq("status", "cancelled").order("created_at", { ascending: false }).limit(10);
    if (error || !to) throw error ?? new Error("no board email");
    let notified = false;
    for (const b of rows ?? []) {
      // Claim the row first so two calls at once cannot send the same email twice.
      const stamp = new Date().toISOString();
      const { data: mine } = await db.from("sponsor_bookings").update({ notified_at: stamp }).eq("id", b.id).is("notified_at", null).select("id");
      if (!mine?.length) continue;
      const what = { practice: "Practice sponsor", bronze: "Bronze", silver: "Silver", gold: "Gold" }[b.package as string];
      const event = { saint_sava: "Saint Sava concert", folklorama: "Folklorama" }[b.sponsor_slots.event_key as string];
      const amount = `$${b.amount_cents / 100}`, date = b.sponsor_slots.slot_date;
      const text = ["A new sponsor has reserved a date.", "", `Sponsor: ${b.display_name}`, `Package: ${what}, ${amount}`, `Date: ${date}${event ? ` (${event})` : ""}`, `Contact: ${b.contact_name}`, `Email: ${b.email}`, `Phone: ${b.phone ?? "not given"}`, `Message: ${b.message ?? "none"}`, "", "Next step: contact them to collect the donation. Then confirm it on the private sponsor board page (use the board link you were given).", "Reply to this email to write to the sponsor."].join("\n");
      const ok = await send(to.value, b.email, `New sponsor: ${b.display_name}, ${what} ${amount}, ${date}`, text).catch((e) => { console.error(e); return false; });
      if (!ok) { await db.from("sponsor_bookings").update({ notified_at: null }).eq("id", b.id); break; }
      if (b.id === id) notified = true;
    }
    if (!notified && id) { const { data: one } = await db.from("sponsor_bookings").select("notified_at").eq("id", id).maybeSingle(); notified = !!one?.notified_at; }
    return reply({ notified });
  } catch (e) { console.error(e); return reply({ notified: false }); }
});
