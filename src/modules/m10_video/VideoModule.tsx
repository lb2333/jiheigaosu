'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePlatformStore } from '@/lib/store/platform-store';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { DirectorySubPage } from './components/DirectorySubPage';
import { PatrolSubPage } from './components/PatrolSubPage';
import { PlaybackSubPage } from './components/PlaybackSubPage';
import { AirGroundSubPage } from './components/AirGroundSubPage';
import { AiAnalysisSubPage } from './components/AiAnalysisSubPage';
import './m10.css';

interface VideoNavBridge {
  patrolCamId?: string;
  playbackCamId?: string;
  playbackDate?: string;
  playbackClipIdx?: number;
  playbackSecInClip?: number;
}

let pendingVideoNav: VideoNavBridge = {};

export function VideoModule({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const showToast = usePlatformStore((s) => s.showToast);

  const [liveClockSec, setLiveClockSec] = useState(10 * 3600 + 45 * 60 + 12);
  const [bridge] = useState<VideoNavBridge>(() => {
    const snap = { ...pendingVideoNav };
    pendingVideoNav = {};
    return snap;
  });

  useEffect(() => {
    setCesiumMode('opaque');
  }, [subPageId, setCesiumMode]);

  // 1Hz live HUD clock shared across live surveillance views, cleaned up on unmount
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveClockSec((prev) => prev + 1);
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  function navigateTo(targetSubPage: string, opts?: VideoNavBridge) {
    if (opts) {
      pendingVideoNav = { ...opts };
    }
    if (targetSubPage === 'ai_analysis') {
      router.push('/safety/ai_alert');
      return;
    }
    router.push(`/safety/video-${targetSubPage}`);
  }

  return (
    <section id="moduleStageHost" className="module-stage-host active mode-opaque">
      <div className="px-4 pt-2 pb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-sky-200/85">
          <strong className="text-cyan-300">04 安全管理 · 视频监控</strong>
          <span className="ml-2">按安全用途筛选固定视频与空地联动取证</span>
        </span>
        <DataOriginBadge
          kind="live"
          label="同一视频源按安全用途筛选"
          detail="与进度/质量不重复取证"
        />
      </div>
      {subPageId === 'patrol' ? (
        <PatrolSubPage
          activeSectionId={activeSectionId}
          liveClockSec={liveClockSec}
          initialCamId={bridge.patrolCamId}
          onOpenDirectory={() => navigateTo('directory')}
          showToast={showToast}
        />
      ) : subPageId === 'playback' ? (
        <PlaybackSubPage
          activeSectionId={activeSectionId}
          initialCamId={bridge.playbackCamId}
          initialDate={bridge.playbackDate}
          initialClipIdx={bridge.playbackClipIdx}
          initialSecInClip={bridge.playbackSecInClip}
          onJumpSafety={() => router.push('/safety/overview')}
          showToast={showToast}
        />
      ) : subPageId === 'airground' ? (
        <AirGroundSubPage
          activeSectionId={activeSectionId}
          onOpenPlayback={(camId, date) =>
            navigateTo('playback', {
              playbackCamId: camId,
              playbackDate: date,
              playbackClipIdx: 1,
              playbackSecInClip: 752,
            })
          }
          onJumpUav={() => router.push('/safety/uav-ai')}
          onJumpSafety={() => router.push('/safety/overview')}
          showToast={showToast}
        />
      ) : subPageId === 'ai_analysis' ? (
        <AiAnalysisSubPage activeSectionId={activeSectionId} showToast={showToast} />
      ) : (
        <DirectorySubPage
          activeSectionId={activeSectionId}
          liveClockSec={liveClockSec}
          onGoPatrol={(camId) => navigateTo('patrol', { patrolCamId: camId })}
          onGoPlayback={(camId) =>
            navigateTo('playback', { playbackCamId: camId })
          }
          showToast={showToast}
        />
      )}
    </section>
  );
}
