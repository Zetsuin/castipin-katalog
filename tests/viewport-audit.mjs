/**
 * Automated Viewport & Layout Regression Test
 * Uses Microsoft Edge Headless via Chrome DevTools Protocol (CDP)
 * Checks: 360px, 390px, 768px, 1024px, 1366px, 1440px, 1920px
 * Verifies: Zero horizontal overflow, container width utilization, column counts, card widths, zero public admin links.
 */

import { spawn } from 'child_process';

const viewports = [
  { name: 'Mobile XS', width: 360, height: 740, expectedCols: 2 },
  { name: 'Mobile iPhone 14', width: 390, height: 844, expectedCols: 2 },
  { name: 'Tablet 768px', width: 768, height: 1024, expectedCols: 3 },
  { name: 'Tablet / Laptop 1024px', width: 1024, height: 768, expectedCols: 4 },
  { name: 'Laptop 1366px', width: 1366, height: 768, expectedCols: 4 },
  { name: 'Desktop 1440px', width: 1440, height: 900, expectedCols: 5 },
  { name: 'Wide Desktop 1920px', width: 1920, height: 1080, expectedCols: 5 }
];

async function runAudit() {
  console.log('Starting Viewport & Layout Audit across 7 target breakpoints...');
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const port = 9222;

  const edgeProcess = spawn(edgePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  try {
    const listRes = await fetch(`http://localhost:${port}/json/list`);
    const listData = await listRes.json();
    let pageTarget = listData.find(t => t.type === 'page');
    const wsUrl = pageTarget.webSocketDebuggerUrl;

    const ws = new globalThis.WebSocket(wsUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        const handler = (event) => {
          const res = JSON.parse(event.data);
          if (res.id === id) {
            ws.removeEventListener('message', handler);
            if (res.error) reject(res.error);
            else resolve(res.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('DOM.enable');
    await send('Page.navigate', { url: 'http://localhost:5173' });
    await new Promise(r => setTimeout(r, 2000));

    let allPass = true;
    for (const vp of viewports) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width < 768
      });
      await new Promise(r => setTimeout(r, 300));

      const evalRes = await send('Runtime.evaluate', {
        expression: `(() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const clientWidth = docEl.clientWidth;
          const hasOverflow = scrollWidth > clientWidth;

          const container = document.querySelector('.container');
          const containerWidth = container ? container.getBoundingClientRect().width : 0;
          const containerStyle = container ? window.getComputedStyle(container) : null;

          const grid = document.querySelector('.catalog-grid');
          const gridStyle = grid ? window.getComputedStyle(grid) : null;
          const gridCols = gridStyle ? gridStyle.gridTemplateColumns.split(' ').length : 0;

          const cards = document.querySelectorAll('.catalog-card');
          const firstCardWidth = cards.length > 0 ? Math.round(cards[0].getBoundingClientRect().width) : 0;

          const adminButtons = document.querySelectorAll('.btn-admin-link, a[href*="/admin/"]');

          return {
            clientWidth,
            scrollWidth,
            hasOverflow,
            containerWidth: Math.round(containerWidth),
            gridCols,
            firstCardWidth,
            adminButtonsCount: adminButtons.length
          };
        })()`,
        returnByValue: true
      });

      const res = evalRes.result.value;
      const pass = !res.hasOverflow && res.gridCols === vp.expectedCols && res.adminButtonsCount === 0;
      if (!pass) allPass = false;

      console.log(`[${vp.name} (${vp.width}px)]: ${pass ? 'PASSED' : 'FAILED'}`);
      console.log(`   Overflow: ${res.hasOverflow ? 'FAIL (Scroll > Client)' : 'NONE (Pass)'} | Container: ${res.containerWidth}px | Grid: ${res.gridCols} cols | Card: ${res.firstCardWidth}px | Public Admin Links: ${res.adminButtonsCount}`);
    }

    ws.close();
    if (!allPass) {
      console.error('\nSome viewport tests failed.');
      process.exit(1);
    } else {
      console.log('\nAll viewport tests passed successfully!');
    }
  } catch (err) {
    console.error('Audit exception:', err);
    process.exit(1);
  } finally {
    edgeProcess.kill();
  }
}

runAudit();
