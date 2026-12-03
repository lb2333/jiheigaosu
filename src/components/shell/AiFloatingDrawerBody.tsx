'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from 'ai';
import { useChat } from '@ai-sdk/react';
import { Send, Square } from 'lucide-react';
import { usePlatformStore } from '@/lib/store/platform-store';
import type { AiModelOption } from '@/lib/ai/provider';
import { DRAWER_QUICK_PROMPTS } from '@/lib/ai/quick-prompts';
import { isValidPlatformRoute } from '@/lib/ai/route-catalog';
import { AI_MODEL_STORAGE_KEY, ModelSelector } from '@/modules/m16-ai/components/ModelSelector';
import { speakChineseText, stopSpeaking, VoiceControlBar } from '@/modules/m16-ai/components/VoiceControlBar';
import { AiMessageRenderer } from '@/modules/m16-ai/components/AiMessageRenderer';

const WELCOME_MESSAGES: UIMessage[] = [
  {
    id: 'welcome-drawer',
    role: 'assistant',
    parts: [
      {
        type: 'text',
        text: '您好！我是 G1211吉黑高速建设平台 AI 助手（已接入全业务 PostgreSQL 台账与安全确认门禁）。支持跨模块全景穿透、智能预警、四大专项分析及安全模块跳转。',
      },
    ],
  },
];

/** Lazy-loaded AI chat body mounted only after the drawer has been opened. */
export function AiFloatingDrawerBody() {
  const pathname = usePathname();
  const router = useRouter();
  const [input, setInput] = useState('');
  const [models, setModels] = useState<AiModelOption[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>('qwen4-max');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.05);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const aiPageContext = usePlatformStore((s) => s.aiPageContext);
  const cesiumMode = usePlatformStore((s) => s.cesiumMode);
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const setSelectedPoiId = usePlatformStore((s) => s.setSelectedPoiId);
  const setPoiDetailVisible = usePlatformStore((s) => s.setPoiDetailVisible);
  const requestCameraTarget = usePlatformStore((s) => s.requestCameraTarget);
  const showToast = usePlatformStore((s) => s.showToast);

  const selectedModelRef = useRef(selectedModelId);
  const activeSectionRef = useRef(activeSectionId);
  const pageContextRef = useRef(aiPageContext);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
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
        if (typeof window !== 'undefined' && !window.localStorage.getItem(AI_MODEL_STORAGE_KEY) && d.defaultModelId) {
          setSelectedModelId(d.defaultModelId);
        }
      })
      .catch(() => {});
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/ai/chat',
        body: () => ({
          scenario: 'drawer',
          modelId: selectedModelRef.current,
          activeSectionId: activeSectionRef.current,
          pageContext: pageContextRef.current,
        }),
      }),
    []
  );

  const { messages, sendMessage, stop, addToolApprovalResponse, status, error } = useChat({
    transport,
    messages: WELCOME_MESSAGES,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const isBusy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isBusy]);

  function flyToTarget(
    targetType: 'overview' | 'section' | 'poi' | 'roamingStation',
    targetId: string,
    label: string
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

    const needRedirect =
      cesiumMode === 'opaque' ||
      (!pathname?.startsWith('/home/overview') && !pathname?.startsWith('/home/roaming'));

    if (needRedirect) {
      router.push('/home/overview');
      showToast(`已切换至三维沙盘并飞抵：${label}`);
    } else {
      showToast(`已联动切换三维视角：${label}`);
    }
  }

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last || last.role !== 'assistant') return;
    for (const part of last.parts) {
      if (part.type.startsWith('tool-') && 'output' in part && part.output && typeof part.output === 'object') {
        const out = part.output as Record<string, unknown>;
        if (out.clientAction === 'flyCesium' && typeof out.targetId === 'string') {
          flyToTarget(
            out.targetType as 'overview' | 'section' | 'poi' | 'roamingStation',
            out.targetId,
            String(out.label ?? out.targetId)
          );
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  function handleSend(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    sendMessage({ text: trimmed });
  }

  return (
    <>
      <div className="px-3 py-1.5 border-b border-sky-400/20 flex flex-wrap items-center justify-between gap-2 bg-[#061838]/70">
        <ModelSelector
          compact
          models={models}
          value={selectedModelId}
          onChange={setSelectedModelId}
        />
        <VoiceControlBar
          compact
          autoSpeak={autoSpeak}
          onToggleAutoSpeak={() => setAutoSpeak((v) => !v)}
          speechRate={speechRate}
          onChangeSpeechRate={setSpeechRate}
          isSpeaking={isSpeaking}
          onStopSpeaking={() => {
            stopSpeaking();
            setIsSpeaking(false);
          }}
          onTranscriptFinal={handleSend}
        />
      </div>

      {aiPageContext && (
        <div className="px-3 py-1.5 border-b border-sky-400/20 bg-[#05142e]/85 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-sky-200 truncate">
            感知当前页：<strong className="text-cyan-200">{aiPageContext.moduleName}</strong> ·{' '}
            {aiPageContext.subPageName}
          </span>
          <button
            type="button"
            onClick={() => handleSend('分析当前页异常态势并给出处置建议')}
            className="shrink-0 px-2 py-0.5 rounded border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 cursor-pointer"
          >
            诊断当前页
          </button>
        </div>
      )}

      <div className="ai-messages" id="aiMessages">
        {messages.map((m) => (
          <AiMessageRenderer
            key={m.id}
            message={m}
            actions={{
              compact: true,
              onNavigate: (href) => {
                if (isValidPlatformRoute(href)) router.push(href);
              },
              onFlyCesium: flyToTarget,
              onSpeakText: (txt) => {
                speakChineseText(txt, {
                  rate: speechRate,
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                });
              },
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
        {error ? (
          <div className="ai-msg bot" style={{ color: '#fca5a5' }}>
            AI 服务暂时无法响应（{error.message?.slice(0, 80) || '网络或登录状态异常'}），请刷新页面或切换本地引擎重试。
          </div>
        ) : null}
        <div ref={scrollEndRef} />
      </div>

      <div className="ai-quick-prompts" id="aiQuickPrompts">
        {DRAWER_QUICK_PROMPTS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.prompt}
            className="ai-chip"
            onClick={() => handleSend(p.prompt)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <form
        className="ai-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          const val = input;
          setInput('');
          handleSend(val);
        }}
      >
        <input
          id="aiInput"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入工程问题或指令，如“穿透二工区全景”..."
        />
        {isBusy ? (
          <button type="button" className="dock-btn" onClick={() => stop()}>
            <Square size={12} />
            <span>停止</span>
          </button>
        ) : (
          <button type="submit" className="dock-btn primary" id="aiSendBtn">
            <Send size={12} />
            <span>发送</span>
          </button>
        )}
      </form>
    </>
  );
}
