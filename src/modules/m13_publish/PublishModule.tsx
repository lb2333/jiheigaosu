'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePlatformStore } from '@/lib/store/platform-store';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { OverviewSubPage } from './components/OverviewSubPage';
import { PlansSubPage } from './components/PlansSubPage';
import { ReceiptsSubPage } from './components/ReceiptsSubPage';
import { ReviewSubPage } from './components/ReviewSubPage';
import { TemplatesSubPage } from './components/TemplatesSubPage';
import type { PublishNavBridge } from './types';
import './m13.css';

let pendingNavBridge: PublishNavBridge = {};

export function PublishModule({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const selectedDate = usePlatformStore((s) => s.selectedDate);
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const showToast = usePlatformStore((s) => s.showToast);

  const [bridge] = useState<PublishNavBridge>(() => {
    const snap = { ...pendingNavBridge };
    pendingNavBridge = {};
    return snap;
  });

  useEffect(() => {
    setCesiumMode('opaque');
  }, [setCesiumMode]);

  function handleNavigate(targetSubPage: string, opts?: PublishNavBridge) {
    if (opts) {
      pendingNavBridge = { ...opts };
    }
    router.push(`/publish/${targetSubPage}`);
  }

  return (
    <section
      id="moduleStageHost"
      className="module-stage-host active mode-opaque"
    >
      <div className="px-4 pt-2.5 pb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-sky-200/85">
          <strong className="text-cyan-300">08 信息发布</strong>
          <span className="ml-2">严格区分「已下发 → 已接收 → 已确认显示(设备回读)」；宣传片与展厅介绍由系统管理内容配置维护</span>
        </span>
        <div className="flex items-center gap-2">
          <DataOriginBadge kind="live" label="设备控制须人工授权" detail="不用下发代替现场确认" />
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/system/content')}
          >
            展厅内容配置
          </button>
        </div>
      </div>
      {subPageId === 'templates' ? (
        <TemplatesSubPage
          onNavigate={handleNavigate}
          showToast={showToast}
        />
      ) : subPageId === 'review' ? (
        <ReviewSubPage
          activeSectionId={activeSectionId}
          initialSelectedOrderId={bridge.selectedOrderId}
          initialCreateWithTplId={bridge.openCreateOrderWithTplId}
          onSectionChange={setActiveSectionId}
          onNavigate={handleNavigate}
          showToast={showToast}
        />
      ) : subPageId === 'plans' ? (
        <PlansSubPage
          activeSectionId={activeSectionId}
          onSectionChange={setActiveSectionId}
          onNavigate={handleNavigate}
          showToast={showToast}
        />
      ) : subPageId === 'receipts' ? (
        <ReceiptsSubPage
          selectedDate={selectedDate}
          initialOrderId={bridge.selectedOrderId}
          initialBoardId={bridge.selectedBoardId}
          showToast={showToast}
        />
      ) : (
        <OverviewSubPage
          activeSectionId={activeSectionId}
          onSectionChange={setActiveSectionId}
          onNavigate={handleNavigate}
          showToast={showToast}
        />
      )}
    </section>
  );
}
