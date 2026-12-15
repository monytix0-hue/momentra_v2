/**
 * NXT-01.1 HTML reference captures @ 390×844.
 * Bounded timeouts; CSS animation freeze; records failures without hanging.
 */
const fs = require('fs');
const path = require('path');
const puppeteer = require(
  path.join(
    '/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/node_modules/puppeteer-core',
  ),
);

const CHROME =
  process.env.CHROME_PATH ||
  '/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/browsers/chrome/linux-159.0.8154.59/chrome-linux64/chrome';
const OUT = path.join(__dirname, '..', 'visual', 'html');
const ROOT = '/mnt/Coding/momentra/momentra screens';
const NAV_TIMEOUT = 45000;
const SETTLE_MS = 900;

const targets = [
  { id: '01_splash', file: 'complete/Momentra_Global_App_States_V1_4_Complete.html', note: 'Global splash/welcome authority' },
  { id: '02_onboarding', file: 'complete/Momentra_Global_App_States_V1_4_Complete.html', note: 'Global onboarding authority' },
  { id: '03_context_switcher', file: 'complete/Momentra_Master_Unified_V1_7_Complete.html', note: 'Master chrome switcher' },
  { id: '04_personal_pulse', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Personal V4.5 Pulse', click: null, eval: "if (typeof go==='function') { try { go('Pulse'); } catch(e) {} } if (typeof render==='function') { try { page='Pulse'; render(); } catch(e) {} }" },
  { id: '05_group_pulse', file: 'group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html', note: 'Group/Community' },
  { id: '06_business_pulse', file: 'momentra business screens/momentra_business_unified_v6.html', note: 'Business V6' },
  { id: '07_quick_add_hub', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Personal Add hub', eval: "if (typeof go==='function') { try { go('Add'); } catch(e) {} } if (typeof render==='function') { try { page='Add'; render(); } catch(e) {} }" },
  { id: '08_expense_qa', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Expense QA attempt', eval: "try { if (typeof entry==='function') entry('Expense'); else if (typeof go==='function') go('Add'); } catch(e) {}" },
  { id: '09_nested_sheet', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Sheet/nested state if openable', eval: "try { if (typeof entry==='function') entry('Expense'); } catch(e) {}" },
  { id: '10_activity', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Activity', eval: "try { if (typeof activity==='function') activity(); else if (typeof go==='function') go('Life'); } catch(e) {}" },
  { id: '11_memory', file: 'personal/Momentra_Personal_Unified_V4_5.html', note: 'Memory', eval: "try { if (typeof go==='function') go('Memory'); if (typeof render==='function') { page='Memory'; render(); } } catch(e) {}" },
  { id: '12_empty', file: 'complete/Momentra_Global_App_States_V1_4_Complete.html', note: 'Empty/global states' },
];

fs.mkdirSync(OUT, { recursive: true });

async function freezeMotion(page) {
  await page.addStyleTag({
    content: `*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }`,
  });
}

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
    const file = path.join(ROOT, t.file);
    const out = path.join(OUT, `${t.id}_390x844.png`);
    if (!fs.existsSync(file)) {
      results.push({ id: t.id, ok: false, reason: 'missing_file', file: t.file });
      console.error('MISSING', t.id);
      continue;
    }
    try {
      await page.goto('file://' + file, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await freezeMotion(page);
      if (t.eval) {
        await Promise.race([
          page.evaluate(t.eval),
          new Promise((_, rej) => setTimeout(() => rej(new Error('eval_timeout')), 8000)),
        ]).catch((e) => console.warn('eval', t.id, e.message));
      }
      await new Promise((r) => setTimeout(r, SETTLE_MS));
      await page.screenshot({ path: out, fullPage: false });
      results.push({ id: t.id, ok: true, out, bytes: fs.statSync(out).size, note: t.note });
      console.log('OK', t.id);
    } catch (e) {
      results.push({ id: t.id, ok: false, reason: String(e.message || e), note: t.note });
      console.error('FAIL', t.id, e.message);
    }
  }

  fs.writeFileSync(path.join(OUT, 'capture_manifest.json'), JSON.stringify({ chrome: CHROME, viewport: '390x844', results }, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(JSON.stringify({ ok: results.length - failed.length, fail: failed.length }, null, 2));
  process.exit(failed.length ? 2 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
