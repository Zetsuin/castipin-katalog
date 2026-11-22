import { spawn } from 'child_process';

async function runFunctionalTest() {
  console.log('Starting Functional Interaction Test (Search, Filters, Sticky, Mobile Sheet, Modals)...');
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

    // Test 1: Desktop Viewport Sticky Scroll
    console.log('Test 1: Sticky header scroll shadow...');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Runtime.evaluate', { expression: `window.scrollTo(0, 150); window.dispatchEvent(new Event('scroll'));` });
    await new Promise(r => setTimeout(r, 200));
    const scrollRes = await send('Runtime.evaluate', {
      expression: `document.querySelector('#siteHeader').classList.contains('scrolled')`,
      returnByValue: true
    });
    console.log(`   Header has .scrolled class on scroll: ${scrollRes.result.value ? 'PASS' : 'FAIL'}`);
    if (!scrollRes.result.value) throw new Error('Scroll shadow test failed');

    // Test 2: Search typing & clear
    console.log('Test 2: Search typing & debounce...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const input = document.querySelector('#searchInput');
        input.value = 'Kaos';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`
    });
    await new Promise(r => setTimeout(r, 500));
    const searchRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const input = document.querySelector('#searchInput');
        const clearBtn = document.querySelector('#searchClear');
        const resetBtn = document.querySelector('#headerResetBtn');
        const isClearVisible = clearBtn.classList.contains('visible');
        const isResetVisible = window.getComputedStyle(resetBtn).display !== 'none';
        return { isClearVisible, isResetVisible };
      })()`,
      returnByValue: true
    });
    console.log(`   Search clear visible: ${searchRes.result.value.isClearVisible ? 'PASS' : 'FAIL'}`);
    console.log(`   Header reset button visible: ${searchRes.result.value.isResetVisible ? 'PASS' : 'FAIL'}`);
    if (!searchRes.result.value.isClearVisible || !searchRes.result.value.isResetVisible) {
      throw new Error('Search clear / reset button visibility failed');
    }

    // Click Reset
    await send('Runtime.evaluate', {
      expression: `document.querySelector('#headerResetBtn').click()`
    });
    await new Promise(r => setTimeout(r, 500));
    const resetRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const input = document.querySelector('#searchInput');
        const clearBtn = document.querySelector('#searchClear');
        return input.value === '' && !clearBtn.classList.contains('visible');
      })()`,
      returnByValue: true
    });
    console.log(`   Reset cleared search: ${resetRes.result.value ? 'PASS' : 'FAIL'}`);
    if (!resetRes.result.value) throw new Error('Reset failed');

    // Test 3: Mobile Viewport Bottom Sheet
    console.log('Test 3: Mobile Bottom Sheet opening & closing...');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await new Promise(r => setTimeout(r, 300));
    // Click mobile filter button
    await send('Runtime.evaluate', {
      expression: `document.querySelector('#btnMobileFilterTrigger').click()`
    });
    await new Promise(r => setTimeout(r, 300));
    const sheetOpenRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const sheet = document.querySelector('#headerRow2');
        const backdrop = document.querySelector('#backdropOverlay');
        const sheetZ = parseInt(window.getComputedStyle(sheet).zIndex, 10);
        const backdropZ = parseInt(window.getComputedStyle(backdrop).zIndex, 10);
        const isAbove = sheetZ > backdropZ;
        return {
          isOpen: sheet.classList.contains('sheet-open') && backdrop.classList.contains('open'),
          sheetZ,
          backdropZ,
          isAbove,
          inBody: sheet.parentElement === document.body
        };
      })()`,
      returnByValue: true
    });
    console.log(`   Sheet open with backdrop: ${sheetOpenRes.result.value.isOpen ? 'PASS' : 'FAIL'}`);
    console.log(`   Sheet z-index (${sheetOpenRes.result.value.sheetZ}) > Backdrop (${sheetOpenRes.result.value.backdropZ}): ${sheetOpenRes.result.value.isAbove ? 'PASS' : 'FAIL'}`);
    if (!sheetOpenRes.result.value.isOpen || !sheetOpenRes.result.value.isAbove) throw new Error('Sheet open or z-index failed');

    // Click Close
    await send('Runtime.evaluate', {
      expression: `document.querySelector('#mobileSheetClose').click()`
    });
    await new Promise(r => setTimeout(r, 300));
    const sheetCloseRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const sheet = document.querySelector('#headerRow2');
        const backdrop = document.querySelector('#backdropOverlay');
        return !sheet.classList.contains('sheet-open') && !backdrop.classList.contains('open');
      })()`,
      returnByValue: true
    });
    console.log(`   Sheet closed cleanly: ${sheetCloseRes.result.value ? 'PASS' : 'FAIL'}`);
    if (!sheetCloseRes.result.value) throw new Error('Sheet close failed');

    // Test 4: Detail Modal
    console.log('Test 4: Product detail modal opening...');
    await send('Runtime.evaluate', {
      expression: `document.querySelector('.catalog-card').click()`
    });
    await new Promise(r => setTimeout(r, 300));
    const modalRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.querySelector('#detailModal');
        const backdrop = document.querySelector('#backdropOverlay');
        const modalZ = parseInt(window.getComputedStyle(modal).zIndex, 10);
        const backdropZ = parseInt(window.getComputedStyle(backdrop).zIndex, 10);
        const isAbove = modalZ > backdropZ;
        return {
          isOpen: modal.classList.contains('open') && backdrop.classList.contains('open'),
          modalZ,
          backdropZ,
          isAbove
        };
      })()`,
      returnByValue: true
    });
    console.log(`   Modal opened: ${modalRes.result.value.isOpen ? 'PASS' : 'FAIL'}`);
    console.log(`   Modal z-index (${modalRes.result.value.modalZ}) > Backdrop (${modalRes.result.value.backdropZ}): ${modalRes.result.value.isAbove ? 'PASS' : 'FAIL'}`);
    if (!modalRes.result.value.isOpen || !modalRes.result.value.isAbove) throw new Error('Modal z-index or open failed');

    // Close modal via Escape
    await send('Runtime.evaluate', {
      expression: `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`
    });
    await new Promise(r => setTimeout(r, 300));
    const modalCloseRes = await send('Runtime.evaluate', {
      expression: `!document.querySelector('#detailModal').classList.contains('open')`,
      returnByValue: true
    });
    console.log(`   Modal closed via Escape: ${modalCloseRes.result.value ? 'PASS' : 'FAIL'}`);
    if (!modalCloseRes.result.value) throw new Error('Modal close failed');

    ws.close();
    console.log('\nAll functional interaction tests passed successfully!');
  } catch (err) {
    console.error('Functional test failure:', err);
    process.exit(1);
  } finally {
    edgeProcess.kill();
  }
}

runFunctionalTest();
