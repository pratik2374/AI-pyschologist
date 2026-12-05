// Weekly reflection notice email. Deliberately contains none of the reflection: the
// letter is about the user's mental health and inboxes are often shared or synced, so
// it is read only inside the app (docs/design/2026-12-05-encryption-and-crisis-remediation.md).

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

/**
 * @param {{ name: string, weekOf: Date, link: string, supportLine: string, emergencyNumber: string }} input
 * @returns {{ subject: string, html: string }}
 */
const buildReportNoticeEmail = ({ name, weekOf, link, supportLine, emergencyNumber }) => {
    const weekLabel = weekOf.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

    return {
        subject: 'Your weekly reflection from Dr. Aria is ready',
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:40px 16px;background:#f7f5f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#2c332e">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
    <p style="margin:0 0 16px;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#8a9386">Dr. Aria · week of ${escapeHtml(weekLabel)}</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.6">Hi ${escapeHtml(name)}, your weekly reflection is ready.</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6">To keep it private, we don't put it in email. You can read it in the app:</p>
    <p style="margin:0 0 28px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#3a423c;color:#f7f5f0;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:15px">Read your reflection</a></p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:#8a9386">You get this because you turned on weekly reflections. You can turn them off on your profile at any time.
      Dr. Aria is an AI companion, not a doctor or therapist. If you need help now: ${escapeHtml(supportLine)}, or ${escapeHtml(emergencyNumber)} in an emergency.</p>
  </div>
</body>
</html>`
    };
};

module.exports = { buildReportNoticeEmail };
