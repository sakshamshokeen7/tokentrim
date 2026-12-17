/** Sends the report link by email through Resend's REST API. Off until a key and sender are set. */

export interface Mailer {
  sendReportLink(to: string, reportUrl: string): Promise<void>;
}

export function resendMailer(apiKey: string, from: string): Mailer {
  return {
    async sendReportLink(to, reportUrl) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "Your TokenTrim report",
          text: [
            "Here is the link to your TokenTrim report:",
            reportUrl,
            "",
            "It keeps the prices from the day you saved it. Run the calculator again any time for today's prices.",
          ].join("\n"),
          html: `<p>Here is the link to your TokenTrim report:</p><p><a href="${reportUrl}">${reportUrl}</a></p><p>It keeps the prices from the day you saved it. Run the calculator again any time for today's prices.</p>`,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });
      if (!res.ok) throw new Error(`Sending email failed: ${res.status} ${await res.text()}`);
    },
  };
}

/**
 * Needs RESEND_API_KEY and EMAIL_FROM. Without a verified domain, EMAIL_FROM can be Resend's test
 * sender (onboarding@resend.dev), which only delivers to the Resend account's own address; other
 * sends fail and the link is shown on screen instead. Without either variable, nothing is sent.
 */
export function getMailer(env: NodeJS.ProcessEnv = process.env): Mailer | null {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = env;
  return key && from ? resendMailer(key, from) : null;
}
