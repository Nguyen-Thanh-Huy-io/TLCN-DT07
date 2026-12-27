'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  CaseUpper,
  ImageOff,
  ImagePlus,
  Italic,
  List,
  Loader2,
  X,
} from 'lucide-react';
import { appToast } from '@/components/common/AppToastHost';
import { KeyboardKey } from '@/constants/enums';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import { MAX_CARD_SIDE_LENGTH } from '../constants/flashcard.constants';
import {
  composeFlashcardContent,
  editorHtmlToFlashcardText,
  flashcardTextToEditorHtml,
  splitFlashcardTextAndImages,
  type FlashcardImageItem,
} from '../utils/flashcard-rich-text.util';
import { FlashcardImageLightbox } from './FlashcardImageLightbox';

const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
const TOOLBAR_BUTTON_CLASS =
  'inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-transparent text-[#5A4632] transition hover:border-[#E2D5B8] hover:bg-[#FAF5E6] hover:text-[#7A1F24] disabled:cursor-not-allowed disabled:opacity-45';
const TOOLBAR_ACTIVE_CLASS =
  'border-[#DFC697] bg-[#F5EEDC] text-[#7A1F24]';
const WARN_RATIO = 0.9;
const TAB_INDENT = '\u00A0\u00A0\u00A0\u00A0';
const TRAILING_INDENT_REGEX = /(?:\u00A0| ){1,4}$/;
const LEADING_SPACES_REGEX = /^(?:\u00A0| )+/;
const LIST_ITEM_NODE = 'listItem';
const BULLET_LIST_NODE = 'bulletList';

function toggleBulletListClean(editor: Editor): void {
  if (!editor.isActive(BULLET_LIST_NODE)) {
    const { state, view } = editor;
    const { from, to } = state.selection;
    const deletions: Array<{ start: number; end: number }> = [];

    state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isTextblock) return;
      const firstChild = node.firstChild;
      if (!firstChild?.isText || !firstChild.text) return;
      const match = LEADING_SPACES_REGEX.exec(firstChild.text);
      if (match) {
        deletions.push({ start: pos + 1, end: pos + 1 + match[0].length });
      }
    });

    if (deletions.length > 0) {
      const tr = state.tr;
      for (let i = deletions.length - 1; i >= 0; i -= 1) {
        tr.delete(deletions[i].start, deletions[i].end);
      }
      view.dispatch(tr);
    }
  }
  editor.chain().focus().toggleBulletList().run();
}

function toggleEditorCase(editor: Editor): void {
  const { state, view } = editor;
  if (state.selection.empty) return;

  const { from, to } = state.selection;
  const segments: Array<{ start: number; end: number; text: string }> = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    if (end <= start) return;
    const slice = node.text.slice(start - pos, end - pos);
    if (slice) segments.push({ start, end, text: slice });
  });

  if (segments.length === 0) return;

  const combined = segments.map((s) => s.text).join('');
  const upperCombined = combined.toLocaleUpperCase('vi');
  const shouldLower = combined === upperCombined;

  const tr = state.tr;
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    const nextText = shouldLower
      ? seg.text.toLocaleLowerCase('vi')
      : seg.text.toLocaleUpperCase('vi');
    if (nextText !== seg.text) {
      tr.insertText(nextText, seg.start, seg.end);
    }
  }
  view.dispatch(tr);
  editor.commands.focus();
}

function handleBulletTab(editor: Editor, shiftKey: boolean): boolean {
  const command = shiftKey ? 'liftListItem' : 'sinkListItem';
  if (editor.can()[command](LIST_ITEM_NODE)) {
    editor.chain().focus()[command](LIST_ITEM_NODE).run();
  }
  return true;
}

function handleTabKeyDown(editor: Editor, event: KeyboardEvent): boolean {
  if (
    event.key !== KeyboardKey.TAB ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    return false;
  }

  event.preventDefault();

  if (editor.isActive(BULLET_LIST_NODE)) {
    return handleBulletTab(editor, event.shiftKey);
  }

  if (event.shiftKey) {
    const { state, view } = editor;
    const { from, empty, $from } = state.selection;
    if (!empty) return true;
    const textBefore = state.doc.textBetween($from.start(), from, '\n', '');
    const indentSlice = textBefore.endsWith(TAB_INDENT)
      ? TAB_INDENT
      : TRAILING_INDENT_REGEX.exec(textBefore)?.[0] ?? '';
    if (indentSlice) {
      view.dispatch(state.tr.delete(from - indentSlice.length, from));
    }
    return true;
  }

  editor.chain().focus().insertContent(TAB_INDENT).run();
  return true;
}

