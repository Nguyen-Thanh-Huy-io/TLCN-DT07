'use client';

import React from 'react';
import {
  ArrowRight, BookOpen, CheckCircle2, Circle, History, Link2, ShieldCheck, UserCheck,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { Badge } from '@/components/common/CommonUi';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import { LessonHeaderMetaData } from '../types/editor.types';
import { ResourceLinkBlockData } from '../types/block-builder.types';

const MAX_DESC_LENGTH = 200;

interface ChecklistItem { key: string; label: string; passed: boolean; }

function buildSubmissionChecklist(title: string, hasTopic: boolean, blockCount: number): ChecklistItem[] {
  return [
    { key: 'title', label: 'Có tiêu đề bài học', passed: Boolean(title.trim()) },
    { key: 'topic', label: 'Đã chọn Chủ đề chính', passed: hasTopic },
    { key: 'blocks', label: `Có ít nhất 1 khối nội dung (hiện có ${blockCount})`, passed: blockCount > 0 },
  ];
}

export interface LessonHeadlineFieldsProps {
  data: LessonHeaderMetaData;
  currentTopicName?: string;
  disabled?: boolean;
  onChange: <K extends keyof LessonHeaderMetaData>(field: K, val: LessonHeaderMetaData[K]) => void;
}

export function LessonHeadlineFields({ data, currentTopicName, disabled = false, onChange }: LessonHeadlineFieldsProps) {
  const descValue = data.description || data.shortDescription || data.summary || '';
  const currentDescLength = (data.shortDescription || data.description || '').length;
  const showDescCounter = data.title.trim().length > 0 && currentDescLength > 0;

  return (
    <div data-testid="lesson-header-meta-form" className="space-y-3 font-sans">
      {(currentTopicName || showDescCounter) && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            {currentTopicName && (
              <span className="inline-block rounded-md border border-amber-200/70 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Chủ đề: {currentTopicName}
              </span>
            )}
          </div>
          {showDescCounter && (
            <span
              data-testid="desc-counter"
              className={`shrink-0 font-mono text-[11px] ${
                currentDescLength > MAX_DESC_LENGTH ? 'font-bold text-rose-600' : 'text-slate-400'
              }`}
            >
              {currentDescLength}/{MAX_DESC_LENGTH} ký tự
            </span>
          )}
        </div>
      )}
      <div className="group relative">
        <input
          id="input-lesson-title"
          data-testid="input-lesson-title"
          type="text"
          disabled={disabled}
          value={data.title}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder="Nhập tiêu đề bài học..."
          className="w-full border-b border-transparent bg-transparent pb-1.5 font-serif text-2xl font-bold leading-tight text-slate-900 transition-colors placeholder:font-serif placeholder:text-slate-300 hover:border-slate-200 focus:border-amber-500 focus:outline-none sm:text-3xl lg:text-4xl"
        />
      </div>
      <div className="relative">
        <textarea
          id="textarea-short-desc"
          data-testid="textarea-short-desc"
          rows={2}
          disabled={disabled}
          value={descValue}
          onChange={(e) => {
            onChange('shortDescription', e.target.value);
            onChange('description', e.target.value);
            onChange('summary', e.target.value);
          }}
          placeholder="Tóm tắt ngắn gọn bối cảnh và ý nghĩa bài học..."
          className="w-full resize-none border-b border-transparent bg-transparent p-1 text-sm font-medium leading-relaxed text-slate-600 transition-colors placeholder:text-slate-400 hover:border-slate-200 focus:border-amber-400 focus:outline-none sm:text-base"
        />
      </div>
    </div>
  );
}

export interface LessonReferencesSectionProps {
  saving: boolean;
  sourceReferenceNote: string;
  setSourceReferenceNote: (val: string) => void;
  resourceLinks: ResourceLinkBlockData[];
  onAddResourceLink: () => void;
  onUpdateResourceLink: (id: string, updates: Partial<ResourceLinkBlockData>) => void;
  onRemoveResourceLink: (id: string) => void;
}

