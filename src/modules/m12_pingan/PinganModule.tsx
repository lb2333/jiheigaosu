'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { usePlatformStore } from '@/lib/store/platform-store';
import { ShowcaseSubPage } from './components/ShowcaseSubPage';
import { TopicsSubPage } from './components/TopicsSubPage';
import './m12.css';

interface PinganNavBridge {
  selectedTopicId?: string;
}

let pendingNavBridge: PinganNavBridge = {};

export function PinganModule({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const showToast = usePlatformStore((s) => s.showToast);

  const [bridge] = useState<PinganNavBridge>(() => {
    const snap = { ...pendingNavBridge };
    pendingNavBridge = {};
    return snap;
  });

  useEffect(() => {
    setCesiumMode('opaque');
  }, [subPageId, setCesiumMode]);

  const normalizedSubPage = subPageId === 'topics' ? 'topics' : 'showcase';

  return (
    <section id="moduleStageHost" className="module-stage-host active mode-opaque">
      <div className="px-4 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-sky-200">
          <span className="font-bold text-white">05 平安百年品质工程</span>
          <span className="text-sky-300/75">· 立项 / 计划设计 / 研究执行 / 成果整理 / 验收推广五阶段示范创建</span>
        </div>
        <DataOriginBadge
          kind="live"
          label="创建咨询与课题台账"
          detail="支持课题进度矩阵展示与专题维护"
        />
      </div>
      {normalizedSubPage === 'topics' ? (
        <TopicsSubPage
          activeSectionId={activeSectionId}
          initialSelectedTopicId={bridge.selectedTopicId}
          showToast={showToast}
        />
      ) : (
        <ShowcaseSubPage
          activeSectionId={activeSectionId}
          onJumpTopics={(topicId) => {
            pendingNavBridge = { selectedTopicId: topicId };
            router.push('/pingan/topics');
          }}
          showToast={showToast}
        />
      )}
    </section>
  );
}
