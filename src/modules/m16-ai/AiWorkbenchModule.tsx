'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from 'ai';
import { useChat } from '@ai-sdk/react';
import { Bot, Sparkles, Send, Plus, Trash2, Square, Cpu } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePlatformStore } from '@/lib/store/platform-store';
import type { AiModelOption } from '@/lib/ai/provider';
import { isValidPlatformRoute } from '@/lib/ai/route-catalog';
import { SCENARIO_QUICK_PROMPTS, type QuickPromptItem, type QuickPromptTone } from '@/lib/ai/quick-prompts';
import { AI_MODEL_STORAGE_KEY, ModelSelector } from './components/ModelSelector';
import { speakChineseText, stopSpeaking, VoiceControlBar } from './components/VoiceControlBar';
import { AiMessageRenderer } from './components/AiMessageRenderer';
import { AiRightSidebar, type SandboxViewItem } from './components/AiRightSidebar';

const AiAgentCenterView = dynamic(
  () => import('./components/AiAgentCenterView').then((m) => m.AiAgentCenterView),
  { ssr: false }
);

interface ThreadRow {
  id: string;
  scenario: string;
  title: string;
  pinned: boolean;
  updatedAt: string;
}

interface StoredMsg {
  id: string;
  role: 'user' | 'assistant' | 'system';
  parts: Array<Record<string, unknown>>;
}

const TAG_TONE_CLASS: Record<QuickPromptTone, string> = {
  cyan: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200',
  emerald: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  amber: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
  sky: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
};

const SCENARIO_CONFIG: Record<
  'exhibition' | 'analysis' | 'field',
  {
    name: string;
    subtitle: string;
    contextBadge: string;
    quickPrompts: QuickPromptItem[];
    sandboxViews: SandboxViewItem[];
  }
> = {
  exhibition: {
    name: '展厅讲解',
    subtitle: '语音导览与沙盘视角联动',
    contextBadge: '平安工地 / 展厅汇报',
    quickPrompts: SCENARIO_QUICK_PROMPTS.exhibition,
    sandboxViews: [
      { id: 'sv-1', title: '二工区全段俯视', stake: 'K24+500 ~ K48+200', desc: '二工区走廊与重点场站群', targetType: 'section', targetId: 'sec2', img: '/assets/corridor_aerial.jpg' },
      { id: 'sv-2', title: '桥梁示例A 主跨架设', stake: 'K34+280', desc: '预制箱梁 56/80 片架设现场', targetType: 'poi', targetId: 'bridgeA', img: '/assets/milestone_after.jpg' },
      { id: 'sv-3', title: '梁场示例A 智慧生产区', stake: 'K35+120', desc: '智能张拉与压浆标准化示范', targetType: 'poi', targetId: 'beamYardA', img: '/assets/showcase_viaduct.jpg' },
    ],
  },
  analysis: {
    name: '管理研判',
    subtitle: '跨模块穿透、预警解读与四大专项分析',
    contextBadge: '梁场 / 质量 / 进度 / 备料',
    quickPrompts: SCENARIO_QUICK_PROMPTS.analysis,
    sandboxViews: [
      { id: 'sv-a1', title: '一工区起点段', stake: 'BK0+000', desc: '路基交验与底基层施工', targetType: 'section', targetId: 'sec1', img: '/assets/corridor_aerial.jpg' },
      { id: 'sv-a2', title: '拌合站示例A', stake: 'K33+860', desc: 'C50 混凝土配合比动态监测', targetType: 'poi', targetId: 'batchPlantA', img: '/assets/showcase_viaduct.jpg' },
    ],
  },
  field: {
    name: '一线办理',
    subtitle: '分步办理引导与可控指令门禁',
    contextBadge: '现场工程师 / 人工确认闭环',
    quickPrompts: SCENARIO_QUICK_PROMPTS.field,
    sandboxViews: [
      { id: 'sv-f1', title: '桥梁示例A 作业面', stake: 'K34+280', desc: '01号摄像机在线盯控', targetType: 'poi', targetId: 'bridgeA', img: '/assets/milestone_after.jpg' },
      { id: 'sv-f2', title: '四工区跨河中桥', stake: 'K72+800 ~ K96+000', desc: '本月重点盯控盖梁浇筑', targetType: 'section', targetId: 'sec4', img: '/assets/milestone_before.jpg' },
    ],
  },
};

