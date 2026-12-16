/**
 * NXT-03 Personal V4.5 HTML captures @ 390×844.
 */
const puppeteer = require('/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/node_modules/puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME =
  process.env.CHROME_PATH ||
  '/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/browsers/chrome/linux-159.0.8154.59/chrome-linux64/chrome';
const HTML = '/mnt/Coding/momentra/momentra screens/personal/Momentra_Personal_Unified_V4_5.html';
const OUT = path.join(__dirname, '..', 'visual', 'html');
const NAV_TIMEOUT = 45000;
const SETTLE_MS = 800;

const targets = [
  { id: '01_pulse', eval: "try { go('Pulse'); } catch(e) {}" },
  { id: '02_moments', eval: "try { go('Moments'); } catch(e) {}" },
  { id: '03_add', eval: "try { go('Add'); } catch(e) {}" },
  { id: '04_life', eval: "try { go('Life'); } catch(e) {}" },
  { id: '05_memory', eval: "try { go('Memory'); } catch(e) {}" },
  { id: '06_expense', eval: "try { go('Add'); entry('Expense'); } catch(e) {}" },
  { id: '07_nested_category', eval: "try { go('Add'); entry('Expense'); if (typeof picker34==='function') picker34('cat'); else if (typeof chooseTax==='function') chooseTax(); } catch(e) {}" },
  { id: '08_add_account', eval: "try { go('Add'); entry('Add account'); } catch(e) {}" },
  { id: '09_workout', eval: "try { go('Add'); entry('Workout'); } catch(e) {}" },
  { id: '10_mood', eval: "try { go('Add'); entry('Mood'); } catch(e) {}" },
  { id: '11_mymoney', eval: "try { myMoney(); } catch(e) {}" },
  { id: '12_activity', eval: "try { activity(); } catch(e) {}" },
  { id: '13_story', eval: "try { go('Memory'); if (typeof story==='function') story(); } catch(e) {}" },
  { id: '14_new_moment', eval: "try { go('Moments'); if (typeof newMoment==='function') newMoment(); } catch(e) {}" },
];

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const results = [];
  for (const t of targets) {
    const out = path.join(OUT, `${t.id}_390x844.png`);
    try {
      await page.goto('file://' + HTML, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await page.addStyleTag({
        content: `*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }`,
      });
      await Promise.race([
        page.evaluate(t.eval),
        new Promise((_, rej) => setTimeout(() => rej(new Error('eval_timeout')), 8000)),
      ]).catch((e) => console.warn('eval', t.id, e.message));
      await new Promise((r) => setTimeout(r, SETTLE_MS));
      await page.screenshot({ path: out, fullPage: false });
      results.push({ id: t.id, ok: true, out, bytes: fs.statSync(out).size, eval: t.eval });
      console.log('OK', t.id);
    } catch (e) {
      results.push({ id: t.id, ok: false, reason: String(e.message || e) });
      console.error('FAIL', t.id, e.message);
    }
  }
  fs.writeFileSync(path.join(OUT, 'capture_manifest.json'), JSON.stringify({ viewport: '390x844', html: HTML, results }, null, 2));
  await browser.close();
})();
