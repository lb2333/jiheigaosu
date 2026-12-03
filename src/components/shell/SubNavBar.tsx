'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Check, ChevronDown, LayoutGrid, MapPin, Search } from 'lucide-react';
import { DATE_PRESETS, getModuleDef, getSubPageGroup, MODULE_REGISTRY } from '@/lib/modules/registry';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { usePlatformStore } from '@/lib/store/platform-store';
import { getGlobalCesiumEngine } from '@/lib/cesium/engine';

function formatClockTime(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function SubNavBar() {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);
  const currentModId = segments[0] || 'home';
  const mod = getModuleDef(currentModId) ?? MODULE_REGISTRY[0];
  const currentSubId = segments[1] || mod.subPages[0]?.id || 'overview';

  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const toggleSectionId = usePlatformStore((s) => s.toggleSectionId);
  const selectedDate = usePlatformStore((s) => s.selectedDate);
  const setSelectedDate = usePlatformStore((s) => s.setSelectedDate);
  const cesiumMode = usePlatformStore((s) => s.cesiumMode);
  const setCmdkOpen = usePlatformStore((s) => s.setCmdkOpen);
  const openModal = usePlatformStore((s) => s.openModal);
  const showToast = usePlatformStore((s) => s.showToast);
  const hydrateSession = usePlatformStore((s) => s.hydrateSession);

  const [matrixOpen, setMatrixOpen] = useState(false);
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const [compactSections, setCompactSections] = useState(() => Boolean(mod.subGroups?.length));
  const [clockTime, setClockTime] = useState<string>('');

  const subHeaderRef = useRef<HTMLDivElement | null>(null);
  const groupsRef = useRef<HTMLDivElement | null>(null);
  const matrixWrapRef = useRef<HTMLDivElement | null>(null);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLDivElement | null>(null);
  const sectionFiltersRef = useRef<HTMLDivElement | null>(null);
  const sectionMenuRef = useRef<HTMLDivElement | null>(null);
  const inlineNeededWidthRef = useRef(430);
  const compactRef = useRef(compactSections);

  const totalPagesCount = MODULE_REGISTRY.reduce((sum, m) => sum + m.subPages.length, 0);
  const activeGroup = getSubPageGroup(mod, currentSubId);
  const visibleSubPages = activeGroup
    ? mod.subPages.filter((s) => activeGroup.subPageIds.includes(s.id))
    : mod.subPages;

  const showSectionControl = !['traffic', 'quality', 'operations', 'system', 'ai'].includes(mod.id);
  const activeSection = STATIC_WORK_SECTIONS.find((s) => s.id === activeSectionId) ?? null;

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    setClockTime(formatClockTime(new Date()));
    const timer = window.setInterval(() => {
      setClockTime(formatClockTime(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMatrixOpen(false);
    setSectionMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!matrixOpen && !sectionMenuOpen) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (matrixOpen && matrixWrapRef.current && !matrixWrapRef.current.contains(target)) {
        setMatrixOpen(false);
      }
      if (sectionMenuOpen && sectionMenuRef.current && !sectionMenuRef.current.contains(target)) {
        setSectionMenuOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMatrixOpen(false);
        setSectionMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [matrixOpen, sectionMenuOpen]);

  const evaluateCompactMode = useCallback(() => {
    if (!showSectionControl) return;
    const hdr = subHeaderRef.current;
    const tabsEl = tabsRef.current;
    const metaEl = metaRef.current;
    const sfEl = sectionFiltersRef.current;
    if (!hdr || !tabsEl || !metaEl || !sfEl) return;

    const hdrCs = getComputedStyle(hdr);
    if (hdrCs.display === 'none' || getComputedStyle(sfEl).display === 'none') return;

    const padX = (parseFloat(hdrCs.paddingLeft) || 0) + (parseFloat(hdrCs.paddingRight) || 0);
    const gap = parseFloat(hdrCs.columnGap || hdrCs.gap) || 12;
    const groupsW = groupsRef.current ? groupsRef.current.getBoundingClientRect().width : 0;
    const tabsCs = getComputedStyle(tabsEl);
    const tabsGap = parseFloat(tabsCs.columnGap || tabsCs.gap) || 4;
    const tabKids = Array.from(tabsEl.children) as HTMLElement[];
    const tabsW = tabKids.length
      ? tabKids.reduce((acc, el) => acc + el.getBoundingClientRect().width, 0) +
        Math.max(0, tabKids.length - 1) * tabsGap
      : 0;
    const metaW = metaEl.getBoundingClientRect().width;
    // Children inside .sub-header when section control is visible:
    // [optional sub-groups-bar], sub-tabs, divider, section-filters, divider, header-meta
    const childCount = (groupsRef.current ? 1 : 0) + 5;
    const dividersAndGaps = 2 + (childCount - 1) * gap;
    const available = hdr.clientWidth - padX - groupsW - tabsW - metaW - dividersAndGaps;

    if (!compactRef.current) {
      const pills = Array.from(sfEl.querySelectorAll<HTMLElement>('.section-pill'));
      if (pills.length > 0) {
        const sfCs = getComputedStyle(sfEl);
        const pillGap = parseFloat(sfCs.columnGap || sfCs.gap) || 6;
        const pillsSum = pills.reduce((acc, el) => acc + el.getBoundingClientRect().width, 0);
        inlineNeededWidthRef.current = pillsSum + Math.max(0, pills.length - 1) * pillGap;

        const sfRect = sfEl.getBoundingClientRect();
        const hasClippedPill = pills.some((el) => {
          const r = el.getBoundingClientRect();
          return r.left < sfRect.left - 0.5 || r.right > sfRect.right + 0.5;
        });

        if (hasClippedPill || available < inlineNeededWidthRef.current + 8) {
          compactRef.current = true;
          setCompactSections(true);
        }
      }
    } else if (available >= inlineNeededWidthRef.current + 28) {
      compactRef.current = false;
      setCompactSections(false);
      setSectionMenuOpen(false);
    }
  }, [showSectionControl]);

  useLayoutEffect(() => {
    evaluateCompactMode();
  }, [pathname, mod.id, activeGroup?.id, showSectionControl, visibleSubPages.length, compactSections, Boolean(clockTime), evaluateCompactMode]);

  useEffect(() => {
    const hdr = subHeaderRef.current;
    if (!hdr) return;
    const handleResize = () => evaluateCompactMode();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(hdr);
    }
    window.addEventListener('resize', handleResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [evaluateCompactMode]);

  function handleSectionClick(secId: string) {
    const next = toggleSectionId(secId);
    const ces = getGlobalCesiumEngine();
    const cesVisible = cesiumMode !== 'opaque';
    if (!next) {
      if (cesVisible && ces.ready) ces.flyToOverview(1.2);
      showToast('已恢复全线（一至六工区）汇总视图');
    } else {
      const sec = STATIC_WORK_SECTIONS.find((s) => s.id === next);
      if (cesVisible && ces.ready) ces.flyToSection(next);
      if (sec) {
        showToast(cesVisible ? `已三维飞抵 ${sec.name}（${sec.stake}）` : `已筛选 ${sec.name}（${sec.stake}）数据`);
      }
    }
  }

  function handleClearSection() {
    setActiveSectionId(null);
    const ces = getGlobalCesiumEngine();
    if (cesiumMode !== 'opaque' && ces.ready) {
      ces.flyToOverview(1.2);
    }
    setSectionMenuOpen(false);
    showToast('已恢复全线（一至六工区）汇总视图');
  }

  function handleDateCycle() {
    const idx = DATE_PRESETS.findIndex((d) => d.date === selectedDate);
    const next = DATE_PRESETS[(idx + 1) % DATE_PRESETS.length];
    setSelectedDate(next.date);
    showToast(`已切换统计基准日期：${next.date}（${next.label}）`);
  }

  function handlePlatformInfoModal() {
    const nativeCount = MODULE_REGISTRY.filter((m) => m.mode === 'native').length;
    const totalPages = MODULE_REGISTRY.reduce((sum, m) => sum + m.subPages.length, 0);
    openModal('吉黑高速明北项目展厅综合管理平台 · 13 模块全栈状态', [
      {
        type: 'paragraph',
        text: `平台按 2026-12-01 开发框架收敛为 ${MODULE_REGISTRY.length} 个业务主线模块 / ${totalPages} 个规范页面，实现 Next.js 16 + PostgreSQL 16 + Better Auth RBAC + Vercel AI SDK + 持久化 CesiumJS 100% 原生全栈运行。`,
      },
      {
        type: 'stats',
        items: [
          {
            label: '原生 React 全栈模块',
            value: `${nativeCount} / ${MODULE_REGISTRY.length} 个一级模块（${totalPages} 页）`,
          },
          { label: '跨主线影像底座', value: '进度 / 质量 / 安全一源多用不重复取证' },
          { label: '统计基准日期', value: selectedDate },
        ],
      },
      {
        type: 'resetDemoFooter',
        hint: '支持一键清理本地偏好缓存并重置全线总览视图',
        buttonLabel: '一键重置演示状态',
      },
    ]);
  }

  return (
    <div
      ref={subHeaderRef}
      className={`sub-header ${!showSectionControl ? 'no-section-pills' : compactSections ? 'compact-section-pills' : ''}`}
    >
      {mod.subGroups?.length ? (
        <div ref={groupsRef} className="sub-groups-bar" role="tablist" aria-label={`${mod.name}二级分组`}>
          {mod.subGroups.map((g) => {
            const isGroupActive = activeGroup?.id === g.id;
            const targetSub = g.subPageIds[0];
            return (
              <Link
                key={g.id}
                href={`/${mod.id}/${targetSub}`}
                className={`sub-group-pill ${isGroupActive ? 'active' : ''}`}
              >
                <span>{g.label}</span>
                <span className="sub-group-count">{g.subPageIds.length}</span>
              </Link>
            );
          })}
          {mod.subPages.length > 8 ? (
            <div ref={matrixWrapRef} className="relative">
              <button
                type="button"
                className={`sub-matrix-btn ${matrixOpen ? 'active' : ''}`}
                title={`展开${mod.name}全部 ${mod.subPages.length} 页直达矩阵`}
                onClick={() => {
                  setSectionMenuOpen(false);
                  setMatrixOpen((o) => !o);
                }}
              >
                <LayoutGrid size={12} />
                <span>全览({mod.subPages.length})</span>
              </button>
              {matrixOpen ? (
                <div className="sub-matrix-popover">
                  {mod.subGroups.map((g) => (
                    <div key={`mat-${g.id}`} className="sub-matrix-section">
                      <div className="sub-matrix-title">
                        {g.label}（{g.subPageIds.length}）
                      </div>
                      <div className="sub-matrix-grid">
                        {g.subPageIds.map((sid) => {
                          const sDef = mod.subPages.find((sp) => sp.id === sid);
                          if (!sDef) return null;
                          return (
                            <Link
                              key={`mat-link-${sid}`}
                              href={`/${mod.id}/${sDef.id}`}
                              className={`sub-matrix-link ${sDef.id === currentSubId ? 'active' : ''}`}
                              onClick={() => setMatrixOpen(false)}
                            >
                              {sDef.name}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          <span className="sub-group-divider" />
        </div>
      ) : null}

      <div ref={tabsRef} className="sub-tabs" id="subTabs">
        {visibleSubPages.map((p, idx) => {
          const isActive = p.id === currentSubId;
          const isGold = isActive && mod.id === 'home' && (p.id === 'overview' || p.id === 'showcase');
          return (
            <span key={p.id} className="inline-flex items-center shrink-0">
              {idx > 0 ? <span className="sub-tab-divider" /> : null}
              <Link
                href={`/${mod.id}/${p.id}`}
                className={`sub-tab-btn ${isActive ? 'active' : ''} ${isGold ? 'gold-text' : ''}`}
                data-page={p.id}
              >
                {p.name}
              </Link>
            </span>
          );
        })}
      </div>

      {showSectionControl ? (
        <>
          <span className="sub-group-divider" />

          <div
            ref={sectionFiltersRef}
            className={`section-filters ${compactSections ? 'is-compact' : ''}`}
            id="sectionFilters"
          >
            {compactSections ? (
              <div ref={sectionMenuRef} className="section-dropdown-wrap">
                <button
                  type="button"
                  id="sectionDropdownBtn"
                  className={`section-dropdown-btn ${activeSection ? 'active' : ''} ${sectionMenuOpen ? 'open' : ''}`}
                  aria-expanded={sectionMenuOpen}
                  aria-haspopup="listbox"
                  title={activeSection ? `当前工区：${activeSection.name}（${activeSection.stake}）` : '点击切换一至六工区或全线视角'}
                  onClick={() => {
                    setMatrixOpen(false);
                    setSectionMenuOpen((o) => !o);
                  }}
                >
                  <MapPin size={13} />
                  <span>{activeSection ? activeSection.name : '全部工区'}</span>
                  <ChevronDown size={13} className="section-dropdown-chevron" />
                </button>
                {sectionMenuOpen ? (
                  <div
                    className="section-dropdown-popover"
                    id="sectionDropdownPopover"
                    role="listbox"
                    aria-label="切换工区"
                  >
                    <div className="section-dropdown-header">
                      <span>工区视角筛选</span>
                      <span className="section-dropdown-hint">
                        {activeSection ? activeSection.stake : '全线 K0~K125'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`section-dropdown-all ${!activeSectionId ? 'active' : ''}`}
                      data-sec="all"
                      onClick={handleClearSection}
                    >
                      <span>全线总览（一至六工区）</span>
                      {!activeSectionId ? <Check size={13} /> : null}
                    </button>
                    <div className="section-dropdown-grid">
                      {STATIC_WORK_SECTIONS.map((s) => {
                        const isSecActive = activeSectionId === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className={`section-dropdown-item ${isSecActive ? 'active' : ''}`}
                            data-sec={s.id}
                            onClick={() => {
                              handleSectionClick(s.id);
                              setSectionMenuOpen(false);
                            }}
                          >
                            <span className="section-dropdown-item-text">
                              <span className="section-dropdown-name">{s.name}</span>
                              <span className="section-dropdown-stake">{s.stake}</span>
                            </span>
                            {isSecActive ? <Check size={13} /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              STATIC_WORK_SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`section-pill ${activeSectionId === s.id ? 'active' : ''}`}
                  data-sec={s.id}
                  onClick={() => handleSectionClick(s.id)}
                >
                  {s.name}
                </button>
              ))
            )}
          </div>
        </>
      ) : null}

      <span className="sub-group-divider" />

      <div ref={metaRef} className="header-meta">
        <button
          type="button"
          className="cmdk-trigger-btn"
          id="cmdkTriggerBtn"
          title={`快捷搜索与直达全平台${totalPagesCount}页 (Ctrl+K)`}
          onClick={() => setCmdkOpen(true)}
        >
          <Search size={13} />
          <span className="cmdk-trigger-label">直达</span>
          <span className="cmdk-kbd">Ctrl+K</span>
        </button>

        <button type="button" className="demo-badge" id="demoInfoBtn" onClick={handlePlatformInfoModal}>
          <span className="demo-live-dot" aria-hidden="true" />
          <span>全栈数据</span>
        </button>

        <div
          className="date-chip"
          id="globalDateBtn"
          title="点击切换历史统计基准日期（全平台数据联动）"
          onClick={handleDateCycle}
        >
          <Calendar size={14} />
          <span id="globalDateText">{clockTime ? `${selectedDate} ${clockTime}` : selectedDate}</span>
        </div>
      </div>
    </div>
  );
}
