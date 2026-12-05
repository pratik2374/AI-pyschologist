// Email sent to a user's trusted contact — only when the user taps "Let them know"
// during an imminent-risk moment. Deliberately contains nothing the user said.

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

/**
 * @param {{ userName: string, contactName?: string|null, helplines: Array<{name: string, number: string}>, emergencyNumber: string }} input
 * @returns {{ subject: string, html: string }}
 */
const trustedContactEmail = ({ userName, contactName, helplines, emergencyNumber }) => {
    const user = escapeHtml(userName);
    const greeting = contactName ? `Hi ${escapeHtml(contactName)},` : 'Hi,';
    const lines = helplines.map(h => `<li>${escapeHtml(h.name)}: <strong>${escapeHtml(h.number)}</strong></li>`).join('');

    return {
        subject: `${userName} asked us to reach out to you`,
        html: `<div style="font-family:sans-serif;line-height:1.6;color:#2C332E">
  <p>${greeting}</p>
  <p>${user} asked us to let you know that they are going through a very difficult time right now and could use your support.</p>
  <p>Please reach out to them directly as soon as you can — a call or being there in person can matter a lot.
     If you think they may be in immediate danger, call <strong>${escapeHtml(emergencyNumber)}</strong>.</p>
  <p>Free, confidential support is available around the clock:</p>
  <ul>${lines}</ul>
  <p style="font-size:12px;color:#6B7567">This message was sent at ${user}'s request from Dr. Aria, a mental-wellbeing app.
     It contains nothing from their conversations.</p>
</div>`
    };
};

module.exports = { trustedContactEmail };
