'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePlatformStore } from '@/lib/store/platform-store';
import { InspectionSubPage } from './components/InspectionSubPage';
import { OverviewSubPage } from './components/OverviewSubPage';
import { ParcelsSubPage } from './components/ParcelsSubPage';
import './m14.css';

interface BlacksoilNavBridge {
  parcelId?: string;
  issueId?: string;
}

let pendingNavBridge: BlacksoilNavBridge = {};

export function BlacksoilModule({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const showToast = usePlatformStore((s) => s.showToast);

  // 默认聚焦二工区（与系统原型图保持一致），当顶栏切换工区时联动更新
  const [localSectionId, setLocalSectionId] = useState<string>(activeSectionId || 'sec2');
  const [bridge] = useState<BlacksoilNavBridge>(() => {
    const snap = { ...pendingNavBridge };
    pendingNavBridge = {};
    return snap;
  });

  useEffect(() => {
    setCesiumMode('opaque');
  }, [subPageId, setCesiumMode]);

  useEffect(() => {
    if (activeSectionId) {
      setLocalSectionId(activeSectionId);
    }
  }, [activeSectionId]);

  function navigateToSubPage(target: 'overview' | 'parcels' | 'inspection', opts?: BlacksoilNavBridge) {
    if (opts) {
      pendingNavBridge = { ...opts };
    }
    router.push(`/environment/${target}`);
  }

  const normalizedSub =
    subPageId === 'compare' ? 'parcels' : subPageId;

  return (
    <section id="moduleStageHost" className="module-stage-host active mode-opaque">
      {normalizedSub === 'parcels' ? (
        <ParcelsSubPage
          sectionId={localSectionId}
          initialParcelId={bridge.parcelId}
          onSectionChange={setLocalSectionId}
          onJumpToIssue={(issueId) => navigateToSubPage('inspection', { issueId })}
          showToast={showToast}
        />
      ) : normalizedSub === 'inspection' ? (
        <InspectionSubPage
          sectionId={localSectionId}
          initialIssueId={bridge.issueId}
          onSectionChange={setLocalSectionId}
          onJumpToParcel={(parcelId) => navigateToSubPage('parcels', { parcelId })}
          showToast={showToast}
        />
      ) : (
        <OverviewSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          onJumpToParcel={(parcelId) => navigateToSubPage('parcels', { parcelId })}
          onJumpToIssue={(issueId) => navigateToSubPage('inspection', { issueId })}
          showToast={showToast}
        />
      )}
    </section>
  );
}
