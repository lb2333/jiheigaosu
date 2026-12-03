import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';

const BASE_URL = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:8088';
const CDP_PORT = 19223;

const ROUTES = [
  ['home', 'overview'], ['home', 'roaming'], ['home', 'milestone'], ['home', 'showcase'],
  ['progress', 'overview'], ['progress', 'report'], ['progress', 'plan'], ['progress', 'bim'],
  ['progress', 'measure-overview'], ['progress', 'measure-sections'], ['progress', 'measure-compare'], ['progress', 'measure-records'],
  ['progress', 'site-media'],
  ['quality', 'overview'], ['quality', 'beamYard'], ['quality', 'mixing'], ['quality', 'pavement'], ['quality', 'lab'], ['quality', 'spectrum'], ['quality', 'issues'], ['quality', 'trace'], ['quality', 'video'],
  ['safety', 'overview'], ['safety', 'risk'], ['safety', 'ai_alert'], ['safety', 'ledger'], ['safety', 'review'],
  ['safety', 'uav-overview'], ['safety', 'uav-devices'], ['safety', 'uav-tasks'], ['safety', 'uav-checklist'], ['safety', 'uav-routes'], ['safety', 'uav-preflight'], ['safety', 'uav-live'], ['safety', 'uav-media'], ['safety', 'uav-ai'], ['safety', 'uav-algo-verify'], ['safety', 'uav-recheck'], ['safety', 'uav-reports'],
  ['safety', 'video-directory'], ['safety', 'video-patrol'], ['safety', 'video-playback'], ['safety', 'video-airground'],
  ['pingan', 'showcase'], ['pingan', 'topics'],
  ['lifecycle', 'org'], ['lifecycle', 'attendance'], ['lifecycle', 'equipment'], ['lifecycle', 'key-archive'],
  ['lifecycle', 'material-overview'], ['lifecycle', 'material-report'], ['lifecycle', 'material-yard'], ['lifecycle', 'material-inspect'],
  ['speed', 'traffic'], ['speed', 'algorithm'], ['speed', 'strategy'], ['speed', 'feedback'], ['speed', 'replay'],
  ['publish', 'overview'], ['publish', 'templates'], ['publish', 'review'], ['publish', 'plans'], ['publish', 'receipts'],
  ['traffic', 'scheme'], ['traffic', 'monitor'], ['traffic', 'los'], ['traffic', 'speed'], ['traffic', 'patrol'], ['traffic', 'feedback'],
  ['environment', 'weather'], ['environment', 'overview'], ['environment', 'parcels'], ['environment', 'inspection'],
  ['system', 'base'], ['system', 'rbac'], ['system', 'integration'], ['system', 'metrics'], ['system', 'content'], ['system', 'logs'],
  ['ai', 'exhibition'], ['ai', 'analysis'], ['ai', 'field'], ['ai', 'center'],
  ['operations', 'maintenance'], ['operations', 'electromechanical'],
];