export function LessonReferencesSection({
  saving, sourceReferenceNote, setSourceReferenceNote, resourceLinks,
  onAddResourceLink, onUpdateResourceLink, onRemoveResourceLink,
}: LessonReferencesSectionProps) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs md:p-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200/70 bg-blue-50 text-blue-700">
            <BookOpen size={16} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Nguồn tư liệu &amp; Tài liệu tham khảo</h2>
            <p className="text-xs text-slate-500">Ghi chú trích dẫn và các liên kết tham khảo cuối bài</p>
          </div>
        </div>
        {resourceLinks.length > 0 && (
          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            {resourceLinks.length} nguồn
          </span>
        )}
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-700">
          Ghi chú nguồn tư liệu chính
        </label>
        <textarea
          rows={2}
          value={sourceReferenceNote}
          onChange={(e) => setSourceReferenceNote(e.target.value)}
          disabled={saving}
          placeholder="VD: Đại Việt Sử Ký Toàn Thư..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm focus:border-blue-600 focus:outline-none"
        />
      </div>
      <div className="border-t border-slate-100 pt-4" data-testid="sidebar-resource-links">
        <div className="mb-2.5 flex items-center justify-between">
          <div>
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
              <Link2 size={14} className="text-blue-600" />
              <span>Danh sách tài liệu tham khảo{resourceLinks.length > 0 ? ` (${resourceLinks.length})` : ''}</span>
            </span>
            <p className="mt-0.5 text-[11px] text-slate-400">Thêm sách, bài nghiên cứu hoặc đường dẫn tài liệu liên quan</p>
          </div>
          <button
            type="button"
            data-testid="btn-add-resource-link"
            onClick={onAddResourceLink}
            disabled={saving}
            className="shrink-0 cursor-pointer rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 hover:text-blue-800"
          >
            + Thêm tài liệu
          </button>
        </div>
        {resourceLinks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3.5 text-center text-xs italic text-slate-400">
            Chưa có tài liệu tham khảo.
          </div>
        ) : (
          <div className="space-y-2.5">
            {resourceLinks.map((link, idx) => (
              <div
                key={link.id}
                data-testid={`resource-link-item-${idx}`}
                className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-500">
                    #{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={link.title}
                    onChange={(e) => onUpdateResourceLink(link.id, { title: e.target.value })}
                    placeholder="Tên tài liệu..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 text-xs focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveResourceLink(link.id)}
                    disabled={saving}
                    title="Xóa tài liệu này"
                    className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 pl-9 sm:grid-cols-2">
                  <input
                    type="text"
                    value={link.url}
                    onChange={(e) => onUpdateResourceLink(link.id, { url: e.target.value })}
                    placeholder="URL (https://...)"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:border-blue-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={link.note || ''}
                    onChange={(e) => onUpdateResourceLink(link.id, { note: e.target.value })}
                    placeholder="Tác giả / Trang / Chú thích"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-600 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export interface LessonReviewSummaryCardProps {
  lessonId: string | null;
  status: ContentStatus;
  assigneeName: string;
  assigneeRoleLabel: string;
  reviewerName?: string | null;
  canPublishDirectly: boolean;
  title: string;
  hasTopic: boolean;
  blockCount: number;
  wordCount: number;
  estimatedReadMinutes: number;
  lastSavedTime: string | null;
  onOpenHistory: () => void;
  onSwitchToCms: () => void;
}

export function LessonReviewSummaryCard({
  lessonId, status, assigneeName, assigneeRoleLabel, reviewerName, canPublishDirectly,
  title, hasTopic, blockCount, wordCount, estimatedReadMinutes,
  lastSavedTime, onOpenHistory, onSwitchToCms,
}: LessonReviewSummaryCardProps) {
  const checklist = buildSubmissionChecklist(title, hasTopic, blockCount);
  const allReady = checklist.every((item) => item.passed);
  const workflowLabel = canPublishDirectly ? 'Xuất bản trực tiếp' : 'Gửi Admin phê duyệt';
  const normalizedReviewer = reviewerName?.trim() || null;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs md:p-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="shrink-0 text-blue-600" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">Kiểm duyệt &amp; Phiên bản</h3>
        </div>
        <Badge tone={STATUS_TONE_MAP[status] || 'gray'}>{STATUS_LABEL_MAP[status] || status}</Badge>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-slate-50 p-2.5 text-xs">
        <UserCheck size={15} className="shrink-0 text-slate-500" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-800">{assigneeName}</p>
          <p className="text-[11px] text-slate-500">{assigneeRoleLabel} · {workflowLabel}</p>
          {normalizedReviewer && (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700">
              <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
              <span className="truncate">Duyệt bởi: {normalizedReviewer}</span>
            </p>
          )}
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">Điều kiện gửi duyệt</span>
          <span className={`font-semibold ${allReady ? 'text-emerald-700' : 'text-amber-700'}`}>
            {allReady ? 'Đã sẵn sàng' : 'Cần bổ sung'}
          </span>
        </div>
        <ul className="space-y-1.5 text-xs">
          {checklist.map((item) => (
            <li key={item.key} className={`flex items-center gap-2 ${item.passed ? 'text-slate-700' : 'text-slate-500'}`}>
              {item.passed
                ? <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                : <Circle size={14} className="shrink-0 text-slate-300" />}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{wordCount.toLocaleString('vi-VN')} từ · ~{estimatedReadMinutes} phút đọc</span>
          <span>{lastSavedTime ? `Nháp: ${lastSavedTime}` : 'Chưa lưu nháp'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {lessonId ? (
            <button
              type="button"
              onClick={onOpenHistory}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <History size={14} /><span>Lịch sử chỉnh sửa</span>
            </button>
          ) : (
            <span className="flex-1 text-[11px] italic text-slate-400">Lịch sử chỉnh sửa ghi nhận sau khi lưu lần đầu.</span>
          )}
          <button
            type="button"
            onClick={onSwitchToCms}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100/80"
          >
            <span>Soạn nội dung</span><ArrowRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}

