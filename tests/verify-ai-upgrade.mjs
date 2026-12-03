import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';

const BASE_URL = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
const CDP_PORT = 19224;

function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

async function signInAndGetCookie(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(`Sign-in failed for ${email}: HTTP ${res.status} ${await res.text()}`);
  }
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return setCookies.map((c) => c.split(';')[0]).join('; ');
}

function parseSseToolOutputs(raw) {
  const outputs = [];
  for (const line of raw.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    const payload = line.slice(6).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const obj = JSON.parse(payload);
      if (obj.type === 'tool-output-available' && obj.output) {
        outputs.push(obj.output);
      }
    } catch {}
  }
  return outputs;
}

async function askAi(cookie, text, scenario = 'analysis', modelId = 'local-db') {
  const res = await fetch(`${BASE_URL}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      scenario,
      modelId,
      activeSectionId: 'sec2',
      messages: [{ id: `u-${Date.now()}`, role: 'user', parts: [{ type: 'text', text }] }],
    }),
  });
  if (!res.ok) throw new Error(`POST /api/ai/chat failed: ${res.status}`);
  const raw = await res.text();
  return { raw, outputs: parseSseToolOutputs(raw) };
}

async function main() {
  console.log(`[VERIFY-AI] Target: ${BASE_URL}`);
  const adminCookie = await signInAndGetCookie('admin@jihei.cn', 'Jihei@2026');
  const viewerCookie = await signInAndGetCookie('guide@jihei.cn', 'Jihei@2026');

  // 1. Verify provider-info models
  const providerInfo = await fetch(`${BASE_URL}/api/ai/provider-info`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  const modelIds = (providerInfo.models || []).map((m) => m.id);
  console.log('[1. MODELS]', modelIds);
  for (const required of ['qwen4-max', 'deepseek-v4.1-flash-1017', 'qwen3.8-flash', 'local-db']) {
    if (!modelIds.includes(required)) throw new Error(`Missing model ${required}`);
  }

  // 2. Verify route whitelist & zero 404 (13-module canonical routes)
  const navTest = await askAi(adminCookie, '切换至黑土地保护遥感影像对比', 'field');
  const navCard = navTest.outputs.find((o) => o.cardType === 'navigation');
  if (!navCard || navCard.href !== '/environment/parcels' || navTest.raw.includes('/blacksoil/compare')) {
    throw new Error('Route whitelist check failed: ' + JSON.stringify(navCard));
  }
  const siteMediaNav = await askAi(adminCookie, '打开现场影像进度页面', 'field');
  const siteMediaCard = siteMediaNav.outputs.find((o) => o.cardType === 'navigation');
  if (!siteMediaCard || siteMediaCard.href !== '/progress/site-media') {
    throw new Error('Site media route check failed: ' + JSON.stringify(siteMediaCard));
  }
  const algoNav = await askAi(adminCookie, '打开无人机算法适用性验证', 'field');
  const algoCard = algoNav.outputs.find((o) => o.cardType === 'navigation');
  if (!algoCard || algoCard.href !== '/safety/uav-algo-verify') {
    throw new Error('Algo verify route check failed: ' + JSON.stringify(algoCard));
  }
  console.log('[2. ROUTE WHITELIST OK]', navCard.href, '|', siteMediaCard.href, '|', algoCard.href);

  // 2b. Verify 13 Operations Reserve Anti-Hallucination
  const opsTest = await askAi(adminCookie, '查询养护管理病害记录和机电运维报修工单', 'analysis');
  const opsCard = opsTest.outputs.find((o) => o.cardType === 'domain_data' && o.domain === 'operations');
  if (
    !opsCard ||
    opsCard._evidence?.coverage !== 'unconnected' ||
    (!opsTest.raw.includes('预留') && !opsTest.raw.includes('不虚构'))
  ) {
    throw new Error('Operations reserve anti-hallucination check failed');
  }
  console.log('[2b. OPERATIONS ANTI-HALLUCINATION OK]', opsCard.domainLabel);

  // 3. Verify Panorama
  const panoTest = await askAi(adminCookie, '穿透查询桥梁示例A和二工区全景数据', 'analysis');
  const panoCard = panoTest.outputs.find((o) => o.cardType === 'panorama');
  if (!panoCard || panoCard.dimensions?.length !== 6 || !panoCard._evidence?.sources?.length) {
    throw new Error('Panorama check failed');
  }
  console.log('[3. PANORAMA OK]', panoCard.targetLabel, 'dims=', panoCard.dimensions.length);

  // 4. Verify Smart Alerts
  const alertTest = await askAi(adminCookie, '汇总当前所有滞后、超期和异常预警', 'analysis');
  const alertCard = alertTest.outputs.find((o) => o.cardType === 'smart_alerts');
  if (!alertCard || alertCard.totalCount < 1 || !alertCard.items[0]?.actionHref) {
    throw new Error('Smart alerts check failed');
  }
  console.log('[4. SMART ALERTS OK]', alertCard.totalCount, 'items');

  // 5. Verify 4 Special Topics
  for (const [topic, q] of [
    ['beam_yard', '请对智慧梁场开展专项智能分析'],
    ['quality', '请对工程质量开展专项智能分析'],
    ['progress', '请对工程进度开展专项智能分析'],
    ['material', '请对全周期备料开展专项智能分析'],
  ]) {
    const res = await askAi(adminCookie, q, 'analysis');
    const card = res.outputs.find((o) => o.cardType === 'special_analysis' && o.topic === topic);
    if (!card || !card.highlights?.length || !card.rootCauses?.length || !card._evidence?.sources?.length) {
      throw new Error(`Special topic failed: ${topic}`);
    }
    console.log(`[5. SPECIAL ${topic} OK]`, card.topicTitle);
  }

  // 6. Verify Exhibition Tour (overview & quality_safety)
  const tourTest = await askAi(adminCookie, '请编排一套全线建设成果展厅汇报讲解词与导览视角', 'exhibition');
  const tourCard = tourTest.outputs.find((o) => o.cardType === 'exhibition_tour');
  if (!tourCard || tourCard.scenes?.length < 4) {
    throw new Error('Exhibition tour check failed');
  }
  const pinganTour = await askAi(adminCookie, '请编排平安百年品质工程与安全闭环展厅汇报讲解词', 'exhibition');
  const pinganCard = pinganTour.outputs.find((o) => o.cardType === 'exhibition_tour');
  if (!pinganCard || !pinganCard.themeTitle?.includes('平安百年')) {
    throw new Error('Quality/safety exhibition tour theme check failed');
  }
  console.log('[6. EXHIBITION TOUR OK]', tourCard.themeTitle, '|', pinganCard.themeTitle);

  // 7. Verify Workflow Guide (hazard_rectify & material_report)
  const wfTest = await askAi(adminCookie, '引导我办理安全隐患整改闭环', 'field');
  const wfCard = wfTest.outputs.find((o) => o.cardType === 'workflow_guide');
  if (!wfCard || wfCard.steps?.length < 3) {
    throw new Error('Workflow guide check failed');
  }
  const wfMat = await askAi(adminCookie, '引导我核对确认备料日报', 'field');
  const wfMatCard = wfMat.outputs.find((o) => o.cardType === 'workflow_guide' && o.workflowType === 'material_report');
  if (!wfMatCard) {
    throw new Error('Material report workflow guide routing failed');
  }
  console.log('[7. WORKFLOW GUIDE OK]', wfCard.workflowTitle, '|', wfMatCard.workflowTitle);

  // 7b. Verify new domain prompts (environment / measure / traffic / speed_limit gate)
  for (const [domain, prompt] of [
    ['environment', '查询沿线环境监测站点和当前降雨气象实况'],
    ['measure', '查询全线计量管理合同段累计金额与支付回传情况'],
    ['traffic', '查询施工保通导改方案与瓶颈断面服务水平'],
  ]) {
    const dRes = await askAi(adminCookie, prompt, 'analysis');
    const dCard = dRes.outputs.find((o) => o.cardType === 'domain_data' && o.domain === domain);
    if (!dCard) throw new Error(`Domain quick prompt failed: ${domain}`);
  }
  const speedGateRes = await askAi(adminCookie, '调整智慧提速试点区段限速策略', 'field');
  const speedPending = speedGateRes.outputs.find((o) => o.cardType === 'device_control_pending' && o.deviceType === 'speed_limit');
  if (!speedPending) throw new Error('Speed limit gate prompt failed');
  console.log('[7b. NEW QUICK PROMPTS OK] environment, measure, traffic, speed_limit gate');

  // 8. Verify Human-in-the-Loop Gate & RBAC
  const ctrlTest = await askAi(adminCookie, '起飞无人机巡检二工区桥梁', 'field');
  const pendingCard = ctrlTest.outputs.find((o) => o.cardType === 'device_control_pending');
  if (!pendingCard) throw new Error('Device control did not stop at pending gate');

  const confirmPayload = {
    actionKind: 'device_control',
    approved: true,
    deviceType: pendingCard.deviceType,
    targetId: pendingCard.targetId,
    targetName: pendingCard.targetName,
    commandSummary: pendingCard.commandSummary,
    parameters: pendingCard.parameters,
    sectionId: pendingCard.sectionId,
  };

  const viewerConfirm = await fetch(`${BASE_URL}/api/ai/device-confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: viewerCookie },
    body: JSON.stringify(confirmPayload),
  });
  if (viewerConfirm.status !== 403) {
    throw new Error(`Expected viewer 403, got ${viewerConfirm.status}`);
  }

  const adminConfirm = await fetch(`${BASE_URL}/api/ai/device-confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify(confirmPayload),
  });
  if (!adminConfirm.ok) throw new Error(`Admin confirm failed: ${adminConfirm.status}`);
  const confirmJson = await adminConfirm.json();
  if (confirmJson.result?.status !== 'executed') throw new Error('Expected executed receipt');

  const auditRes = await fetch(`${BASE_URL}/api/ai/device-confirm`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  if (!auditRes.logs?.length) throw new Error('Expected AI audit log entry');
  console.log('[8. HUMAN GATE + RBAC 403 + AUDIT OK]', auditRes.logs[0].action);

  // 9. Headless Browser verification of /ai/exhibition, /ai/analysis, /ai/field
  const browserBin = findBrowser();
  if (!browserBin) throw new Error('Edge/Chrome not found');

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jihei-ai-cdp-'));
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
    await cdp.send('Page.navigate', { url: `${BASE_URL}/login` });

    cdp.on('Runtime.exceptionThrown', (params) => {
      pageErrors.push(params?.exceptionDetails?.exception?.description || 'exception');
    });
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value || a.description || '').join(' ');
        if (!/tianditu|cesium\.com|ion\.cesium|ERR_NAME_NOT_RESOLVED|Failed to load resource/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });

    let hasLoginBtn = false;
    for (let i = 0; i < 60; i++) {
      hasLoginBtn = await cdp.evalJs('Boolean(document.querySelector("form button[type=submit]"))');
      if (hasLoginBtn) break;
      await sleep(250);
    }
    if (!hasLoginBtn) {
      const diag = await cdp.evalJs('({ href: location.href, readyState: document.readyState, text: document.body?.innerText?.slice(0, 200) })');
      throw new Error('Login button missing: ' + JSON.stringify(diag));
    }
    await cdp.evalJs('document.querySelector("form button[type=submit]").click()');
    for (let i = 0; i < 40; i++) {
      if (await cdp.evalJs('location.pathname.includes("/home")')) break;
      await sleep(200);
    }

    for (const sub of ['exhibition', 'analysis', 'field']) {
      await cdp.evalJs(`location.assign('/ai/${sub}')`);
      let ok = false;
      for (let i = 0; i < 40; i++) {
        await sleep(150);
        ok = await cdp.evalJs(`(() => {
          const sel = document.querySelector('select[aria-label="选择 AI 模型"]');
          const fab = document.getElementById('aiFabBtn');
          return Boolean(sel && sel.options.length === 4 && !fab);
        })()`);
        if (ok) break;
      }
      if (!ok) {
        const diag = await cdp.evalJs(`({ path: location.pathname, hasSel: Boolean(document.querySelector('select[aria-label="选择 AI 模型"]')), optCount: document.querySelector('select[aria-label="选择 AI 模型"]')?.options?.length, hasFab: Boolean(document.getElementById('aiFabBtn')) })`);
        throw new Error(`UI check failed on /ai/${sub}: ${JSON.stringify(diag)}`);
      }
      console.log(`[9. UI /ai/${sub} OK] 4 models visible & duplicate FAB hidden`);
    }

    // 10. Regression test: from opaque page (/quality/beamYard), open AI drawer, run 展厅导览, click 切换视角 -> jumps to /home/overview with visible Cesium
    await cdp.evalJs(`location.assign('/quality/beamYard')`);
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      if (await cdp.evalJs(`Boolean(document.getElementById('aiFabBtn'))`)) break;
    }
    await cdp.evalJs(`document.getElementById('aiFabBtn').click()`);
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      if (await cdp.evalJs(`Boolean(document.getElementById('aiQuickPrompts'))`)) break;
    }
    // Switch model to local-db in drawer for deterministic fast test, wait one tick, then click 展厅导览
    await cdp.evalJs(`(() => {
      localStorage.setItem('jihei_ai_model_id', 'local-db');
      const sel = document.querySelector('#aiDrawer select[aria-label="选择 AI 模型"]');
      if (sel) {
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(sel, 'local-db');
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    })()`);
    await sleep(200);
    await cdp.evalJs(`(() => {
      const chips = Array.from(document.querySelectorAll('#aiQuickPrompts button'));
      const tourBtn = chips.find((b) => b.textContent?.includes('展厅导览'));
      if (tourBtn) tourBtn.click();
    })()`);

    let hasSwitchBtn = false;
    for (let i = 0; i < 80; i++) {
      await sleep(150);
      hasSwitchBtn = await cdp.evalJs(`(() => {
        const btns = Array.from(document.querySelectorAll('#aiMessages button'));
        return btns.some((b) => b.textContent?.includes('切换视角'));
      })()`);
      if (hasSwitchBtn) break;
    }
    if (!hasSwitchBtn) {
      const msgText = await cdp.evalJs(`document.getElementById('aiMessages')?.innerText || ''`);
      throw new Error('Drawer tour did not render 切换视角 button. aiMessages=' + msgText.slice(0, 500));
    }

    await cdp.evalJs(`(() => {
      const btns = Array.from(document.querySelectorAll('#aiMessages button'));
      const targetBtn = btns.filter((b) => b.textContent?.includes('切换视角'))[1] || btns.find((b) => b.textContent?.includes('切换视角'));
      if (targetBtn) targetBtn.click();
    })()`);

    let switchedToOverview = false;
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      switchedToOverview = await cdp.evalJs(`(() => {
        const c = document.getElementById('cesiumContainer');
        return location.pathname.includes('/home/overview') && c && getComputedStyle(c).visibility === 'visible';
      })()`);
      if (switchedToOverview) break;
    }
    if (!switchedToOverview) {
      throw new Error('Clicking 切换视角 from opaque page did not navigate to /home/overview with visible Cesium');
    }
    console.log('[10. DRAWER 切换视角 REGRESSION OK] /quality/beamYard -> /home/overview (Cesium visible)');

    if (pageErrors.length || consoleErrors.length) {
      throw new Error('Browser errors: ' + JSON.stringify({ pageErrors, consoleErrors }));
    }
    console.log('✅ AI 助手全链路升级端到端验证全部通过！');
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
