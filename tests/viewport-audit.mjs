/**
 * Automated Fluid Viewport & Layout Audit
 * Uses Microsoft Edge Headless via Chrome DevTools Protocol (CDP)
 * Checks across: Narrow (360px, 390px), Medium (768px, 1024px), Wide (1366px, 1440px), Ultrawide (1920px, 2560px)
 * Verifies: Intrinsic fluid grid, dynamic column adaptation, card proportions, zero horizontal overflow, zero public admin links.
 */

import { spawn } from 'child_process';

const viewports = [
  { name: 'Mobile XS', width: 360, height: 740, minExpectedCols: 2, maxExpectedCols: 2 },
  { name: 'Mobile iPhone 14', width: 390, height: 844, minExpectedCols: 2, maxExpectedCols: 2 },
  { name: 'Tablet 768px', width: 768, height: 1024, minExpectedCols: 3, maxExpectedCols: 4 },
  { name: 'Tablet / Laptop 1024px', width: 1024, height: 768, minExpectedCols: 3, maxExpectedCols: 4 },
  { name: 'Laptop 1366px', width: 1366, height: 768, minExpectedCols: 4, maxExpectedCols: 5 },
  { name: 'Desktop 1440px', width: 1440, height: 900, minExpectedCols: 4, maxExpectedCols: 5 },
  { name: 'Wide Desktop 1920px', width: 1920, height: 1080, minExpectedCols: 5, maxExpectedCols: 7 },
  { name: 'Ultrawide 2560px', width: 2560, height: 1440, minExpectedCols: 6, maxExpectedCols: 8 }
];

async function runAudit() {
  console.log('Starting Genuinely Fluid Layout Audit across 8 viewport spectrum targets (360px to 2560px)...');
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
      await new Promise(r => setTimeout(r, 400));

      const evalRes = await send('Runtime.evaluate', {
        expression: `(() => {
          const docEl = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const clientWidth = docEl.clientWidth;
          const hasOverflow = scrollWidth > clientWidth;

          const container = document.querySelector('.container');
          const containerWidth = container ? Math.round(container.getBoundingClientRect().width) : 0;
          const containerStyle = container ? window.getComputedStyle(container) : null;
          const paddingLeft = containerStyle ? containerStyle.paddingLeft : '0';
          const paddingRight = containerStyle ? containerStyle.paddingRight : '0';

          const grid = document.querySelector('.catalog-grid');
          const gridStyle = grid ? window.getComputedStyle(grid) : null;
          const gridCols = gridStyle ? gridStyle.gridTemplateColumns.split(' ').filter(c => c.trim().length > 0).length : 0;

          const cards = document.querySelectorAll('.catalog-card');
          const firstCardWidth = cards.length > 0 ? Math.round(cards[0].getBoundingClientRect().width) : 0;

          const searchInput = document.querySelector('#searchInput');
          const searchWidth = searchInput ? Math.round(searchInput.getBoundingClientRect().width) : 0;

          const dropdowns = document.querySelectorAll('.dropdown-trigger');
          const firstDdWidth = dropdowns.length > 0 ? Math.round(dropdowns[0].getBoundingClientRect().width) : 0;

          const adminButtons = document.querySelectorAll('.btn-admin-link, a[href*="/admin/"]');

          return {
            clientWidth,
            scrollWidth,
            hasOverflow,
            containerWidth,
            paddingLeft,
            paddingRight,
            gridCols,
            firstCardWidth,
            searchWidth,
            firstDdWidth,
            adminButtonsCount: adminButtons.length
          };
        })()`,
        returnByValue: true
      });

      const res = evalRes.result.value;
      const colPass = res.gridCols >= vp.minExpectedCols && res.gridCols <= vp.maxExpectedCols;
      const pass = !res.hasOverflow && colPass && res.adminButtonsCount === 0;
      if (!pass) allPass = false;

      console.log(`\n[${vp.name} (${vp.width}px)]: ${pass ? 'PASSED' : 'FAILED'}`);
      console.log(`   Overflow: ${res.hasOverflow ? 'FAIL (Scroll > Client)' : 'NONE (Pass)'}`);
      console.log(`   Container Utilized: ${res.containerWidth}px (Gutters: ${res.paddingLeft} / ${res.paddingRight})`);
      console.log(`   Intrinsic Grid Columns: ${res.gridCols} cols (Card width: ${res.firstCardWidth}px)`);
      console.log(`   Search Bar: ${res.searchWidth}px | Dropdown: ${res.firstDdWidth}px`);
      console.log(`   Public Admin Elements: ${res.adminButtonsCount}`);
    }

    ws.close();
    if (!allPass) {
      console.error('\nSome viewport tests failed.');
      process.exit(1);
    } else {
      console.log('\nAll fluid viewport tests passed successfully!');
    }
  } catch (err) {
    console.error('Audit exception:', err);
    process.exit(1);
  } finally {
    edgeProcess.kill();
  }
}

runAudit();
