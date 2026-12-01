'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Square } from 'lucide-react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function speakChineseText(
  text: string,
  opts?: { rate?: number; onStart?: () => void; onEnd?: () => void }
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const clean = text
    .replace(/[#*`>_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'zh-CN';
  utter.rate = opts?.rate ?? 1.05;
  utter.onstart = () => opts?.onStart?.();
  utter.onend = () => opts?.onEnd?.();
  utter.onerror = () => opts?.onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function VoiceControlBar({
  autoSpeak,
  onToggleAutoSpeak,
  speechRate,
  onChangeSpeechRate,
  isSpeaking,
  onStopSpeaking,
  onTranscriptFinal,
  compact = false,
}: {
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  speechRate: number;
  onChangeSpeechRate: (rate: number) => void;
  isSpeaking: boolean;
  onStopSpeaking: () => void;
  onTranscriptFinal: (text: string) => void;
  compact?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [asrSupported, setAsrSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setAsrSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    setTtsSupported('speechSynthesis' in window);
    return () => {
      recRef.current?.stop();
    };
  }, []);

  function toggleListening() {
    if (typeof window === 'undefined') return;
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let finalStr = '';
      let interimStr = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) finalStr += txt;
        else interimStr += txt;
      }
      setInterimText(interimStr);
      if (finalStr.trim()) {
        setInterimText('');
        setListening(false);
        onTranscriptFinal(finalStr.trim());
      }
    };
    rec.onerror = () => {
      setListening(false);
      setInterimText('');
    };
    rec.onend = () => {
      setListening(false);
    };

    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      {asrSupported ? (
        <button
          type="button"
          onClick={toggleListening}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 cursor-pointer transition ${
            listening
              ? 'border-rose-400/75 bg-rose-500/20 text-rose-200 animate-pulse'
              : 'border-sky-400/35 bg-[#08204a]/80 text-sky-100 hover:border-cyan-300'
          }`}
          title="使用浏览器离线语音识别提问"
        >
          {listening ? <MicOff size={12} /> : <Mic size={12} />}
          <span>{listening ? '正在听写…点击停止' : compact ? '语音提问' : '语音多轮提问'}</span>
        </button>
      ) : (
        !compact && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-sky-400/20 bg-sky-950/50 px-2 py-1 text-sky-300/70">
            <MicOff size={12} />
            <span>当前浏览器不支持麦克风转写（保留文字+播报）</span>
          </span>
        )
      )}

      {ttsSupported && (
        <>
          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 cursor-pointer transition ${
              autoSpeak
                ? 'border-cyan-300/70 bg-cyan-500/20 text-cyan-200'
                : 'border-sky-400/30 bg-[#08204a]/70 text-sky-200/80 hover:border-sky-300'
            }`}
            title="自动语音播报助手回答"
          >
            {autoSpeak ? <Volume2 size={12} /> : <VolumeX size={12} />}
            <span>{autoSpeak ? '自动播报:开' : '自动播报:关'}</span>
          </button>

          {!compact && (
            <select
              aria-label="语音播报语速"
              value={String(speechRate)}
              onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
              className="rounded-lg border border-sky-400/30 bg-[#08204a]/80 px-1.5 py-1 text-sky-200 outline-none cursor-pointer"
            >
              <option value="0.9" className="bg-[#071c42]">0.9x 沉稳</option>
              <option value="1.05" className="bg-[#071c42]">1.05x 标准</option>
              <option value="1.25" className="bg-[#071c42]">1.25x 明快</option>
            </select>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/60 bg-amber-500/20 px-2 py-1 text-amber-200 cursor-pointer"
            >
              <Square size={10} />
              <span>停止播报</span>
            </button>
          )}
        </>
      )}

      {interimText && (
        <span className="text-cyan-300 truncate max-w-[220px]">识别中：{interimText}</span>
      )}
    </div>
  );
}