function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForCdpTarget(retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const list = await httpGetJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('Timed out waiting for headless browser CDP endpoint');
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.socket = null;
    this.buf = Buffer.alloc(0);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }
  connect() {
    return new Promise((resolve, reject) => {
      const u = new URL(this.wsUrl);
      const key = crypto.randomBytes(16).toString('base64');
      const socket = net.connect(Number(u.port) || 80, u.hostname);
      this.socket = socket;
      let upgraded = false;
      socket.on('connect', () => {
        socket.write(
          `GET ${u.pathname}${u.search || ''} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
        );
      });
      socket.on('error', (err) => { if (!upgraded) reject(err); });
      socket.on('data', (chunk) => {
        this.buf = Buffer.concat([this.buf, chunk]);
        if (!upgraded) {
          const end = this.buf.indexOf('\r\n\r\n');
          if (end === -1) return;
          const hdr = this.buf.slice(0, end).toString('utf8');
          this.buf = this.buf.slice(end + 4);
          if (!hdr.startsWith('HTTP/1.1 101')) return reject(new Error('WS handshake failed'));
          upgraded = true;
          resolve();
        }
        this._drainFrames();
      });
    });
  }
  _drainFrames() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0];
      const b1 = this.buf[1];
      const opcode = b0 & 0x0f;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); offset = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); offset = 10; }
      const maskLen = (b1 & 0x80) !== 0 ? 4 : 0;
      if (this.buf.length < offset + maskLen + len) return;
      const payload = this.buf.slice(offset + maskLen, offset + maskLen + len);
      this.buf = this.buf.slice(offset + maskLen + len);
      if (opcode === 0x8) { this.close(); return; }
      if (opcode === 0x1 || opcode === 0x0) {
        try {
          const msg = JSON.parse(payload.toString('utf8'));
          if (msg.id && this.pending.has(msg.id)) {
            const { resolve, reject } = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
            else resolve(msg.result);
          } else if (msg.method && this.listeners.has(msg.method)) {
            this.listeners.get(msg.method).forEach((fn) => fn(msg.params));
          }
        } catch {}
      }
    }
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const buf = Buffer.from(JSON.stringify({ id, method, params }), 'utf8');
      const mask = crypto.randomBytes(4);
      const len = buf.length;
      let header;
      if (len < 126) { header = Buffer.alloc(6); header[0] = 0x81; header[1] = 0x80 | len; mask.copy(header, 2); }
      else if (len < 65536) { header = Buffer.alloc(8); header[0] = 0x81; header[1] = 0x80 | 126; header.writeUInt16BE(len, 2); mask.copy(header, 4); }
      else { header = Buffer.alloc(14); header[0] = 0x81; header[1] = 0x80 | 127; header.writeBigUInt64BE(BigInt(len), 2); mask.copy(header, 10); }
      const masked = Buffer.alloc(len);
      for (let i = 0; i < len; i++) masked[i] = buf[i] ^ mask[i & 3];
      this.socket.write(Buffer.concat([header, masked]));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  async evalJs(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r?.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || JSON.stringify(r.exceptionDetails));
    }
    return r?.result?.value;
  }
  close() { try { this.socket?.destroy(); } catch {} }
}

async function main() {
  const browserBin = findBrowser();
  if (!browserBin) {
    console.error('[FAIL] No Edge/Chrome found');
    process.exit(1);
  }

  // Verify public endpoints
  const health = await fetch(`${BASE_URL}/api/health`).then((r) => r.json());
  const authOk = await fetch(`${BASE_URL}/api/auth/ok`).then((r) => r.json());
  console.log('[API]', { health, authOk });
  if (health.status !== 'ok' || !authOk.ok) {
    throw new Error('Health or auth/ok failed');
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jihei-next-cdp-'));
  const browser = spawn(
    browserBin,
    [
      '--headless=new',
      '--no-sandbox',
      '--window-size=1440,900',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      `${BASE_URL}/login`,
    ],
    { stdio: 'ignore' }
  );

  let cdp = null;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    const target = await waitForCdpTarget();
    cdp = new CdpClient(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');

    cdp.on('Runtime.exceptionThrown', (params) => {
      pageErrors.push(params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || 'Unknown exception');
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value || a.description || '').join(' ');
        if (!/tianditu|cesium\.com|ion\.cesium|ERR_NAME_NOT_RESOLVED|Failed to load resource/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });

    // Wait for login page & click submit
    let hasBtn = false;
    for (let i = 0; i < 40; i++) {
      hasBtn = await cdp.evalJs('Boolean(document.querySelector("form button[type=submit]"))');
      if (hasBtn) break;
      await sleep(200);
    }
    if (!hasBtn) {
      const diag = await cdp.evalJs('({ href: location.href, title: document.title, text: document.body?.innerText?.slice(0, 300) })');
      throw new Error('Login button missing: ' + JSON.stringify(diag));
    }
    await cdp.evalJs('document.querySelector("form button[type=submit]").click()');

    // Wait for /home/overview & Cesium/Shell mount
    let loggedIn = false;
    for (let i = 0; i < 50; i++) {
      const ok = await cdp.evalJs('Boolean(location.pathname.includes("/home") && document.getElementById("mainNav") && document.getElementById("page-overview"))');
      if (ok) { loggedIn = true; break; }
      await sleep(250);
    }
    if (!loggedIn) throw new Error('Login did not redirect to /home/overview');
    await sleep(1000);

    const cesiumStatus = await cdp.evalJs('({ ready: Boolean(window.JIHEI_CESIUM?.ready), hasViewer: Boolean(window.viewer) })');
    console.log('[CESIUM]', cesiumStatus);

    // Traverse all 72 routes via Next.js client-side navigation (<Link> clicks) to verify persistent Cesium + zero reloads
    let passed = 0;
    const failed = [];
    for (const [mod, sub] of ROUTES) {
      const beforeErrs = pageErrors.length;
      const targetPath = `/${mod}/${sub}`;
      await cdp.evalJs(`(() => {
        if ('${mod}' === 'ai' && !location.pathname.startsWith('/ai/')) {
          (document.getElementById('topAiWorkbenchBtn') || document.getElementById('aiWorkbenchBtn'))?.click();
          return;
        }
        const navLink = document.querySelector('#mainNav a[href^="/${mod}/"]') || document.querySelector('#subTabs a[href="${targetPath}"]');
        if (navLink && !location.pathname.startsWith('/${mod}/')) {
          navLink.click();
        }
      })()`);
      await sleep(50);
      await cdp.evalJs(`(() => {
        const subLink = document.querySelector('#subTabs a[href="${targetPath}"]');
        if (subLink) { subLink.click(); return; }
        const gTarget =
          '${mod}' === 'progress' ? ('${sub}'.startsWith('measure-') ? '/progress/measure-overview' : '${sub}' === 'site-media' ? '/progress/site-media' : '/progress/overview') :
          '${mod}' === 'safety' ? ('${sub}'.startsWith('uav-') ? '/safety/uav-overview' : '${sub}'.startsWith('video-') ? '/safety/video-directory' : '/safety/overview') :
          '${mod}' === 'lifecycle' ? (('${sub}' === 'equipment' || '${sub}' === 'key-archive') ? '/lifecycle/equipment' : '${sub}'.startsWith('material-') ? '/lifecycle/material-overview' : '/lifecycle/org') : '';
        if (gTarget) {
          const gLink = document.querySelector('.sub-groups-bar a[href="' + gTarget + '"]');
          if (gLink) gLink.click();
        }
      })()`);
      // Fallback if subTabs didn't render yet (e.g., top nav or group just switched)
      let ok = false;
      for (let t = 0; t < 45; t++) {
        await sleep(80);
        await cdp.evalJs(`(() => {
          if (!location.pathname.endsWith('${targetPath}')) {
            const subLink = document.querySelector('#subTabs a[href="${targetPath}"]');
            if (subLink) { subLink.click(); return; }
            const gTarget =
              '${mod}' === 'progress' ? ('${sub}'.startsWith('measure-') ? '/progress/measure-overview' : '${sub}' === 'site-media' ? '/progress/site-media' : '/progress/overview') :
              '${mod}' === 'safety' ? ('${sub}'.startsWith('uav-') ? '/safety/uav-overview' : '${sub}'.startsWith('video-') ? '/safety/video-directory' : '/safety/overview') :
              '${mod}' === 'lifecycle' ? (('${sub}' === 'equipment' || '${sub}' === 'key-archive') ? '/lifecycle/equipment' : '${sub}'.startsWith('material-') ? '/lifecycle/material-overview' : '/lifecycle/org') : '';
            if (gTarget) {
              const gLink = document.querySelector('.sub-groups-bar a[href="' + gTarget + '"]');
              if (gLink) gLink.click();
            }
          }
        })()`);
        ok = await cdp.evalJs(`(() => {
          if (!location.pathname.endsWith('${targetPath}')) return false;
          if ('${mod}' === 'home') {
            const el = document.getElementById('page-${sub}');
            return Boolean(el && el.innerHTML.trim().length > 100);
          }
          const host = document.getElementById('moduleStageHost');
          return Boolean(host && host.innerHTML.trim().length > 100 && !host.innerHTML.includes('正在按需加载'));
        })()`);
        if (ok) break;
      }
      if (ok && pageErrors.length === beforeErrs) passed++;
      else failed.push(`${mod}/${sub}`);
    }

    const cesiumAfter64 = await cdp.evalJs('({ ready: Boolean(window.JIHEI_CESIUM?.ready), hasViewer: Boolean(window.viewer) })');
    console.log('[CESIUM AFTER 64 ROUTES]', cesiumAfter64);

    // Verify Ctrl+K & AI streaming API & PostgreSQL write/read persistence
    const apiChecks = await cdp.evalJs(`(async () => {
      const homeRes = await fetch('/api/home/overview');
      const sysRes = await fetch('/api/system/users');
      const aiThreads = await fetch('/api/ai/threads');
      const m14Overview = await fetch('/api/v1/m14/overview?sectionId=sec2');
      const m14Issues = await fetch('/api/v1/m14/issues?sectionId=sec2');
      const m17Schemes = await fetch('/api/v1/m17/schemes?sectionId=sec2');
      const m17Patrols = await fetch('/api/v1/m17/patrols?sectionId=sec2');
      const m18Stations = await fetch('/api/v1/m18/stations');
      const m18Warnings = await fetch('/api/v1/m18/warnings');
      const m18Inspections = await fetch('/api/v1/m18/inspections');
      const m03Spectrum = await fetch('/api/v1/m03/spectrum');
      const m03Trace = await fetch('/api/v1/m03/trace');
      const m10Ai = await fetch('/api/v1/m10/ai-analysis');
      const mediaProgress = await fetch('/api/v1/media/shared?usage=progress');
      const mediaQuality = await fetch('/api/v1/media/shared?usage=quality');
      const m09Media = await fetch('/api/v1/m09/media');
      const m09Checklists = await fetch('/api/v1/m09/checklists');
      const m09Algo = await fetch('/api/v1/m09/algo-verify');
      const m18Weather = await fetch('/api/v1/m18/weather-reports');
      const m19Reserve = await fetch('/api/v1/m19/reserve-blueprint');
      const m19Json = m19Reserve.ok ? await m19Reserve.json() : null;
      const legacyRedirects = await Promise.all([
        fetch('/measure/overview'),
        fetch('/uav/overview'),
        fetch('/video/directory'),
        fetch('/staff/org'),
        fetch('/blacksoil/parcels'),
        fetch('/progress/bim_a'),
      ]);
      const createThreadRes = await fetch('/api/ai/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: 'analysis', title: 'smoke-test-thread' })
      });
      const created = createThreadRes.ok ? await createThreadRes.json() : null;
      const delOk = created?.thread?.id
        ? (await fetch('/api/ai/threads?id=' + encodeURIComponent(created.thread.id), { method: 'DELETE' })).ok
        : false;
      const chatRes = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: 'analysis',
          messages: [{ id: 'u1', role: 'user', parts: [{ type: 'text', text: '二工区进度如何' }] }]
        })
      });
      const chatText = await chatRes.text();
      return {
        homeOk: homeRes.ok,
        sysOk: sysRes.ok,
        threadsOk: aiThreads.ok,
        m14Ok: m14Overview.ok && m14Issues.ok,
        m17Ok: m17Schemes.ok && m17Patrols.ok,
        m18Ok: m18Stations.ok && m18Warnings.ok && m18Inspections.ok,
        m03ExtOk: m03Spectrum.ok && m03Trace.ok,
        m10AiOk: m10Ai.ok,
        sharedMediaOk: mediaProgress.ok && mediaQuality.ok,
        m09ExtOk: m09Media.ok && m09Checklists.ok && m09Algo.ok,
        m18WeatherOk: m18Weather.ok,
        m19ReserveOk: m19Reserve.ok && m19Json?.operationalDataStatus === 'reserved_empty',
        legacyRedirectOk: legacyRedirects.every((r) => r.ok),
        dbWriteOk: Boolean(created?.thread?.id) && delOk,
        chatOk: chatRes.ok && chatText.includes('text-delta')
      };
    })()`);
    console.log('[API AUTH CHECKS]', apiChecks);

    // Ctrl+K palette test on current active platform shell
    const cmdkDiag = await cdp.evalJs(`(async () => {
      const btn = document.getElementById('cmdkTriggerBtn');
      if (!btn) return { hasBtn: false, path: location.pathname };
      btn.click();
      await new Promise(r => setTimeout(r, 120));
      const open = Boolean(document.getElementById('cmdkBackdrop'));
      if (open) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return { hasBtn: true, open, path: location.pathname };
    })()`);
    const cmdkOk = Boolean(cmdkDiag?.open);
    console.log('[CMDK DIAG]', cmdkDiag);

    // Verify top nav includes system management, font >= 14px, and AI drawer has zero overlap
    await cdp.evalJs(`document.querySelector('#mainNav a[href^="/home/"]')?.click()`);
    await sleep(300);
    const uiLayoutDiag = await cdp.evalJs(`(async () => {
      const sysNav = document.querySelector('#mainNav a[href^="/system/"]');
      const navItem = document.querySelector('#mainNav .main-nav-item');
      const navFontPx = navItem ? parseFloat(getComputedStyle(navItem).fontSize) : 0;
      const fab = document.getElementById('aiFabBtn');
      if (fab) fab.click();
      let drawerReady = false;
      for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 100));
        if (document.getElementById('aiInput') && document.getElementById('aiSendBtn')) {
          drawerReady = true;
          break;
        }
      }
      const titleRect = document.querySelector('.ai-drawer-title-group')?.getBoundingClientRect();
      const actRect = document.querySelector('.ai-drawer-actions')?.getBoundingClientRect();
      const inputRect = document.getElementById('aiInput')?.getBoundingClientRect();
      const sendRect = document.getElementById('aiSendBtn')?.getBoundingClientRect();
      const headerNoOverlap = Boolean(titleRect && actRect && titleRect.right <= actRect.left + 1);
      const inputNoOverlap = Boolean(inputRect && sendRect && inputRect.right <= sendRect.left + 1);
      const dateTimeText = document.getElementById('globalDateText')?.textContent?.trim() || '';
      const dateHasHms = /^\\d{4}-\\d{2}-\\d{2}\\s+\\d{2}:\\d{2}:\\d{2}$/.test(dateTimeText);
      return {
        hasSystemInTopNav: Boolean(sysNav),
        noLegacySysGearBtn: !document.getElementById('sysManageBtn'),
        dateTimeText,
        dateHasHms,
        navFontPx,
        drawerReady,
        headerNoOverlap,
        inputNoOverlap,
      };
    })()`);
    console.log('[UI LAYOUT DIAG]', uiLayoutDiag);

    // Close AI drawer before multi-viewport work-section filter check
    await cdp.evalJs(`document.querySelector('#aiDrawerCloseBtn, .ai-drawer .modal-close')?.click()`);
    await sleep(120);

    // Multi-viewport work-section filter zero-clipping & interactive selection check
    const sectionFilterDiag = { checks: [], allOk: true };
    const sectionTestRoutes = [
      { mod: 'home', sub: 'overview', path: '/home/overview' },
      { mod: 'pingan', sub: 'showcase', path: '/pingan/showcase' },
      { mod: 'safety', sub: 'overview', path: '/safety/overview' },
    ];
    for (const [vw, vh] of [[1366, 900], [1440, 900], [1600, 900], [1920, 1080]]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
      for (const rt of sectionTestRoutes) {
        await cdp.evalJs(`document.querySelector('#mainNav a[href^="/${rt.mod}/"]')?.click()`);
        for (let w = 0; w < 30; w++) {
          const arrived = await cdp.evalJs(`location.pathname.startsWith('/${rt.mod}/')`);
          if (arrived) break;
          await sleep(80);
        }
        await sleep(220);
        const res = await cdp.evalJs(`(async () => {
          const hdr = document.querySelector('.sub-header');
          const sf = document.getElementById('sectionFilters');
          if (!hdr || !sf) return { ok: false, reason: 'missing sub-header or sectionFilters' };
          const hdrR = hdr.getBoundingClientRect();
          const sfR = sf.getBoundingClientRect();
          const dropBtn = document.getElementById('sectionDropdownBtn');
          if (dropBtn) {
            const btnR = dropBtn.getBoundingClientRect();
            const btnUnclipped = btnR.width > 40 && btnR.left >= hdrR.left - 1 && btnR.right <= hdrR.right + 1;
            dropBtn.click();
            await new Promise(r => setTimeout(r, 80));
            const pop = document.getElementById('sectionDropdownPopover');
            const popR = pop ? pop.getBoundingClientRect() : null;
            const items = pop ? [...pop.querySelectorAll('[data-sec^="sec"]')] : [];
            const allBtn = pop ? pop.querySelector('[data-sec="all"]') : null;
            const popInViewport = Boolean(popR && popR.left >= 0 && popR.right <= window.innerWidth && items.length === 6 && allBtn);
            let selectOk = false;
            if (items[0]) {
              items[0].click();
              await new Promise(r => setTimeout(r, 80));
              const activeText = document.getElementById('sectionDropdownBtn')?.textContent?.trim() || '';
              selectOk = activeText.includes('一工区');
              document.getElementById('sectionDropdownBtn')?.click();
              await new Promise(r => setTimeout(r, 80));
              document.querySelector('#sectionDropdownPopover [data-sec="all"]')?.click();
              await new Promise(r => setTimeout(r, 80));
              const resetText = document.getElementById('sectionDropdownBtn')?.textContent?.trim() || '';
              selectOk = selectOk && resetText.includes('全部工区');
            }
            return {
              mode: 'compact',
              clipped: btnUnclipped ? [] : ['sectionDropdownBtn'],
              popInViewport,
              selectOk,
              ok: btnUnclipped && popInViewport && selectOk,
            };
          }
          const pills = [...sf.querySelectorAll('.section-pill')];
          const clipped = pills
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.left < sfR.left - 1 || r.right > sfR.right + 1 || r.right > hdrR.right + 1;
            })
            .map((el) => el.textContent.trim());
          let selectOk = true;
          if (${vw} === 1440 && '${rt.mod}' === 'home' && pills[0]) {
            pills[0].click();
            await new Promise(r => setTimeout(r, 60));
            const activeOn = pills[0].classList.contains('active');
            pills[0].click();
            await new Promise(r => setTimeout(r, 60));
            const activeOff = !pills[0].classList.contains('active');
            selectOk = activeOn && activeOff;
          }
          return {
            mode: 'inline',
            pillCount: pills.length,
            clipped,
            selectOk,
            ok: pills.length === 6 && clipped.length === 0 && selectOk,
          };
        })()`);
        sectionFilterDiag.checks.push({ vw, route: rt.path, ...res });
        if (!res?.ok) sectionFilterDiag.allOk = false;
      }
    }
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    console.log('[SECTION FILTER DIAG]', JSON.stringify(sectionFilterDiag));

    console.log(`[SMOKE] ${ROUTES.length}-route traversal: ${passed} / ${ROUTES.length} passed | cmdkOk=${cmdkOk}`);

    if (failed.length || pageErrors.length || consoleErrors.length || !apiChecks.homeOk || !apiChecks.sysOk || !apiChecks.threadsOk || !apiChecks.m14Ok || !apiChecks.m17Ok || !apiChecks.m18Ok || !apiChecks.m03ExtOk || !apiChecks.m10AiOk || !apiChecks.sharedMediaOk || !apiChecks.m09ExtOk || !apiChecks.m18WeatherOk || !apiChecks.m19ReserveOk || !apiChecks.legacyRedirectOk || !apiChecks.dbWriteOk || !apiChecks.chatOk || !cmdkOk || !uiLayoutDiag.hasSystemInTopNav || !uiLayoutDiag.noLegacySysGearBtn || !uiLayoutDiag.dateHasHms || uiLayoutDiag.navFontPx < 14 || !uiLayoutDiag.headerNoOverlap || !uiLayoutDiag.inputNoOverlap || !sectionFilterDiag.allOk) {
      console.error({ failed, pageErrors, consoleErrors, apiChecks, cmdkOk });
      process.exitCode = 1;
    } else {
      console.log(`✅ Next.js 16 全栈 ${ROUTES.length}/${ROUTES.length} 路由 + Better Auth + PostgreSQL + AI SDK + Nginx 巡检全部通过！`);
    }
  } finally {
    cdp?.close();
    try { browser.kill(); } catch {}
    await sleep(300);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
