const test   = require('node:test');
const assert = require('node:assert/strict');
const { buildReportNoticeEmail } = require('../../utils/reportEmailTemplate');

const notice = (overrides = {}) => buildReportNoticeEmail({
    name: 'Meera',
    weekOf: new Date(Date.UTC(2026, 11, 6)),
    link: 'https://app.example/dashboard',
    supportLine: 'Tele-MANAS: 14416 (free, 24/7)',
    emergencyNumber: '112',
    ...overrides
});

test('the notice links to the app and carries no reflection content', () => {
    const { subject, html } = notice();
    assert.match(subject, /ready/);
    assert.ok(html.includes('https://app.example/dashboard'));
    assert.match(html, /we don't put it in email/);
    assert.ok(!/<p[^>]*>\s*(I noticed|This week you)/i.test(html));
});

test('names are escaped', () => {
    assert.ok(notice({ name: '<script>x</script>' }).html.includes('&lt;script&gt;'));
});

test('support line and emergency number come from the caller (verified helplines)', () => {
    const { html } = notice();
    assert.ok(html.includes('Tele-MANAS: 14416') && html.includes('112'));
});