function FlashcardThumbnailItem({
  image,
  index,
  onRemove,
}: {
  image: FlashcardImageItem;
  index: number;
  onRemove: (idx: number) => void;
}) {
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  return (
    <div className="group relative shrink-0 overflow-hidden rounded-lg border border-[#E2D5B8] bg-white shadow-2xs">
      {failed ? (
        <div className="flex h-20 w-24 flex-col items-center justify-center gap-1 bg-[#FAF5E6] px-2 text-center text-[10px] text-[#7A6B57]">
          <ImageOff size={14} aria-hidden="true" />
          <span>Lỗi ảnh</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label={`Xem phóng to ảnh: ${image.alt}`}
          title="Bấm để xem ảnh lớn"
          className="block cursor-zoom-in focus:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={image.alt}
            onError={() => setFailed(true)}
            className="h-20 w-auto max-w-[140px] object-cover"
          />
        </button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove(index);
        }}
        aria-label="Xóa ảnh minh họa"
        title="Xóa ảnh này"
        className="absolute right-1 top-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-rose-700"
      >
        <X size={11} />
      </button>
      {lightboxOpen && !failed && (
        <FlashcardImageLightbox
          url={image.url}
          alt={image.alt}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </div>
  );
}

/** Ô soạn nội dung 1 mặt thẻ Flashcard dạng WYSIWYG (TipTap) kèm khay thumbnail ảnh trực tiếp. */
export function FlashcardCardFieldEditor({
  label,
  value,
  onChange,
  placeholder,
  rows = 2,
  required = false,
  maxLength = MAX_CARD_SIDE_LENGTH,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  maxLength?: number;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [, setToolbarTick] = useState(0);

  const { textContent, images } = useMemo(
    () => splitFlashcardTextAndImages(value),
    [value],
  );

  const imagesRef = useRef(images);
  const textContentRef = useRef(textContent);
  const lastEmittedValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const uploadHandlerRef = useRef<(file: File) => Promise<void>>(async () => {});
  const editorRef = useRef<Editor | null>(null);

  useEffect(() => {
    imagesRef.current = images;
    textContentRef.current = textContent;
    onChangeRef.current = onChange;
  }, [images, textContent, onChange]);

  const uploadImageFile = useCallback(
    async (file: File) => {
      if (uploading) return;
      setUploading(true);
      try {
        const result = await UploadApiService.uploadImage(file);
        const imageUrl = result?.url?.trim();
        if (!imageUrl) {
          throw new Error('Không nhận được đường dẫn ảnh.');
        }
        const nextImages: FlashcardImageItem[] = [
          ...imagesRef.current,
          {
            url: imageUrl,
            alt: file.name.replace(/\.[^.]+$/, '') || 'Ảnh minh họa',
          },
        ];
        const nextValue = composeFlashcardContent(
          textContentRef.current,
          nextImages,
          maxLength,
        );
        if (nextImages.length > imagesRef.current.length && splitFlashcardTextAndImages(nextValue).images.length === imagesRef.current.length) {
          appToast.error(`Nội dung thẻ đã gần đạt giới hạn ${maxLength} ký tự.`);
          return;
        }
        lastEmittedValueRef.current = nextValue;
        onChangeRef.current(nextValue);
      } catch (err) {
        appToast.error(extractErrorMessage(err, 'Không tải được ảnh minh họa lên.'));
      } finally {
        setUploading(false);
      }
    },
    [maxLength, uploading],
  );

  useEffect(() => {
    uploadHandlerRef.current = uploadImageFile;
  }, [uploadImageFile]);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
        orderedList: false,
        strike: false,
      }),
      Placeholder.configure({
        placeholder: placeholder ?? '',
      }),
    ],
    [placeholder],
  );

  const editor = useEditor({
    extensions,
    content: flashcardTextToEditorHtml(textContent),
    immediatelyRender: false,
    onCreate: ({ editor: createdEditor }) => {
      editorRef.current = createdEditor;
    },
    editorProps: {
      attributes: {
        spellcheck: 'false',
        'aria-label': label,
        ...(required ? { 'aria-required': 'true' } : {}),
        class:
          'flashcard-tiptap-content w-full whitespace-pre-wrap outline-none text-xs leading-relaxed text-[var(--text-body,#2D1A10)] [&_p]:my-0.5 [&_li>p]:my-0 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul_ul]:my-0.5 [&_ul_ul]:list-[circle] [&_ul_ul]:pl-4 [&_strong]:font-extrabold [&_em]:italic [&_.is-editor-empty:first-child::before]:pointer-events-none [&_.is-editor-empty:first-child::before]:float-left [&_.is-editor-empty:first-child::before]:h-0 [&_.is-editor-empty:first-child::before]:text-[var(--text-muted,#7A6B57)]/70 [&_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
      },
      handleKeyDown: (_view, event) => {
        const currentEditor = editorRef.current;
        return currentEditor ? handleTabKeyDown(currentEditor, event) : false;
      },
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items ?? []);
        const imageItem = items.find((item) => item.type.startsWith('image/'));
        if (!imageItem) return false;
        const file = imageItem.getAsFile();
        if (!file) return false;
        event.preventDefault();
        void uploadHandlerRef.current(file);
        return true;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const nextText = editorHtmlToFlashcardText(currentEditor.getHTML());
      const nextValue = composeFlashcardContent(
        nextText,
        imagesRef.current,
        maxLength,
      );
      lastEmittedValueRef.current = nextValue;
      textContentRef.current = nextText;
      onChangeRef.current(nextValue);
    },
    onSelectionUpdate: () => {
      setToolbarTick((t) => t + 1);
    },
    onTransaction: () => {
      setToolbarTick((t) => t + 1);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedValueRef.current) return;
    lastEmittedValueRef.current = value;
    const { textContent: nextText } = splitFlashcardTextAndImages(value);
    const currentText = editorHtmlToFlashcardText(editor.getHTML());
    if (nextText !== currentText) {
      editor.commands.setContent(flashcardTextToEditorHtml(nextText), {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  const handleImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await uploadImageFile(file);
  };

  const handleRemoveImage = (indexToRemove: number) => {
    const nextImages = images.filter((_, idx) => idx !== indexToRemove);
    const nextValue = composeFlashcardContent(textContent, nextImages, maxLength);
    lastEmittedValueRef.current = nextValue;
    onChange(nextValue);
  };

  const isNearLimit = value.length >= Math.floor(maxLength * WARN_RATIO);
  const hasTextSelection = Boolean(editor && !editor.state.selection.empty);
  const minHeightClass = rows >= 4 ? 'min-h-[96px]' : rows >= 3 ? 'min-h-[76px]' : 'min-h-[56px]';

  return (
    <div className="space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-bold text-[var(--text-body,#2D1A10)]">{label}</span>
        <div className="flex items-center gap-0.5 rounded-lg border border-[#E2D5B8] bg-white px-1 py-0.5">
          <button
            type="button"
            title="In đậm"
            aria-label="In đậm"
            aria-pressed={Boolean(editor?.isActive('bold'))}
            onClick={() => editor?.chain().focus().toggleBold().run()}
            className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive('bold') ? TOOLBAR_ACTIVE_CLASS : ''}`}
          >
            <Bold size={12} />
          </button>
          <button
            type="button"
            title="In nghiêng"
            aria-label="In nghiêng"
            aria-pressed={Boolean(editor?.isActive('italic'))}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive('italic') ? TOOLBAR_ACTIVE_CLASS : ''}`}
          >
            <Italic size={12} />
          </button>
          <button
            type="button"
            title="Danh sách gạch đầu dòng"
            aria-label="Gạch đầu dòng"
            aria-pressed={Boolean(editor?.isActive(BULLET_LIST_NODE))}
            onClick={() => editor && toggleBulletListClean(editor)}
            className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive(BULLET_LIST_NODE) ? TOOLBAR_ACTIVE_CLASS : ''}`}
          >
            <List size={12} />
          </button>
          <button
            type="button"
            disabled={!hasTextSelection}
            title={
              hasTextSelection
                ? 'Đổi IN HOA / chữ thường cho đoạn đã chọn'
                : 'Bôi đen đoạn chữ cần đổi IN HOA / chữ thường'
            }
            aria-label="Đổi in hoa hoặc chữ thường"
            onClick={() => editor && toggleEditorCase(editor)}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <CaseUpper size={13} />
          </button>
          <span className="mx-0.5 h-3.5 w-px bg-[#E2D5B8]" aria-hidden="true" />
          <button
            type="button"
            title="Chèn ảnh minh họa (hiện xem trước ngay)"
            aria-label="Chèn ảnh minh họa"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            {uploading ? (
              <Loader2 size={12} className="animate-spin text-[#7A1F24]" />
            ) : (
              <ImagePlus size={12} />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_IMAGE_ACCEPT}
            onChange={(e) => void handleImageSelect(e)}
            className="hidden"
          />
        </div>
      </div>

      <div
        onClick={() => editor?.commands.focus()}
        className={`w-full cursor-text rounded-lg border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 p-2 transition focus-within:border-[var(--gold,#B8893F)] ${minHeightClass}`}
      >
        <EditorContent editor={editor} />
      </div>

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5" aria-label="Ảnh minh họa đính kèm">
          {images.map((img, idx) => (
            <FlashcardThumbnailItem
              key={`${img.url}-${idx}`}
              image={img}
              index={idx}
              onRemove={handleRemoveImage}
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-[var(--text-muted,#7A6B57)]">
          {uploading
            ? 'Đang tải ảnh lên máy chủ…'
            : images.length > 0
              ? `${images.length} ảnh đính kèm · Tab thụt dòng · Ctrl+V dán ảnh`
              : 'Mẹo: nhấn Tab để thụt đầu dòng, bôi đen để định dạng, Ctrl+V để dán ảnh'}
        </span>
        <span
          className={`font-mono text-[10px] ${
            isNearLimit ? 'font-bold text-rose-700' : 'text-[var(--text-muted,#7A6B57)]'
          }`}
        >
          {value.length} / {maxLength}
        </span>
      </div>
    </div>
  );
}
