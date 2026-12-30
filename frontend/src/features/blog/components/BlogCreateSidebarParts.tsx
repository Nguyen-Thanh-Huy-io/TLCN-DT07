'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  BookOpen, Check, ChevronDown, Clock, Eye, FileCog, FileText, Hash, ImagePlus,
  Loader2, MessageSquare, Plus, RotateCcw, Save, Send, SlidersHorizontal, Trash2, Upload, X,
} from 'lucide-react';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { GuidedTourButton, TourButtonVariant } from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import { BlockPropertyInspector } from '@/features/lessons/components/builder/BlockPropertyInspector';
import type { LessonBlockItem } from '@/features/lessons/types/block-builder.types';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { BLOG_URL_PLACEHOLDER, KeyboardKey } from '@/constants/enums';
import { formatDraftSavedTime, type BlogReadingMetrics } from '../utils/blog-create.util';
import type { ReferenceItem } from '../utils/blog-metadata.util';

export enum BlogRightPanelTab {
  BLOCK_PROPERTIES = 'BLOCK_PROPERTIES',
  POST_SETTINGS = 'POST_SETTINGS',
}

const SIDEBAR_INPUT_CLASS = 'w-full rounded-[10px] border border-[#E2D6C3] bg-[#FAF6EE]/65 px-3 py-2 text-sm text-[#1F2A2B] outline-none transition-colors placeholder:text-[#9E9282] focus:border-[#C5A059] focus:bg-[#FFFDF9]';

interface BlogCreateTopBarProps {
  formId: string;
  draftSavedAt: string | null;
  hasDraftContent: boolean;
  readingMetrics: BlogReadingMetrics;
  isSubmitting: boolean;
  isSavingDraft?: boolean;
  canSaveDraft?: boolean;
  isReviewer?: boolean;
  isEditMode?: boolean;
  isKeepingPublished?: boolean;
  onSaveDraft?: () => void;
  onResetDraft: () => void;
  onOpenPreview: () => void;
}

function resolveTopBarSubmitLabel(params: {
  isSubmitting: boolean;
  isEditMode: boolean;
  isKeepingPublished: boolean;
  isReviewer: boolean;
}): string {
  if (params.isSubmitting) {
    if (params.isEditMode) return 'Đang lưu...';
    return params.isReviewer ? 'Đang đăng...' : 'Đang gửi...';
  }
  if (!params.isEditMode) return params.isReviewer ? 'Đăng bài' : 'Gửi duyệt';
  if (params.isKeepingPublished) return 'Lưu thay đổi';
  return params.isReviewer ? 'Lưu & đăng bài' : 'Cập nhật & gửi duyệt';
}

function TopBarStatusBadge({ isEditMode, formattedTime }: { isEditMode: boolean; formattedTime: string }) {
  if (isEditMode) {
    return (
      <span className="rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
        Đang chỉnh sửa
      </span>
    );
  }
  if (formattedTime) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-200/80">
        <Check size={11} /><span>Đã lưu nháp {formattedTime}</span>
      </span>
    );
  }
  return <span className="rounded-full bg-[#EFE7D8] px-2.5 py-0.5 text-[11px] font-medium text-[#6C6151]">Bản nháp mới</span>;
}

