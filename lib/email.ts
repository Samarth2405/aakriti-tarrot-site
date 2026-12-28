import type { Booking } from "./bookings";
import { SITE, formatDateLabel, formatSlot } from "./config";

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export interface EmailDependencies {
  fetchFn?: typeof fetch;
  apiKey?: string;
  toEmail?: string;
  fromEmail?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Send Aakriti an email notification via Resend whenever a new booking is saved.
 * Fails softly so a temporary mail error never blocks or loses a confirmed slot.
 */
export async function sendBookingNotificationEmail(
  booking: Booking,
  deps: EmailDependencies = {}
): Promise<EmailSendResult> {
  const apiKey = (deps.apiKey ?? process.env.RESEND_API_KEY ?? "").trim();
  const toEmail = (deps.toEmail ?? process.env.AAKRITI_EMAIL ?? "").trim();
  const fromEmail = (
    deps.fromEmail ??
    process.env.RESEND_FROM_EMAIL ??
    "Tarot by Aakriti <onboarding@resend.dev>"
  ).trim();

  if (!apiKey || !toEmail) {
    return { sent: false, skipped: true };
  }

  const whenLabel = `${formatDateLabel(booking.date)} at ${formatSlot(booking.slotTime)} ${SITE.timezoneLabel}`;
  const subject = `New Booking ${booking.reference} — ${booking.readingName} (${whenLabel})`;

  const questionText = booking.question.trim() || "Not provided";
  const questionHtml = booking.question.trim()
    ? escapeHtml(booking.question).replaceAll("\n", "<br />")
    : '<span style="color:#c2a9b8; font-style:italic;">Not provided</span>';

  const text = [
    `New booking on ${SITE.name}`,
    "",
    `Reference: ${booking.reference}`,
    `Reading: ${booking.readingName} (₹${booking.priceInr})`,
    `When: ${whenLabel}`,
    "",
    `Client: ${booking.name}`,
    `Contact: ${booking.contact}`,
    `Date of Birth: ${booking.dob ?? "Not provided"}`,
    "",
    "Question / focus:",
    questionText,
  ].join("\n");

  const html = `
    <div style="font-family: Georgia, serif; background:#1b0d22; color:#fbf2e4; padding:28px; border-radius:16px; max-width:560px; margin:0 auto; border:1px solid #dfaf56;">
      <p style="margin:0 0 6px; font-family:sans-serif; font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:#f4d284;">Tarot by Aakriti</p>
      <h2 style="margin:0 0 18px; font-size:26px; color:#fbf2e4;">New Booking: ${escapeHtml(booking.reference)}</h2>
      <table style="width:100%; border-collapse:collapse; font-family:sans-serif; font-size:14px; color:#ebd8c1;">
        <tr><td style="padding:8px 0; color:#c2a9b8; width:130px;">Reading</td><td style="padding:8px 0;"><strong>${escapeHtml(booking.readingName)}</strong> (&#8377;${booking.priceInr})</td></tr>
        <tr><td style="padding:8px 0; color:#c2a9b8;">When</td><td style="padding:8px 0;"><strong>${escapeHtml(whenLabel)}</strong></td></tr>
        <tr><td style="padding:8px 0; color:#c2a9b8;">Client</td><td style="padding:8px 0;">${escapeHtml(booking.name)}</td></tr>
        <tr><td style="padding:8px 0; color:#c2a9b8;">Contact</td><td style="padding:8px 0;">${escapeHtml(booking.contact)}</td></tr>
        <tr><td style="padding:8px 0; color:#c2a9b8;">Date of Birth</td><td style="padding:8px 0;">${escapeHtml(booking.dob ?? "Not provided")}</td></tr>
      </table>
      <div style="margin-top:16px; padding:14px; background:#120816; border:1px solid rgba(223,175,86,0.35); border-radius:10px; font-family:sans-serif; font-size:14px; line-height:1.5; color:#fbf2e4;">
        <div style="font-size:11px; letter-spacing:0.12em; text-transform:uppercase; color:#c2a9b8; margin-bottom:6px;">Question / focus</div>
        <div>${questionHtml}</div>
      </div>
    </div>
  `.trim();

  const fetchImpl = deps.fetchFn ?? fetch;

  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return { sent: false, error: `Resend HTTP ${res.status}${detail ? `: ${detail}` : ""}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Unknown email error",
    };
  }
}
