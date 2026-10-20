// scripts/cdp_test_suite.js - Automated CDP Verification Suite for Multi-Layer Analytics Agent
import fs from 'fs';
import path from 'path';

const ARTIFACTS_DIR = 'C:\\Users\\ELCOT\\.gemini\\antigravity-ide\\brain\\35a1f9fa-b4b5-4eb4-b852-49e874092ee7';

async function run() {
  console.log('Connecting to Chrome DevTools Protocol at http://127.0.0.1:9222...');
  const targetsRes = await fetch('http://127.0.0.1:9222/json/list');
  const targets = await targetsRes.json();
  const pageTarget = targets.find(t => t.type === 'page');

  if (!pageTarget) {
    throw new Error('No page target found: ' + JSON.stringify(targets));
  }

  console.log('Connecting to target:', pageTarget.id, pageTarget.url);
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

  let idCounter = 1;
  const pendingRequests = new Map();
  const consoleErrors = [];

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pendingRequests.has(msg.id)) {
      const { resolve, reject } = pendingRequests.get(msg.id);
      pendingRequests.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      if (msg.params.type === 'error') {
        const text = msg.params.args.map(a => a.value || a.description || '').join(' ');
        // Filter out benign favicon 404 if any
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text);
        }
      }
    } else if (msg.method === 'Log.entryAdded') {
      if (msg.params.entry.level === 'error') {
        const text = msg.params.entry.text || '';
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text);
        }
      }
    }
  };

  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = idCounter++;
      pendingRequests.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evalCode(fnBody) {
    const wrapped = `(() => { ${fnBody} })()`;
    const res = await send('Runtime.evaluate', {
      expression: wrapped,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      console.warn('Evaluation exception:', res.exceptionDetails);
    }
    return res.result ? res.result.value : undefined;
  }

  async function saveScreenshot(filename) {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    const buffer = Buffer.from(res.data, 'base64');
    const dest = path.join(ARTIFACTS_DIR, filename);
    fs.writeFileSync(dest, buffer);
    console.log(`[SCREENSHOT] Saved: ${filename}`);
    return dest;
  }

  // Enable necessary domains
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  console.log('Navigating to http://localhost:5173/ai-intelligence...');
  await send('Page.navigate', { url: 'http://localhost:5173/ai-intelligence' });
  await new Promise(r => setTimeout(r, 2000));

  // Helper to test prompt in Demo Mode
  await evalCode(`
    localStorage.setItem('areos_demo_mode', 'true');
    if (window.AIIntelligencePageInstance) {
      window.AIIntelligencePageInstance.loadConversations();
    }
  `);

  async function runPromptTest(testNum, testName, promptText, screenshotName) {
    console.log(`\n========================================`);
    console.log(`RUNNING TEST ${testNum}: "${promptText}"`);
    console.log(`========================================`);

    // Start fresh chat
    await evalCode(`
      const p = window.AIIntelligencePageInstance;
      if (p) p.startNewChat();
    `);
    await new Promise(r => setTimeout(r, 500));

    // Send prompt
    await evalCode(`
      const p = window.AIIntelligencePageInstance;
      if (p) p.handleSendPrompt(${JSON.stringify(promptText)});
    `);

    // Poll until isReplying is false
    for (let i = 0; i < 180; i++) {
      await new Promise(r => setTimeout(r, 200));
      const isReplying = await evalCode(`return Boolean(window.AIIntelligencePageInstance?.isReplying);`);
      if (!isReplying) break;
    }
    await new Promise(r => setTimeout(r, 600));

    // Get last assistant message
    const msgData = await evalCode(`
      const c = window.AIIntelligencePageInstance?.getActiveConversation();
      const msgs = c?.messages || [];
      const last = msgs[msgs.length - 1];
      return {
        content: last ? last.content : '',
        pipeline: last ? last.pipeline : null,
        followups: last ? last.followups : []
      };
    `);

    console.log(`[TEST ${testNum} RESULT] Pipeline:`, JSON.stringify(msgData.pipeline));
    console.log(`[TEST ${testNum} CONTENT SAMPLE]:\n`, (msgData.content || '').slice(0, 320) + '...\n');

    await saveScreenshot(screenshotName);
    return msgData;
  }

  // 1. "hi" -> No tools, friendly greeting
  const res1 = await runPromptTest(1, 'Greeting', 'hi', 'test1_greeting_hi.png');

  // 2. "what is the price of NVDA and BTC right now?" -> Live quotes with timestamp
  const res2 = await runPromptTest(2, 'Live Quotes', 'what is the price of NVDA and BTC right now?', 'test2_live_quotes.png');

  // 3. "forecast NVDA for the next 14 days" -> LSTM, confidence intervals, baseline MAE
  const res3 = await runPromptTest(3, 'LSTM Forecast', 'forecast NVDA for the next 14 days', 'test3_forecast_nvda.png');

  // 4. "how risky is my portfolio?" -> Sharpe, Volatility, Beta, VaR 95%, CVaR
  const res4 = await runPromptTest(4, 'Risk Metrics', 'how risky is my portfolio?', 'test4_portfolio_risk.png');

  // 5. "rebalance my portfolio to keep tech under 30%" -> Mean-Variance SLSQP optimizer trades
  const res5 = await runPromptTest(5, 'Rebalance Optimizer', 'rebalance my portfolio to keep tech under 30%', 'test5_rebalance_optimizer.png');

  // 6. "what is the news sentiment on AAPL?" -> Sentiment score, headlines
  const res6 = await runPromptTest(6, 'News Sentiment', 'what is the news sentiment on AAPL?', 'test6_news_sentiment.png');

  // 7. "simulate a 15% market crash" -> Stress test drawdown
  const res7 = await runPromptTest(7, 'Stress Test', 'simulate a 15% market crash', 'test7_stress_test.png');

  // 8. Test Insights Tab with Analytics Lab
  console.log(`\n========================================`);
  console.log(`TEST 8: Insights View & Analytics Lab`);
  console.log(`========================================`);
  await evalCode(`
    const tabInsights = document.getElementById('tabSegmentInsights');
    if (tabInsights) tabInsights.click();
  `);
  await new Promise(r => setTimeout(r, 600));
  await saveScreenshot('test8_insights_analytics_lab.png');

  // Console error check
  console.log('\n========================================');
  console.log('BROWSER CONSOLE ERROR CHECK');
  console.log('========================================');
  console.log('Total Console Errors:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    consoleErrors.forEach((err, i) => console.log(`  [Error ${i + 1}]`, err));
  } else {
    console.log('PASS: Zero console errors detected.');
  }

  ws.close();
  console.log('\nCDP VERIFICATION SUITE COMPLETE.');
}

run().catch(err => {
  console.error('CDP test suite error:', err);
  process.exit(1);
});