function ResetDraftControl({ onResetDraft }: { onResetDraft: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2 py-1">
        <button type="button" onClick={() => { setConfirming(false); onResetDraft(); }} className="px-2 py-0.5 text-xs font-semibold text-rose-700 hover:text-rose-900 cursor-pointer">
          Xác nhận xóa
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-2 py-0.5 text-xs text-[#5C5347] hover:bg-white cursor-pointer">
          Hủy
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1.5 rounded-full border border-[#E2D6C3] bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#6C6151] transition-colors hover:border-rose-300 hover:text-rose-700 cursor-pointer">
      <RotateCcw size={12} /><span>Xóa nháp</span>
    </button>
  );
}

export function BlogCreateTopBar({
  formId, draftSavedAt, hasDraftContent, readingMetrics, isSubmitting,
  isSavingDraft = false, canSaveDraft = false, isReviewer = false,
  isEditMode = false, isKeepingPublished = false, onSaveDraft, onResetDraft, onOpenPreview,
}: BlogCreateTopBarProps) {
  const formattedTime = formatDraftSavedTime(draftSavedAt);
  const submitLabel = resolveTopBarSubmitLabel({ isSubmitting, isEditMode, isKeepingPublished, isReviewer });
  const submitIcon = isSubmitting ? <Loader2 size={13} className="animate-spin" /> : isEditMode ? <Save size={13} /> : <Send size={13} />;
  const actionsDisabled = isSubmitting || isSavingDraft;

  return (
    <div className="sticky top-0 z-30 border-b border-[#E2D6C3] bg-[#F6F1E7]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <SmartBackButton
            fallbackHref={isEditMode ? '/me?tab=manage' : '/blog'}
            label="Quay lại"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-medium text-[#1F2A2B] transition-colors hover:border-[#C5A059] cursor-pointer"
          />
          <span className="hidden h-4 w-px bg-[#D7C7B2] sm:inline-block" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A6F60]">HISGO Journal</span>
            <TopBarStatusBadge isEditMode={isEditMode} formattedTime={formattedTime} />
          </div>
          {readingMetrics.wordCount > 0 ? (
            <span className="hidden items-center gap-1 text-xs text-[#6F6454] md:inline-flex">
              <Clock size={12} className="text-[#8C6239]" />
              <span>{readingMetrics.wordCount} từ · ~{readingMetrics.readingMinutes} phút đọc</span>
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cong-dong" className="hidden items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#4C5855] transition-colors hover:border-[#C5A059] hover:text-[#1F2A2B] lg:inline-flex">
            <MessageSquare size={13} /><span>Diễn đàn</span>
          </Link>

          {!isEditMode && hasDraftContent ? <ResetDraftControl onResetDraft={onResetDraft} /> : null}

          <GuidedTourButton tourId={TourId.BLOG_CREATE} variant={TourButtonVariant.LIGHT_TOOLBAR} />

          <div data-tour="blog-publish-actions" className="flex items-center gap-2">
            <button type="button" onClick={onOpenPreview} className="inline-flex items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#1F2A2B] transition-colors hover:border-[#C5A059] cursor-pointer">
              <Eye size={13} /><span>Xem trước</span>
            </button>
            {canSaveDraft && onSaveDraft ? (
              <button
                type="button"
                onClick={onSaveDraft}
                disabled={actionsDisabled}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059] bg-[#FAF3E3] px-3.5 py-1.5 text-xs font-semibold text-[#6F4D1E] transition-colors hover:bg-[#F3E6C9] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSavingDraft ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                <span>{isSavingDraft ? 'Đang lưu...' : 'Lưu nháp'}</span>
              </button>
            ) : null}
            <button type="submit" form={formId} disabled={actionsDisabled} className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1F24] px-4 py-1.5 text-xs font-semibold text-[#FFFDF9] shadow-sm transition-all hover:bg-[#5E161A] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer">
              {submitIcon}
              <span>{submitLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CoverImageUploaderProps {
  coverImageUrl: string;
  isUploading: boolean;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onUploadFile: (file: File) => void;
  onRemoveCover: () => void;
}

function CoverImageUploader({ coverImageUrl, isUploading, onFileChange, onUploadFile, onRemoveCover }: CoverImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <section className="p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5347]">Ảnh bìa bài viết</span>
        {coverImageUrl ? <span className="text-[11px] font-medium text-emerald-700">Đã tải lên</span> : null}
      </div>
      <input ref={inputRef} id="cover-upload" type="file" accept="image/*" onChange={onFileChange} className="hidden" />
      {coverImageUrl ? (
        <div className="relative overflow-hidden rounded-xl border border-[#E2D6C3] bg-[#FAF6EE]">
          <Image src={resolveBackendAssetUrl(coverImageUrl)} alt="Ảnh bìa" width={640} height={400} unoptimized className="aspect-[16/10] w-full object-cover" />
          {isUploading ? (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-[#FFFDF9]/80 text-xs font-medium text-[#1F2A2B]">
              <Loader2 size={16} className="animate-spin text-[#7A1F24]" /><span>Đang tải ảnh...</span>
            </div>
          ) : (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C3] bg-[#FFFDF9]/95 px-2.5 py-1 text-[11px] font-medium text-[#1F2A2B] shadow-xs hover:border-[#C5A059] cursor-pointer">
                <Upload size={11} /><span>Đổi ảnh</span>
              </button>
              <button type="button" onClick={onRemoveCover} aria-label="Xóa ảnh bìa" title="Xóa ảnh bìa" className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E2D6C3] bg-[#FFFDF9]/95 text-[#6C6151] shadow-xs hover:border-rose-300 hover:text-rose-700 cursor-pointer">
                <Trash2 size={12} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !isUploading && inputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === KeyboardKey.ENTER && !isUploading) { e.preventDefault(); inputRef.current?.click(); } }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 text-center transition-colors cursor-pointer ${
            isDragging ? 'border-[#C5A059] bg-[#FAF3E3]' : 'border-[#D7C8B0] bg-[#FAF6EE]/65 hover:border-[#C5A059] hover:bg-[#FAF6EE]'
          }`}
        >
          {isUploading ? (
            <>
              <Loader2 size={20} className="animate-spin text-[#7A1F24]" />
              <p className="text-xs font-medium text-[#1F2A2B]">Đang tải ảnh bìa...</p>
            </>
          ) : (
            <>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D6C3] bg-[#FFFDF9] text-[#7A1F24]">
                <ImagePlus size={16} />
              </div>
              <p className="text-xs font-medium text-[#1F2A2B]">Bấm hoặc kéo thả ảnh bìa</p>
              <p className="text-[11px] text-[#8A7F70]">Khuyên dùng tỉ lệ ngang 16:9</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function TagInputSection({ tagInput, setTagInput, tags, onAddTag, onRemoveTag }: {
  tagInput: string;
  setTagInput: (value: string) => void;
  tags: string[];
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
}) {
  return (
    <section className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5347]">
          <Hash size={13} className="text-[#8C6239]" /><span>Thẻ bài viết</span>
        </span>
        {tags.length > 0 ? <span className="text-[11px] text-[#7A6F60]">{tags.length} thẻ</span> : null}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === KeyboardKey.ENTER || e.key === KeyboardKey.COMMA) { e.preventDefault(); onAddTag(); } }}
          placeholder="Nhập tag rồi Enter (vd: su-viet)"
          className={SIDEBAR_INPUT_CLASS}
        />
        <button type="button" onClick={onAddTag} aria-label="Thêm tag" title="Thêm tag" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#D7C7B2] bg-[#FAF6EE] text-[#1F2A2B] transition-colors hover:border-[#C5A059] hover:text-[#7A1F24] cursor-pointer">
          <Plus size={16} />
        </button>
      </div>
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <button type="button" key={tag} onClick={() => onRemoveTag(tag)} className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C3] bg-[#FAF6EE] px-2.5 py-1 text-xs font-medium text-[#1F2A2B] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer">
              <span>#{tag}</span><X size={11} className="opacity-70" />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ReferencesAccordion({ references, onAddReference, onUpdateReference, onRemoveReference }: {
  references: ReferenceItem[];
  onAddReference: () => void;
  onUpdateReference: (id: string, field: keyof Omit<ReferenceItem, 'id'>, value: string) => void;
  onRemoveReference: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="p-4">
      <button type="button" onClick={() => setIsOpen((prev) => !prev)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-2 text-left cursor-pointer">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5347]">
          <BookOpen size={13} className="text-[#8C6239]" /><span>Tài liệu tham khảo</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-[#FAF6EE] px-2 py-0.5 text-[11px] font-medium text-[#6C6151] border border-[#E7DCC8]">{references.length}</span>
          <ChevronDown size={15} className={`text-[#7A6F60] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </span>
      </button>
      {isOpen ? (
        <div className="mt-3.5 space-y-3">
          {references.map((reference, index) => (
            <div key={reference.id} className="rounded-xl border border-[#E7DCC8] bg-[#FAF6EE]/65 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A6F60]">Nguồn {index + 1}</span>
                <button type="button" onClick={() => onRemoveReference(reference.id)} aria-label={`Xóa nguồn ${index + 1}`} title={`Xóa nguồn ${index + 1}`} className="inline-flex h-6 w-6 items-center justify-center rounded text-[#7A6F60] transition-colors hover:bg-rose-50 hover:text-rose-700 cursor-pointer">
                  <Trash2 size={13} />
                </button>
              </div>
              <input type="text" value={reference.title} onChange={(e) => onUpdateReference(reference.id, 'title', e.target.value)} placeholder="Tên tài liệu / sách / bài nghiên cứu" className={SIDEBAR_INPUT_CLASS} />
              <input type="text" value={reference.source} onChange={(e) => onUpdateReference(reference.id, 'source', e.target.value)} placeholder="Tác giả / năm / nơi lưu trữ" className={SIDEBAR_INPUT_CLASS} />
              <input type="url" value={reference.url} onChange={(e) => onUpdateReference(reference.id, 'url', e.target.value)} placeholder={BLOG_URL_PLACEHOLDER} className={SIDEBAR_INPUT_CLASS} />
            </div>
          ))}
          <button type="button" onClick={onAddReference} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D7C7B2] bg-[#FAF6EE]/50 px-3 py-2 text-xs font-medium text-[#1F2A2B] transition-colors hover:border-[#C5A059] hover:text-[#7A1F24] cursor-pointer">
            <Plus size={14} /><span>Thêm nguồn tham khảo</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}

export interface BlogCreateRightPanelProps {
  activeTab: BlogRightPanelTab;
  onChangeTab: (tab: BlogRightPanelTab) => void;
  activeBlock: LessonBlockItem | null;
  activeBlockIndex?: number;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  onRemoveBlock: (id: string) => void;
  coverImageUrl: string;
  isUploadingCover: boolean;
  onCoverFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onUploadCoverFile: (file: File) => void;
  onRemoveCover: () => void;
  tagInput: string;
  setTagInput: (value: string) => void;
  tags: string[];
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  references: ReferenceItem[];
  onAddReference: () => void;
  onUpdateReference: (id: string, field: keyof Omit<ReferenceItem, 'id'>, value: string) => void;
  onRemoveReference: (id: string) => void;
}

export function BlogCreateRightPanel(props: BlogCreateRightPanelProps) {
  const { activeTab, onChangeTab, activeBlock, activeBlockIndex, onUpdateBlock, onRemoveBlock, tags, references, coverImageUrl } = props;
  const settingsCount = (coverImageUrl ? 1 : 0) + tags.length + references.length;

  return (
    <aside data-tour="blog-right-panel" className="w-full lg:w-[320px] xl:w-[340px] shrink-0 lg:sticky lg:top-[68px] self-start">
      <div className="overflow-hidden rounded-[20px] border border-[#DED2BE] bg-[#FFFDF9] shadow-[0_10px_28px_rgba(31,42,43,0.05)]">
        <div className="border-b border-[#EAE0CE] bg-[#F7F1E5]/85 p-1.5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFE6D6] p-0.5">
            <button type="button" onClick={() => onChangeTab(BlogRightPanelTab.BLOCK_PROPERTIES)} className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${activeTab === BlogRightPanelTab.BLOCK_PROPERTIES ? 'bg-[#FFFDF9] text-[#7A1F24] shadow-2xs' : 'text-[#615647] hover:text-[#1F2A2B]'}`}>
              <SlidersHorizontal size={13} /><span>Thuộc tính khối</span>
              {activeBlock ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : null}
            </button>
            <button type="button" onClick={() => onChangeTab(BlogRightPanelTab.POST_SETTINGS)} className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${activeTab === BlogRightPanelTab.POST_SETTINGS ? 'bg-[#FFFDF9] text-[#7A1F24] shadow-2xs' : 'text-[#615647] hover:text-[#1F2A2B]'}`}>
              <FileCog size={13} /><span>Thông tin bài</span>
              {settingsCount > 0 ? <span className="rounded-full bg-[#EFE7D8] px-1.5 py-0.2 text-[10px] font-bold text-[#6C6151]">{settingsCount}</span> : null}
            </button>
          </div>
        </div>
        {activeTab === BlogRightPanelTab.BLOCK_PROPERTIES ? (
          <div className="max-h-[calc(100vh-140px)] overflow-y-auto">
            <BlockPropertyInspector block={activeBlock} blockIndex={activeBlockIndex} onUpdateBlock={onUpdateBlock} onRemoveBlock={onRemoveBlock} accentColor="#7A1F24" className="w-full bg-[#FFFDF9] flex flex-col justify-between select-none" />
          </div>
        ) : (
          <div className="max-h-[calc(100vh-140px)] divide-y divide-[#ECE3D3] overflow-y-auto">
            <CoverImageUploader coverImageUrl={props.coverImageUrl} isUploading={props.isUploadingCover} onFileChange={props.onCoverFileChange} onUploadFile={props.onUploadCoverFile} onRemoveCover={props.onRemoveCover} />
            <TagInputSection tagInput={props.tagInput} setTagInput={props.setTagInput} tags={props.tags} onAddTag={props.onAddTag} onRemoveTag={props.onRemoveTag} />
            <ReferencesAccordion references={props.references} onAddReference={props.onAddReference} onUpdateReference={props.onUpdateReference} onRemoveReference={props.onRemoveReference} />
          </div>
        )}
      </div>
    </aside>
  );
}
