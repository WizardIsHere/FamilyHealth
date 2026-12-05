// Pluggable mailer. Dev: logs the message. Prod: set MAIL_WEBHOOK_URL to an HTTP
// endpoint (e.g. a transactional-email relay) that accepts {to, subject, text}.
export async function sendEmail(to: string, subject: string, text: string) {
  const url = process.env.MAIL_WEBHOOK_URL;
  if (!url) {
    console.log(`[mail:dev] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`mail webhook failed: ${res.status}`);
}