export function AiWorkbenchModule({ subPageId }: { subPageId: string }) {
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);

  useEffect(() => {
    setCesiumMode('opaque');
  }, [setCesiumMode]);

  if (subPageId === 'center') {
    return <AiAgentCenterView />;
  }

  return <AiChatScenarioWorkbench subPageId={subPageId} />;
}

function AiChatScenarioWorkbench({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const scenario: 'exhibition' | 'analysis' | 'field' =
    subPageId === 'analysis' || subPageId === 'field' ? subPageId : 'exhibition';
  const cfg = SCENARIO_CONFIG[scenario];

  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const aiPageContext = usePlatformStore((s) => s.aiPageContext);
  const aiUnreadPatrolCount = usePlatformStore((s) => s.aiUnreadPatrolCount);
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const setSelectedPoiId = usePlatformStore((s) => s.setSelectedPoiId);
  const setPoiDetailVisible = usePlatformStore((s) => s.setPoiDetailVisible);
  const requestCameraTarget = usePlatformStore((s) => s.requestCameraTarget);
  const showToast = usePlatformStore((s) => s.showToast);

  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [messagesByThread, setMessagesByThread] = useState<Record<string, StoredMsg[]>>({});
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [models, setModels] = useState<AiModelOption[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>('qwen4-max');
  const [hasRemoteProvider, setHasRemoteProvider] = useState(false);
  const [input, setInput] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.05);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdRef = useRef<string>('');
  const activeThreadRef = useRef(activeThreadId);
  const selectedModelRef = useRef(selectedModelId);
  const activeSectionRef = useRef(activeSectionId);
  const pageContextRef = useRef(aiPageContext);

  activeThreadRef.current = activeThreadId;
  selectedModelRef.current = selectedModelId;
  activeSectionRef.current = activeSectionId;
  pageContextRef.current = aiPageContext;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(AI_MODEL_STORAGE_KEY);
      if (saved) setSelectedModelId(saved);
    }
    fetch('/api/ai/provider-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (Array.isArray(d.models)) setModels(d.models);
        setHasRemoteProvider(Boolean(d.hasRemoteProvider));
        if (typeof window !== 'undefined' && !window.localStorage.getItem(AI_MODEL_STORAGE_KEY) && d.defaultModelId) {
          setSelectedModelId(d.defaultModelId);
        }
      })
      .catch(() => {});
  }, []);

  async function loadThreads(targetScenario: string) {
    const res = await fetch(`/api/ai/threads?scenario=${encodeURIComponent(targetScenario)}`);
    if (!res.ok) return;
    const d = await res.json();
    const list: ThreadRow[] = d.threads ?? [];
    setThreads(list);
    setMessagesByThread(d.messagesByThread ?? {});
    if (list.length) {
      setActiveThreadId((prev) => (list.some((t) => t.id === prev) ? prev : list[0].id));
    } else {
      setActiveThreadId('');
    }
  }

  useEffect(() => {
    loadThreads(scenario);
  }, [scenario]);

  const initialMessages = useMemo<UIMessage[]>(() => {
    const raw = messagesByThread[activeThreadId] ?? [];
    return raw.map((m) => ({
      id: m.id,
      role: m.role,
      parts: (m.parts as UIMessage['parts']) ?? [{ type: 'text', text: '' }],
    }));
  }, [activeThreadId, messagesByThread]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/ai/chat',
        body: () => ({
          scenario,
          threadId: activeThreadRef.current || undefined,
          modelId: selectedModelRef.current,
          activeSectionId: activeSectionRef.current,
          pageContext: pageContextRef.current,
        }),
      }),
    [scenario]
  );

  const {
    messages,
    setMessages,
    sendMessage,
    stop,
    addToolApprovalResponse,
    status,
  } = useChat({
    id: activeThreadId || `sc-${scenario}`,
    transport,
    messages: initialMessages,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages, setMessages]);

  const isBusy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isBusy]);

  function flyToTarget(
    targetType: 'overview' | 'section' | 'poi' | 'roamingStation',
    targetId: string,
    label: string,
    navigateIfOpaque = true
  ) {
    if (targetType === 'overview') {
      setActiveSectionId(null);
    } else if (targetType === 'section') {
      setActiveSectionId(targetId);
    } else if (targetType === 'poi') {
      setSelectedPoiId(targetId);
      setPoiDetailVisible(true);
    }
    requestCameraTarget({ targetType, targetId, label });
    if (navigateIfOpaque) {
      router.push('/home/overview');
      showToast(`已切换至三维沙盘并飞抵：${label}`);
    } else {
      showToast(`已预置三维视角：${label}`);
    }
  }

  // Handle cesium fly tool outputs automatically & auto-speak when enabled
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last || last.role !== 'assistant') return;

    for (const part of last.parts) {
      if (part.type.startsWith('tool-') && 'output' in part && part.output && typeof part.output === 'object') {
        const out = part.output as Record<string, unknown>;
        if (out.clientAction === 'flyCesium' && typeof out.targetId === 'string') {
          const tt = out.targetType as 'overview' | 'section' | 'poi' | 'roamingStation';
          flyToTarget(tt, out.targetId, String(out.label ?? out.targetId), false);
        }
      }
    }

    if (autoSpeak && !isBusy && last.id !== lastSpokenIdRef.current) {
      const fullText = last.parts
        .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
        .map((p) => p.text)
        .join(' ')
        .trim();
      if (fullText) {
        lastSpokenIdRef.current = last.id;
        speakChineseText(fullText, {
          rate: speechRate,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, isBusy, autoSpeak, speechRate]);

  async function handleNewThread() {
    const res = await fetch('/api/ai/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenario,
        title: `${cfg.name}新会话 ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      await loadThreads(scenario);
      if (d.thread?.id) setActiveThreadId(d.thread.id);
    }
  }

  async function handleDeleteThread(id: string) {
    await fetch(`/api/ai/threads?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    await loadThreads(scenario);
  }

  function handleSend(text: string) {
    const t = text.trim();
    if (!t || isBusy) return;
    sendMessage({ text: t });
  }

  function handleSpeak(text: string) {
    speakChineseText(text, {
      rate: speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }

  const isLocalSelected = selectedModelId === 'local-db' || !hasRemoteProvider;

  return (
    <section className="module-stage-host active mode-opaque" id="moduleStageHost">
      <div className="w-full h-full p-4 pb-6 flex flex-col gap-3 text-[#f1f7ff]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0a2656]/95 to-[#081e44]/90 border border-cyan-400/35">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-300/55 text-cyan-300 text-xs font-bold">
              <Bot size={14} />
              12. AI小助手 · {cfg.name}
            </span>
            <span className="text-xs text-sky-200">{cfg.subtitle}</span>
            <StatusBadge text={cfg.contextBadge} tone="info" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ModelSelector
              models={models}
              value={selectedModelId}
              onChange={(m) => {
                setSelectedModelId(m);
                showToast(`已切换 AI 推理引擎：${m === 'local-db' ? '本地 PostgreSQL 全业务引擎' : m}`);
              }}
            />
            <StatusBadge
              text={isLocalSelected ? '本地同构剧本引擎' : '多模型自动容灾'}
              tone={isLocalSelected ? 'warn' : 'ok'}
            />
            <button
              type="button"
              onClick={() => router.push('/ai/center')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs text-cyan-100 cursor-pointer"
            >
              <Cpu size={12} />
              <span>智能体中心</span>
              {aiUnreadPatrolCount > 0 ? (
                <span className="px-1.5 rounded-full bg-amber-500/80 text-white text-[10px] font-mono">
                  {aiUnreadPatrolCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left Threads & Quick Prompts */}
          <GlassPanel
            title="会话列表"
            className="lg:col-span-3 flex flex-col min-h-0"
            bodyClassName="flex flex-col gap-2.5 overflow-y-auto min-h-0"
            headerRight={
              <button type="button" className="dock-btn primary" onClick={handleNewThread}>
                <Plus size={12} />
                <span>新建</span>
              </button>
            }
          >
            <div className="space-y-1.5">
              {threads.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                    t.id === activeThreadId
                      ? 'bg-sky-500/25 border-cyan-300/70 text-white'
                      : 'bg-sky-950/60 border-sky-400/25 text-sky-200 hover:border-sky-300/50'
                  }`}
                >
                  <span className="truncate font-medium">{t.title}</span>
                  <button
                    type="button"
                    className="opacity-70 hover:opacity-100 text-sky-300"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteThread(t.id);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-sky-400/20">
              <div className="text-[11.5px] font-semibold text-cyan-300 mb-2 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles size={13} />
                  <span>场景快捷指令</span>
                </span>
                <span className="text-[10px] text-sky-300/75">{cfg.quickPrompts.length} 项</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {cfg.quickPrompts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.prompt}
                    className="flex items-center gap-2 text-left px-2.5 py-2 rounded-lg bg-[#092452]/80 border border-sky-400/30 hover:border-cyan-300 text-xs text-sky-100 cursor-pointer transition"
                    onClick={() => handleSend(item.prompt)}
                  >
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${TAG_TONE_CLASS[item.tone]}`}
                    >
                      {item.tag}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </GlassPanel>

          {/* Center Chat Stream */}
          <GlassPanel
            title="智能交互工作区"
            subtitle="AI SDK v7 · 可信溯源与可控门禁"
            className="lg:col-span-6 flex flex-col min-h-0"
            bodyClassName="flex flex-col min-h-0 flex-1"
            headerRight={
              <VoiceControlBar
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
                speechRate={speechRate}
                onChangeSpeechRate={setSpeechRate}
                isSpeaking={isSpeaking}
                onStopSpeaking={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
                onTranscriptFinal={(txt) => handleSend(txt)}
              />
            }
          >
            <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1 mb-3">
              {messages.length === 0 && (
                <div className="rounded-xl border border-cyan-400/25 bg-[#082049]/65 p-4 text-xs text-sky-200 leading-relaxed space-y-2.5">
                  <div>
                    您好！我是 G1211 吉黑高速工程智能助手。支持 <strong className="text-cyan-200">自然语言查库与安全跳转</strong>、
                    <strong className="text-cyan-200">跨模块全景穿透</strong>、<strong className="text-cyan-200">智能预警归因</strong>、
                    <strong className="text-cyan-200">梁场/质量/进度/备料四大专项分析</strong>、<strong className="text-cyan-200">展厅分幕语音导览</strong> 与
                    <strong className="text-amber-200">受控设备人工确认执行</strong>。
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cfg.quickPrompts.slice(0, 4).map((item) => (
                      <button
                        key={`empty-${item.id}`}
                        type="button"
                        onClick={() => handleSend(item.prompt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1 text-[11px] text-cyan-100 cursor-pointer"
                      >
                        <span>[{item.tag}]</span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <AiMessageRenderer
                  key={m.id}
                  message={m}
                  actions={{
                    onNavigate: (href) => {
                      if (isValidPlatformRoute(href)) router.push(href);
                    },
                    onFlyCesium: (targetType, targetId, label) =>
                      flyToTarget(targetType, targetId, label, true),
                    onSpeakText: handleSpeak,
                    onApproveTool: (approvalId, approved) =>
                      addToolApprovalResponse({
                        id: approvalId,
                        approved,
                        reason: approved ? '操作员人工确认执行' : '操作员拒绝执行',
                      }),
                    onAskPrompt: handleSend,
                  }}
                />
              ))}
              <div ref={scrollEndRef} />
            </div>

            <form
              className="flex items-center gap-2 pt-2 border-t border-sky-400/25"
              onSubmit={(e) => {
                e.preventDefault();
                const val = input;
                setInput('');
                handleSend(val);
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`在「${cfg.name}」场景提问，支持全景穿透、四大专项与可控指令...`}
                className="flex-1 h-10 px-3.5 rounded-lg bg-[#06183a] border border-sky-400/45 text-sm text-white outline-none focus:border-cyan-300"
              />
              {isBusy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  className="h-10 px-4 rounded-lg bg-amber-600/85 border border-amber-300/60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Square size={12} />
                  <span>停止</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-gradient-to-b from-sky-500 to-blue-600 border border-sky-300/60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} />
                  <span>发送</span>
                </button>
              )}
            </form>
          </GlassPanel>

          <AiRightSidebar
            scenario={scenario}
            sandboxViews={cfg.sandboxViews}
            onSendPrompt={handleSend}
            onFlyView={(sv) => flyToTarget(sv.targetType, sv.targetId, sv.title, true)}
            onGoOverview={() => router.push('/home/overview')}
          />
        </div>
      </div>
    </section>
  );
}
