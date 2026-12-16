'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

export const LEARNING_SIDEBAR_ALL_ID = 'all';

export interface LearningSidebarItem {
  readonly id: string;
  readonly indexLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge?: string;
}

export interface LearningKpiStat {
  readonly value: string;
  readonly label: string;
}

export interface LearningHeroBannerConfig {
  readonly title: string;
  readonly description: string;
  readonly ctaLabel: string;
  readonly onCtaClick: () => void;
  readonly ctaDisabled?: boolean;
}

interface LearningSplitWorkspaceProps {
  readonly sidebarEyebrow: string;
  readonly sidebarTitle: string;
  readonly sidebarSubtitle: string;
  readonly sidebarItems: readonly LearningSidebarItem[];
  readonly activeSidebarId: string;
  readonly onSelectSidebar: (id: string) => void;
  readonly sidebarFooter?: React.ReactNode;
  readonly stageEyebrow: string;
  readonly kpiStats: readonly LearningKpiStat[];
  readonly stageAction?: React.ReactNode;
  readonly heroBanner?: LearningHeroBannerConfig | null;
  readonly children: React.ReactNode;
}

/**
 * Bố cục 2 cột chuẩn cho bộ 3 Học tập HISGO (Đề thi · Thẻ SM-2 · Sơ đồ tư duy):
 * - Trái: Thẻ chọn phần học đánh số 01, 02... (sticky trên desktop, gọn trên mobile).
 * - Phải: Khung chính gồm thanh chỉ số KPI, banner hành động nổi bật và lưới nội dung.
 */
export function LearningSplitWorkspace({
  sidebarEyebrow,
  sidebarTitle,
  sidebarSubtitle,
  sidebarItems,
  activeSidebarId,
  onSelectSidebar,
  sidebarFooter,
  stageEyebrow,
  kpiStats,
  stageAction,
  heroBanner,
  children,
}: LearningSplitWorkspaceProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
      {/* Cột trái: Thẻ Chọn phần học đánh số 01, 02... */}
      <aside
        data-tour="workspace-sidebar"
        className="overflow-hidden rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] shadow-[0_8px_24px_rgba(61,32,20,0.07)] lg:sticky lg:top-24"
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-[#6B191E] to-[#4E1015] px-5 py-4 text-[#FFF8EC]">
          <div className="pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-full border border-[#E7C77E]/25" />
          <p className="text-[10.5px] font-bold tracking-[0.12em] text-[#E7C77E] uppercase">
            {sidebarEyebrow}
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-heading)] text-lg font-extrabold tracking-tight">
            {sidebarTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[#F5EEDC]/80">{sidebarSubtitle}</p>
        </div>

        <div className="max-h-[540px] space-y-1.5 overflow-y-auto p-3">
          {sidebarItems.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[#6E5D4C]">
              Chưa có mục nào trong danh sách.
            </p>
          ) : (
            sidebarItems.map((item) => {
              const isActive = item.id === activeSidebarId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSidebar(item.id)}
                  aria-pressed={isActive}
                  className={`group flex min-h-[54px] w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isActive
                      ? 'border-[#7A1F24]/35 bg-[#7A1F24]/[0.08] shadow-2xs'
                      : 'border-transparent bg-transparent hover:border-[#E6DAC2] hover:bg-[#FAF4E8]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums transition ${
                      isActive
                        ? 'bg-[#7A1F24] text-[#FFF8EC]'
                        : 'bg-[#F3E9D4] text-[#6E5D4C] group-hover:bg-[#E7D8BA] group-hover:text-[#2D1A10]'
                    }`}
                  >
                    {item.indexLabel}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-[13px] font-bold ${
                          isActive ? 'text-[#7A1F24]' : 'text-[#2D1A10]'
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.badge && (
                        <span className="shrink-0 rounded-full bg-[#7A1F24]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#7A1F24]">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] tabular-nums text-[#6E5D4C]">
                      {item.subtitle}
                    </p>
                  </div>
                  <ArrowRight
                    size={14}
                    className={`shrink-0 transition-transform ${
                      isActive
                        ? 'translate-x-0.5 text-[#7A1F24]'
                        : 'text-[#A08E77] group-hover:translate-x-0.5 group-hover:text-[#7A1F24]'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        {sidebarFooter && (
          <div className="border-t border-[#EFE3CC] bg-[#FAF5EA] p-3">{sidebarFooter}</div>
        )}
      </aside>

      {/* Cột phải: Khung nội dung chính */}
      <section className="rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] p-5 shadow-[0_8px_24px_rgba(61,32,20,0.06)] sm:p-6">
        <div data-tour="workspace-hero">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#6E5D4C] uppercase">
                {stageEyebrow}
              </p>
              {kpiStats.length > 0 && (
                <div className="inline-flex flex-wrap items-center divide-x divide-[#E5D7BC] rounded-xl border border-[#E5D7BC] bg-[#FAF5EA]">
                  {kpiStats.map((stat) => (
                    <div key={stat.label} className="flex items-baseline gap-1.5 px-3.5 py-2">
                      <strong className="text-base font-extrabold tabular-nums text-[#2D1A10]">
                        {stat.value}
                      </strong>
                      <span className="text-xs font-medium text-[#6E5D4C]">{stat.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {stageAction && <div className="shrink-0">{stageAction}</div>}
          </div>

          {heroBanner && (
            <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[#7A1F24]/25 bg-gradient-to-r from-[#7A1F24] via-[#6A181D] to-[#561216] p-5 text-[#FFF8EC] shadow-[0_10px_28px_rgba(122,31,36,0.2)] sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1">
                <h3 className="font-[family-name:var(--font-heading)] text-lg font-extrabold tracking-tight text-[#FFF8EC]">
                  {heroBanner.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#F5EEDC]/85 sm:text-[13px]">
                  {heroBanner.description}
                </p>
              </div>
              <button
                type="button"
                disabled={heroBanner.ctaDisabled}
                onClick={heroBanner.onCtaClick}
                className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#F5DEC0]/45 bg-[#FFF8EC] px-5 py-2.5 text-xs font-extrabold text-[#5C1218] shadow-xs transition hover:bg-[#F7E9CE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{heroBanner.ctaLabel}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>

        <div data-tour="workspace-stage" className="mt-5">
          {children}
        </div>
      </section>
    </div>
  );
}
