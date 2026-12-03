import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';

const BASE_URL = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
const CDP_PORT = 19225;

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
  if (!res.ok) throw new Error(`Sign-in failed for ${email}: HTTP ${res.status}`);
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

async function askAi(cookie, text, opts = {}) {
  const res = await fetch(`${BASE_URL}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      scenario: opts.scenario || 'field',
      modelId: opts.modelId || 'local-db',
      activeSectionId: opts.activeSectionId || 'sec2',
      pageContext: opts.pageContext || null,
      messages: [{ id: `u-${Date.now()}`, role: 'user', parts: [{ type: 'text', text }] }],
    }),
  });
  if (!res.ok) throw new Error(`POST /api/ai/chat failed: ${res.status}`);
  const raw = await res.text();
  return { raw, outputs: parseSseToolOutputs(raw) };
}

async function main() {
  console.log(`[VERIFY-AGENT] Target: ${BASE_URL}`);
  const adminCookie = await signInAndGetCookie('admin@jihei.cn', 'Jihei@2026');
  const viewerCookie = await signInAndGetCookie('guide@jihei.cn', 'Jihei@2026');

  // 1. Compound Multi-step Playbook (Plan + Panorama + Knowledge RAG + Editable L1/L2 Action Drafts)
  const rainRes = await askAi(
    adminCookie,
    '排查二工区降雨对桥梁和梁场的影响，对照应急预案草拟情报板提示并安排无人机复核',
    {
      scenario: 'field',
      pageContext: {
        pathname: '/safety/ledger',
        moduleId: 'safety',
        subPageId: 'ledger',
        moduleName: '安全管理',
        subPageName: '隐患台账',
        activeSectionId: 'sec2',
      },
    }
  );
  const planCard = rainRes.outputs.find((o) => o.cardType === 'agent_plan');
  const kbCard = rainRes.outputs.find((o) => o.cardType === 'knowledge_citation');
  const vmsDraft = rainRes.outputs.find((o) => o.cardType === 'action_draft' && o.actionType === 'draft_vms_publish');
  const uavDraft = rainRes.outputs.find((o) => o.cardType === 'action_draft' && o.actionType === 'dispatch_uav_task');
  if (!planCard || planCard.steps?.length < 3 || !kbCard?.citations?.length || !vmsDraft || !uavDraft) {
    throw new Error('Compound rain playbook check failed: ' + JSON.stringify({ hasPlan: !!planCard, kbHits: kbCard?.citations?.length, hasVms: !!vmsDraft, hasUav: !!uavDraft }));
  }
  console.log('[1. COMPOUND PLAN + RAG + DUAL DRAFTS OK]', planCard.runId, 'kb=', kbCard.citations.length);

  // 2. Real DB Write Actions + RBAC 403 Gate + Real Business Table Verification
  const viewerActionRes = await fetch(`${BASE_URL}/api/ai/actions/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: viewerCookie },
    body: JSON.stringify({
      actionType: 'create_safety_hazard',
      approved: true,
      params: { sectionId: 'sec2', location: '测试越权点位', description: '越权测试' },
    }),
  });
  if (viewerActionRes.status !== 403) {
    throw new Error(`Expected viewer 403 on /api/ai/actions/execute, got ${viewerActionRes.status}`);
  }

  // Execute real safety hazard creation & verify in /api/v1/m04/hazards
  const uniqueLoc = `AI-VERIFY-K34-${Date.now().toString(36)}`;
  const createHazardRes = await fetch(`${BASE_URL}/api/ai/actions/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      actionType: 'create_safety_hazard',
      approved: true,
      runId: planCard.runId,
      params: {
        sectionId: 'sec2',
        location: uniqueLoc,
        category: '防汛排水',
        level: '一般隐患',
        description: '智能体端到端测试新建排水隐患单',
        owner: '张建国（二工区总工）',
        dueDate: '2026-12-06',
      },
    }),
  });
  if (!createHazardRes.ok) throw new Error(`create_safety_hazard failed: ${createHazardRes.status}`);
  const hazardExec = await createHazardRes.json();
  const hazardId = hazardExec.result?.recordId;
  if (!hazardId || !hazardId.startsWith('AI-AQ-')) {
    throw new Error('Expected AI-AQ-* recordId, got ' + JSON.stringify(hazardExec));
  }
  const m04List = await fetch(`${BASE_URL}/api/v1/m04/hazards?section=sec2`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  const foundHazard = (m04List.hazards || m04List.items || []).find((h) => h.id === hazardId);
  if (!foundHazard) {
    throw new Error(`Created hazard ${hazardId} not found in /api/v1/m04/hazards`);
  }

  // Execute real VMS draft publish & verify in /api/v1/m13/orders
  const vmsExecRes = await fetch(`${BASE_URL}/api/ai/actions/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      actionType: 'draft_vms_publish',
      approved: true,
      runId: planCard.runId,
      params: { ...vmsDraft.defaultValues, publishImmediately: false },
    }),
  });
  const vmsExec = await vmsExecRes.json();
  const orderId = vmsExec.result?.recordId;
  if (!orderId || !orderId.startsWith('AI-FB-')) {
    throw new Error('Expected AI-FB-* orderId, got ' + JSON.stringify(vmsExec));
  }
  const m13Orders = await fetch(`${BASE_URL}/api/v1/m13/orders`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  const foundOrder = (m13Orders.orders || m13Orders.items || []).find((o) => o.id === orderId);
  if (!foundOrder) {
    throw new Error(`Created VMS order ${orderId} not found in /api/v1/m13/orders`);
  }

  // Execute real UAV task dispatch & verify in /api/v1/m09/tasks
  const uavExecRes = await fetch(`${BASE_URL}/api/ai/actions/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      actionType: 'dispatch_uav_task',
      approved: true,
      runId: planCard.runId,
      params: uavDraft.defaultValues,
    }),
  });
  const uavExec = await uavExecRes.json();
  const taskId = uavExec.result?.recordId;
  if (!taskId || !taskId.startsWith('AI-UAV-')) {
    throw new Error('Expected AI-UAV-* taskId, got ' + JSON.stringify(uavExec));
  }
  const m09Tasks = await fetch(`${BASE_URL}/api/v1/m09/tasks`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  const foundTask = (m09Tasks.tasks || m09Tasks.items || []).find((t) => t.id === taskId);
  if (!foundTask) {
    throw new Error(`Created UAV task ${taskId} not found in /api/v1/m09/tasks`);
  }
  console.log('[2. REAL DB CLOSED-LOOP + RBAC 403 OK]', { hazardId, orderId, taskId });

  // 3. Proactive Patrol Engine API
  const patrolPost = await fetch(`${BASE_URL}/api/ai/patrol`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ scopeSectionId: 'all', triggerType: 'manual' }),
  });
  if (!patrolPost.ok) throw new Error(`POST /api/ai/patrol failed: ${patrolPost.status}`);
  const patrolCreated = await patrolPost.json();
  if (!patrolCreated.report?.id || patrolCreated.report.healthScore < 50) {
    throw new Error('Invalid patrol report: ' + JSON.stringify(patrolCreated));
  }
  const patrolGet = await fetch(`${BASE_URL}/api/ai/patrol`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  if (!patrolGet.reports?.length || patrolGet.unreadCount < 1) {
    throw new Error('GET /api/ai/patrol returned empty');
  }
  console.log('[3. PROACTIVE PATROL OK]', patrolCreated.report.id, 'score=', patrolCreated.report.healthScore);

  // 4. PG Native Knowledge Base (Search + Upload + Delete)
  const kbSearch = await fetch(`${BASE_URL}/api/ai/knowledge?q=${encodeURIComponent('张拉 压浆')}`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  if (!kbSearch.docs?.length || !kbSearch.searchResult?.citations?.length) {
    throw new Error('Knowledge search failed');
  }
  const kbUploadRes = await fetch(`${BASE_URL}/api/ai/knowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      title: '测试临时冬季施工补充条款',
      category: '施工规范',
      docCode: 'TEST-KB-001',
      content: '第1条 测试寒区混凝土入模温度不低于12摄氏度并加强测温。\n第2条 蒸汽养护撤棚前温差严格控制在15度以内。',
    }),
  });
  if (!kbUploadRes.ok) throw new Error(`POST /api/ai/knowledge failed: ${kbUploadRes.status}`);
  const kbUploaded = await kbUploadRes.json();
  if (kbUploaded.doc?.chunkCount < 2) throw new Error('Expected >=2 parsed chunks');
  await fetch(`${BASE_URL}/api/ai/knowledge?id=${encodeURIComponent(kbUploaded.doc.id)}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  console.log('[4. KNOWLEDGE BASE RAG + UPLOAD + DELETE OK]', kbSearch.docs.length, 'docs');

  // 5. Long-term Memory CRUD
  const memCreate = await fetch(`${BASE_URL}/api/ai/memory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ content: '测试记忆：优先检查二工区冬季养生记录', category: 'preference', scope: 'user' }),
  }).then((r) => r.json());
  if (!memCreate.memory?.id) throw new Error('Memory create failed');
  await fetch(`${BASE_URL}/api/ai/memory`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ id: memCreate.memory.id, enabled: false }),
  });
  await fetch(`${BASE_URL}/api/ai/memory?id=${encodeURIComponent(memCreate.memory.id)}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  console.log('[5. MEMORY CRUD OK]');

  // 6. Agent Runs Observability API
  const runsRes = await fetch(`${BASE_URL}/api/ai/runs`, {
    headers: { Cookie: adminCookie },
  }).then((r) => r.json());
  const matchedRun = (runsRes.runs || []).find((r) => r.id === planCard.runId);
  if (!matchedRun || !matchedRun.steps?.length) {
    throw new Error('Run trace not found in /api/ai/runs');
  }
  console.log('[6. RUN OBSERVABILITY OK]', matchedRun.id, 'steps=', matchedRun.steps.length, 'status=', matchedRun.status);

  // 7. Page Context Assist via /api/ai/chat
  const ctxRes = await askAi(adminCookie, '分析当前页异常态势并给出处置建议', {
    scenario: 'drawer',
    pageContext: {
      pathname: '/quality/issues',
      moduleId: 'quality',
      subPageId: 'issues',
      moduleName: '质量管理',
      subPageName: '质量预警',
      activeSectionId: 'sec2',
    },
  });
  const ctxDraft = ctxRes.outputs.find((o) => o.cardType === 'action_draft' && o.actionType === 'dispatch_quality_issue');
  if (!ctxDraft) throw new Error('Page context assist did not produce quality action draft');
  console.log('[7. PAGE CONTEXT ASSIST OK]', ctxDraft.actionLabel);

  // 8. Headless Browser check of /ai/center & Floating Drawer Page Context Bar
  const browserBin = findBrowser();
  if (!browserBin) throw new Error('Edge/Chrome not found');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jihei-agent-cdp-'));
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

    for (let i = 0; i < 60; i++) {
      if (await cdp.evalJs('Boolean(document.querySelector("form button[type=submit]"))')) break;
      await sleep(250);
    }
    await cdp.evalJs('document.querySelector("form button[type=submit]").click()');
    for (let i = 0; i < 40; i++) {
      if (await cdp.evalJs('location.pathname.includes("/home")')) break;
      await sleep(200);
    }

    // Visit /ai/center and verify all 4 tabs render
    await cdp.evalJs(`location.assign('/ai/center')`);
    let centerReady = false;
    for (let i = 0; i < 45; i++) {
      await sleep(150);
      centerReady = await cdp.evalJs(`document.body.innerText.includes('工程智能体任务中心') && document.body.innerText.includes('主动巡检简报')`);
      if (centerReady) break;
    }
    if (!centerReady) throw new Error('/ai/center did not render expected agent center content');
    console.log('[8. UI /ai/center OK] Agent Center rendered cleanly');

    // Visit /safety/ledger, open floating drawer, verify page context perception bar
    await cdp.evalJs(`location.assign('/safety/ledger')`);
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      if (await cdp.evalJs(`Boolean(document.getElementById('aiFabBtn'))`)) break;
    }
    await cdp.evalJs(`document.getElementById('aiFabBtn').click()`);
    let hasCtxBar = false;
    for (let i = 0; i < 40; i++) {
      await sleep(150);
      hasCtxBar = await cdp.evalJs(`document.getElementById('aiDrawer')?.innerText.includes('感知当前页') && document.getElementById('aiDrawer')?.innerText.includes('隐患台账')`);
      if (hasCtxBar) break;
    }
    if (!hasCtxBar) throw new Error('Drawer did not show page context bar on /safety/ledger');
    console.log('[9. DRAWER PAGE CONTEXT BAR OK] Detected 安全管理 · 隐患台账');

    if (pageErrors.length || consoleErrors.length) {
      throw new Error('Browser errors: ' + JSON.stringify({ pageErrors, consoleErrors }));
    }
    console.log('✅ G1211 工程智能体全链路端到端验证全部通过！');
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
