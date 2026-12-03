'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bot, LogOut, UserCheck } from 'lucide-react';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { preloadModule } from '@/components/shell/ModuleStageLoader';
import { usePlatformStore } from '@/lib/store/platform-store';
import { getGlobalCesiumEngine } from '@/lib/cesium/engine';
import { authClient } from '@/lib/auth-client';

export function TopHeader({
  userName,
  userRole,
}: {
  userName?: string | null;
  userRole?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const showToast = usePlatformStore((s) => s.showToast);

  const segments = pathname.split('/').filter(Boolean);
  const currentModId = segments[0] || 'home';
  const topMods = MODULE_REGISTRY.filter((m) => m.showInTopNav);

  async function handleSignOut() {
    usePlatformStore.getState().resetDemoState();
    await authClient.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="top-header">
      <div
        className="brand-area"
        id="brandHomeBtn"
        title="返回综合首页全线视图"
        onMouseEnter={() => preloadModule('home')}
        onClick={() => {
          setActiveSectionId(null);
          const ces = getGlobalCesiumEngine();
          if (ces.ready) ces.flyToOverview(1.2);
          router.push('/home/overview');
          showToast('已返回综合首页全线三维总览视图');
        }}
      >
        <svg className="brand-logo" viewBox="0 0 42 32" fill="none">
          <defs>
            <linearGradient id="gBrandNext" x1="0" y1="0" x2="42" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38f2ff" />
              <stop offset="100%" stopColor="#1d8aff" />
            </linearGradient>
          </defs>
          <path d="M3 26C9 15 19 8 38 6" stroke="url(#gBrandNext)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M7 28L18 13H24L35 28H26L21 19L16 28H7Z" fill="url(#gBrandNext)" opacity="0.92" />
          <path d="M21 14V27" stroke="#071a38" strokeWidth="1.8" strokeDasharray="3 2.5" />
        </svg>
        <div className="brand-text">
          <span className="brand-title">G1211吉黑高速明水至北安段</span>
          <span className="brand-subtitle">明北项目展厅综合管理平台</span>
        </div>
      </div>

      <nav className="main-nav" id="mainNav">
        {topMods.map((m) => {
          const defaultSub = m.subPages[0]?.id ?? 'overview';
          const isActive = currentModId === m.id;
          const isReserved = m.id === 'operations';
          return (
            <Link
              key={m.id}
              href={`/${m.id}/${defaultSub}`}
              title={`${m.code} ${m.name}`}
              className={`main-nav-item ${isActive ? 'active' : ''} ${isReserved ? 'ops-reserved' : ''}`}
              data-mod={m.id}
              onMouseEnter={() => preloadModule(m.id)}
              onFocus={() => preloadModule(m.id)}
            >
              {m.shortName ?? m.name}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        <Link
          id="topAiWorkbenchBtn"
          href="/ai/exhibition"
          title="12. AI 小助手工作台（展厅讲解 / 管理研判 / 一线办理）"
          onMouseEnter={() => preloadModule('ai')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border whitespace-nowrap transition ${
            currentModId === 'ai'
              ? 'border-cyan-300/80 bg-cyan-500/25 text-white font-semibold'
              : 'border-cyan-400/35 bg-slate-950/70 text-cyan-200 hover:border-cyan-300/70 hover:text-white'
          }`}
        >
          <Bot size={12} className="text-cyan-300 shrink-0" />
          <span>AI助手</span>
        </Link>
        {userName ? (
          <>
            <span
              title={userRole ? `${userName} [${userRole}]` : userName}
              className="hidden min-[1660px]:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] bg-slate-950/70 border border-sky-300/25 text-sky-100 whitespace-nowrap"
            >
              <UserCheck size={12} className="text-sky-300 shrink-0" />
              <span>{userName.replace(/\s*[（(][^）)]*[）)]\s*/g, '').trim() || userName}</span>
              {userRole ? (
                <span className="text-sky-300/90 font-semibold">· {userRole}</span>
              ) : null}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              title="退出登录"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-sky-300/25 bg-slate-950/65 text-sky-200 hover:border-sky-300/65 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <LogOut size={12} />
              <span className="hidden sm:inline">退出</span>
            </button>
          </>
        ) : null}
      </div>
    </header>
  );
}
