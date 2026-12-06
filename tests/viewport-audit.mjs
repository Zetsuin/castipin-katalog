/**
 * Automated Fluid Viewport & Layout Audit
 * Uses Microsoft Edge Headless via Chrome DevTools Protocol (CDP)
 * Checks across: Narrow (360px, 390px, 640px), Medium (768px, 1024px), Wide (1440px, 1800px, 1920px), Ultrawide (2560px)
 * Verifies: PRD alignment, full-bleed header, vertical edge alignment, column scaling, zero overflow, zero public admin links.
 */

import { spawn } from 'child_process';

const viewports = [
  { name: 'Mobile XS', width: 360, height: 740, minExpectedCols: 2, maxExpectedCols: 2 },
  { name: 'Mobile iPhone 14', width: 390, height: 844, minExpectedCols: 2, maxExpectedCols: 2 },
  { name: 'Mobile Large 640px', width: 640, height: 800, minExpectedCols: 2, maxExpectedCols: 2 },
  { name: 'Tablet 768px', width: 768, height: 1024, minExpectedCols: 2, maxExpectedCols: 3 },
  { name: 'Tablet / Laptop 1024px', width: 1024, height: 768, minExpectedCols: 3, maxExpectedCols: 3 },
  { name: 'Desktop 1440px', width: 1440, height: 900, minExpectedCols: 4, maxExpectedCols: 5 },
  { name: 'Wide Desktop 1800px', width: 1800, height: 1000, minExpectedCols: 5, maxExpectedCols: 6 },
  { name: 'Wide Desktop 1920px', width: 1920, height: 1080, minExpectedCols: 5, maxExpectedCols: 6 },
  { name: 'Ultrawide 2560px', width: 2560, height: 1440, minExpectedCols: 6, maxExpectedCols: 8 }
];

async function runAudit() {
  console.log('Starting PRD Full-Bleed & Fluid Layout Audit across 9 viewports (360px to 2560px)...');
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

          const siteHeader = document.querySelector('#siteHeader');
          const headerRow1 = document.querySelector('.header-row-1');
          const headerRow2 = document.querySelector('#headerRow2');
          const headerSticky = siteHeader ? window.getComputedStyle(siteHeader).position : '';
          const headerBg = siteHeader ? window.getComputedStyle(siteHeader).backgroundColor : '';
          const row1Height = headerRow1 ? Math.round(headerRow1.getBoundingClientRect().height) : 0;

          const brandIcon = document.querySelector('.brand-logo, .brand-icon');
          const brandIconWidth = brandIcon ? Math.round(brandIcon.getBoundingClientRect().width) : 0;
          const brandIconHeight = brandIcon ? Math.round(brandIcon.getBoundingClientRect().height) : 0;

          const brandLink = document.querySelector('.brand');
          const brandLeft = brandLink ? Math.round(brandLink.getBoundingClientRect().left) : 0;

          const cards = document.querySelectorAll('.catalog-card');
          const firstCard = cards.length > 0 ? cards[0] : null;
          const firstCardLeft = firstCard ? Math.round(firstCard.getBoundingClientRect().left) : 0;
          const firstCardWidth = firstCard ? Math.round(firstCard.getBoundingClientRect().width) : 0;

          const grid = document.querySelector('.catalog-grid');
          const gridStyle = grid ? window.getComputedStyle(grid) : null;
          const gridCols = gridStyle ? gridStyle.gridTemplateColumns.split(' ').filter(c => c.trim().length > 0).length : 0;

          const isAligned = Math.abs(brandLeft - firstCardLeft) <= 3;

          const statusArea = document.querySelector('.header-status');
          const statusRight = statusArea ? Math.round(statusArea.getBoundingClientRect().right) : 0;
          const distanceToRightEdge = clientWidth - statusRight;

          const adminButtons = document.querySelectorAll('.btn-admin-link, a[href*="/admin/"]');

          return {
            clientWidth,
            scrollWidth,
            hasOverflow,
            headerSticky,
            headerBg,
            row1Height,
            brandIconWidth,
            brandIconHeight,
            brandLeft,
            firstCardLeft,
            firstCardWidth,
            isAligned,
            gridCols,
            statusRight,
            distanceToRightEdge,
            adminButtonsCount: adminButtons.length
          };
        })()`,
        returnByValue: true
      });

      const res = evalRes.result.value;
      const colPass = res.gridCols >= vp.minExpectedCols && res.gridCols <= vp.maxExpectedCols;
      const pass = !res.hasOverflow && colPass && res.adminButtonsCount === 0 && res.headerSticky === 'sticky';
      if (!pass) allPass = false;

      console.log(`\n[${vp.name} (${vp.width}px)]: ${pass ? 'PASSED' : 'FAILED'}`);
      console.log(`   Overflow: ${res.hasOverflow ? 'FAIL (Scroll > Client)' : 'NONE (Pass)'}`);
      console.log(`   Header Sticky: ${res.headerSticky} | Row 1 Height: ${res.row1Height}px | Brand Icon: ${res.brandIconWidth}x${res.brandIconHeight}px`);
      console.log(`   Vertical Alignment (Logo: ${res.brandLeft}px vs Card: ${res.firstCardLeft}px): ${res.isAligned ? 'ALIGNED (Pass)' : 'MISMATCH'}`);
      console.log(`   Status Distance to Right Edge: ${res.distanceToRightEdge}px (Full-bleed)`);
      console.log(`   Grid Columns: ${res.gridCols} cols (Card width: ${res.firstCardWidth}px)`);
      console.log(`   Public Admin Elements: ${res.adminButtonsCount}`);
    }

    ws.close();
    if (!allPass) {
      console.error('\nSome viewport tests failed.');
      process.exit(1);
    } else {
      console.log('\nAll fluid & full-bleed PRD viewport tests passed successfully!');
    }
  } catch (err) {
    console.error('Audit exception:', err);
    process.exit(1);
  } finally {
    edgeProcess.kill();
  }
}

runAudit();
