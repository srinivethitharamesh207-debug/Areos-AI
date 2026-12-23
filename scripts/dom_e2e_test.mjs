// scripts/dom_e2e_test.mjs - Automated Live Chrome DOM & Network E2E Test (Zero Fallbacks)
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.TEST_CLIENT_URL || 'http://localhost:5173';

async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--ignore-certificate-errors']
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const apiFailures = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('favicon.ico')) {
      consoleErrors.push(msg.text());
    }
  });
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 400) {
      apiFailures.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Settings Page - Verify Gemini + MongoDB Atlas + Kaggle counts in DOM
  console.log('1. Checking /settings DOM...');
  await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.getElementById('mongoStatusText')?.innerText.includes('CONNECTED (MONGODB ATLAS)'),
    { timeout: 12000 }
  );
  const mongoStatus = await page.locator('#mongoStatusText').innerText();
  const mongoCounts = await page.locator('#mongoCountsText').innerText();
  const proxyStatus = await page.locator('#proxyConnectionStatus').innerText();
  assert.ok(mongoStatus.includes('CONNECTED (MONGODB ATLAS)'), `Unexpected mongoStatus: ${mongoStatus}`);
  assert.ok(mongoCounts.includes('Kaggle datasets: 4'), `Unexpected mongoCounts: ${mongoCounts}`);
  assert.ok(proxyStatus.includes('CONNECTED TO GEMINI'), `Unexpected proxyStatus: ${proxyStatus}`);
  console.log('   /settings verified:', { mongoStatus, mongoCounts, proxyStatus: proxyStatus.replace(/\s+/g, ' ').trim() });

  // 2. Overview Page
  console.log('2. Checking / (Overview) DOM...');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => (document.getElementById('overviewPortfolioVal')?.innerText || '').includes('$'),
    { timeout: 12000 }
  );
  const overviewVal = await page.locator('#overviewPortfolioVal').innerText();
  const overviewRisk = await page.locator('#overviewRiskVal').innerText();
  assert.ok(overviewVal.startsWith('$') && !overviewVal.includes('--'), `Invalid overview portfolio val: ${overviewVal}`);
  console.log('   / verified:', { overviewVal, overviewRisk });

  // 3. Markets Page
  console.log('3. Checking /markets DOM...');
  await page.goto(`${BASE_URL}/markets`, { waitUntil: 'networkidle' });
  await page.locator('.market-index-chip[data-id="NIFTY"]').click();
  await page.waitForTimeout(300);
  const marketBody = await page.locator('#pageContent').innerText();
  const hasNvdaRow = (await page.locator('.market-mover-row[data-symbol="NVDA"]').count()) > 0;
  assert.ok(marketBody.includes('NIFTY') && (marketBody.includes('NVIDIA') || hasNvdaRow), 'Markets page missing expected symbols');
  console.log('   /markets verified.');

  // 4. Portfolio & SciPy SLSQP Optimizer
  console.log('4. Checking /portfolio & SLSQP optimizer DOM...');
  await page.goto(`${BASE_URL}/portfolio`, { waitUntil: 'networkidle' });
  await page.locator('#btnRebalance').click();
  await page.fill('#optMaxTech', '45');
  await page.fill('#optMaxSingle', '50');
  await page.locator('#btnRunOptimizer').click();
  await page.waitForFunction(
    () => (document.getElementById('solverStatusBadge')?.innerText || '').includes('SLSQP Optimal'),
    { timeout: 12000 }
  );
  const solverBadge = await page.locator('#solverStatusBadge').innerText();
  assert.ok(solverBadge.includes('SLSQP Optimal'), `Unexpected solverBadge: ${solverBadge}`);
  console.log('   /portfolio verified:', solverBadge.replace(/\s+/g, ' ').trim());

  // 5. Analytics Page (FastAPI Multi-Asset Risk)
  console.log('5. Checking /analytics DOM...');
  await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => {
      const vol = document.getElementById('metricVolatility')?.innerText || '';
      const hhi = document.getElementById('hhiValue10k')?.innerText || '';
      return vol.includes('%') && hhi.length > 0 && hhi !== '--';
    },
    { timeout: 12000 }
  );
  const metricVol = await page.locator('#metricVolatility').innerText();
  const metricSharpe = await page.locator('#metricSharpe').innerText();
  const hhiVal = await page.locator('#hhiValue10k').innerText();
  console.log('   /analytics verified:', { metricVol, metricSharpe, hhiVal });

  // 6. Startups (MongoDB + ML Diligence Modal) & Watchlist (MongoDB + Yahoo Quotes) Pages
  console.log('6. Checking /startups and /watchlist DOM...');
  await page.goto(`${BASE_URL}/startups`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => (document.querySelectorAll('.startup-item-row').length >= 12),
    { timeout: 12000 }
  );
  await page.locator('.startup-item-row[data-symbol="NQ"]').click();
  await page.waitForFunction(
    () => (document.getElementById('memoBody')?.innerText || '').includes('RUNWAY'),
    { timeout: 12000 }
  );
  await page.locator('#btnCloseMemoModal').click();

  await page.goto(`${BASE_URL}/watchlist`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => (document.querySelectorAll('.watchlist-item-row').length >= 5),
    { timeout: 12000 }
  );
  console.log('   /startups and /watchlist verified.');

  // 7. AI Intelligence 3-Column JARVIS Command HUD & Dual-Mode live chat
  console.log('7. Checking /ai-intelligence 3-column JARVIS HUD & Dual-Mode live chat DOM...');
  await page.goto(`${BASE_URL}/ai-intelligence`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => (document.getElementById('hudOpsStripText')?.innerText || '').includes('VENTURE DEALS'),
    { timeout: 12000 }
  );
  const hasJarvisOrb = (await page.locator('[data-jarvis-state]').count()) > 0;
  assert.ok(hasJarvisOrb, 'JarvisCore orb must render on /ai-intelligence welcome view');
  assert.ok((await page.locator('#jarvisLeftRail').count()) === 1, 'Left mission log rail must render');
  assert.ok((await page.locator('#jarvisRightRail').count()) === 1, 'Right subsystems rail must render');
  assert.ok((await page.locator('#btnVoiceCapsule').count()) === 1, 'Voice capsule button must render');
  assert.ok((await page.locator('#btnToggleVoiceReply').count()) === 1, 'Voice reply toggle must render');
  await page.screenshot({ path: 'C:/Users/srini/.gemini/antigravity/brain/3e49439d-35be-49ff-99b8-f85ecce3f8de/jarvis_hud_v2.png' });

  // 7a. Non-financial general question (no forced finance pivot)
  await page.fill('#aiPromptInput', 'What is the time complexity of binary search? Answer in one sentence.');
  await page.locator('#aiPromptInput').press('Enter');
  await page.waitForFunction(
    () => {
      const txt = document.getElementById('aiScrollArea')?.innerText || '';
      return /log/i.test(txt) && txt.length > 80;
    },
    { timeout: 25000 }
  );

  // 7b. Live financial quote question
  await page.fill('#aiPromptInput', 'Briefly summarize NVDA live quote in one sentence.');
  await page.locator('#aiPromptInput').press('Enter');
  await page.waitForFunction(
    () => {
      const txt = document.getElementById('aiScrollArea')?.innerText || '';
      return txt.includes('NVDA') && /\$?\d{2,4}/.test(txt) && txt.length > 180;
    },
    { timeout: 25000 }
  );
  const chatText = await page.locator('#aiScrollArea').innerText();
  assert.ok(
    !chatText.includes('Cloud Key Notice') &&
    !chatText.includes('Demo Simulation Mode') &&
    !chatText.includes('Gemini cloud inference error') &&
    !chatText.includes('is offline'),
    `Chat did not complete cleanly with live Gemini: ${chatText.slice(-300)}`
  );
  console.log('   /ai-intelligence verified (Amber-Gold HUD + dual-mode Gemini + live NVDA tool call, no fallback notice).');

  assert.equal(consoleErrors.length, 0, `Console errors detected: ${JSON.stringify(consoleErrors)}`);
  assert.equal(apiFailures.length, 0, `API failures detected: ${JSON.stringify(apiFailures)}`);

  await context.close();
  await browser.close();
  console.log('\nALL 8 ROUTES & LIVE DOM CHECKS PASSED WITH 0 CONSOLE ERRORS AND 0 API FAILURES!');
}

main().catch((err) => {
  console.error('\nDOM E2E FAILED:', err);
  process.exit(1);
});
