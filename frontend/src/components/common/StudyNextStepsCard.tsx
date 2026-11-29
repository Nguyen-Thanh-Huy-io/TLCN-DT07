'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Compass,
  HelpCircle,
  Layers,
  MessageCircle,
  MessageSquarePlus,
  Network,
  Sparkles,
} from 'lucide-react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';

const SOURCE_KIND_ARTICLE = 'article';

export interface StudyNextStepsCardProps {
  /** Tên bài viết hoặc bài học đang đọc. */
  title: string;
  /** Đường dẫn nội bộ của trang hiện tại (VD: `/bai-viet/chien-thang-bach-dang`). */
  currentPath: string;
  /** Id chủ đề lịch sử để nối sang Đề luyện tập & Chương trình học. */
  topicId?: string | null;
  /** Đường dẫn giai đoạn trên Dòng thời gian (nếu có). */
  periodHref?: string | null;
  /** Tên giai đoạn hiển thị kèm. */
  periodName?: string | null;
  /** Thẻ gợi ý khi mở hộp đặt câu hỏi Cộng đồng. */
  primaryTag?: string | null;
  /** Đang đặt ở cuối Bài học (`lesson`) hay cuối Bài viết tư liệu (`article`). */
  sourceKind: 'article' | 'lesson';
}

export function StudyNextStepsCard({
  title,
  currentPath,
  topicId,
  periodHref,
  periodName,
  primaryTag,
  sourceKind,
}: StudyNextStepsCardProps) {
  const user = useAuthSession();
  const isAuthenticated = Boolean(user?.id);

  const practiceHref = EcosystemBridgeFacade.practiceByTopic(topicId, currentPath);
  const curriculumHref = EcosystemBridgeFacade.curriculumByTopic(topicId);
  const mindmapHref = EcosystemBridgeFacade.mindmapAiCreate(title, isAuthenticated);
  const flashcardHref = EcosystemBridgeFacade.flashcardAiCreate(
    { topic: title },
    isAuthenticated,
  );
  const communityHref = EcosystemBridgeFacade.communityAsk(
    {
      askTitle: `Thảo luận về: ${title}`,
      refTitle: title,
      refHref: currentPath,
      tag: primaryTag,
    },
    isAuthenticated,
  );
  const canvasHref = EcosystemBridgeFacade.conceptCanvas(title);

  const handleAskAi = () => {
    EcosystemBridgeFacade.openAiAssistant(
      `Hãy tóm tắt các ý cốt lõi, nguyên nhân - hệ quả và ý nghĩa lịch sử quan trọng cần nhớ của "${title}".`,
    );
  };

  return (
    <section
      aria-label="Bước học tiếp theo"
      data-study-next-steps="true"
      className="my-10 rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-2xs print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D5B8]/80 pb-3.5">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8A5A19]">
            BƯỚC HỌC TIẾP THEO · KHÉP KÍN KIẾN THỨC
          </span>
          <h3 className="mt-0.5 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10]">
            Chuyển hoá nội dung vừa đọc thành trí nhớ dài hạn
          </h3>
        </div>
        {periodHref && periodName && (
          <Link
            href={periodHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8C8AA] bg-white px-3 py-1 text-xs font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F6E9EA]"
          >
            <Compass size={13} />
            <span>Giai đoạn: {periodName}</span>
          </Link>
        )}
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href={practiceHref}
          className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#7A1F24]/10 text-[#7A1F24]">
            <HelpCircle size={16} />
          </span>
          <span className="min-w-0">
            <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
              Luyện đề kiểm tra
            </strong>
            <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
              Làm trắc nghiệm củng cố chủ đề vừa đọc
            </small>
          </span>
        </Link>

        {sourceKind === SOURCE_KIND_ARTICLE ? (
          <Link
            href={curriculumHref}
            className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
          >
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-[#8A5A19]">
              <BookOpen size={16} />
            </span>
            <span className="min-w-0">
              <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
                Bài học chính khoá
              </strong>
              <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
                Mở lộ trình &amp; bài giảng sư phạm cùng chủ đề
              </small>
            </span>
          </Link>
        ) : (
          <Link
            href={canvasHref}
            className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
          >
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-[#8A5A19]">
              <Sparkles size={16} />
            </span>
            <span className="min-w-0">
              <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
                Bản đồ Khái niệm AI
              </strong>
              <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
                Mở rộng mạng lưới sự kiện &amp; nhân vật liên đới
              </small>
            </span>
          </Link>
        )}

        <Link
          href={mindmapHref}
          className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-500/10 text-indigo-800">
            <Network size={16} />
          </span>
          <span className="min-w-0">
            <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
              Dựng Sơ đồ tư duy AI
            </strong>
            <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
              Hệ thống hoá nhánh ý chính &amp; tự kiểm tra Active Recall
            </small>
          </span>
        </Link>

        <Link
          href={flashcardHref}
          className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-800">
            <Layers size={16} />
          </span>
          <span className="min-w-0">
            <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
              Tạo bộ thẻ Flashcard SM-2
            </strong>
            <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
              Biên soạn thẻ câu hỏi ôn tập lặp lại ngắt quãng
            </small>
          </span>
        </Link>

        <button
          type="button"
          onClick={handleAskAi}
          className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 text-left transition hover:border-[#7A1F24] hover:shadow-xs cursor-pointer"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[#7A1F24]/10 text-[#7A1F24]">
            <MessageCircle size={16} />
          </span>
          <span className="min-w-0">
            <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
              Hỏi sâu cùng Sử Gia AI
            </strong>
            <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
              Giải thích nguyên nhân, ý nghĩa từ kho sử liệu RAG
            </small>
          </span>
        </button>

        <Link
          href={communityHref}
          className="group flex items-start gap-3 rounded-xl border border-[#E2D5B8] bg-white p-3.5 transition hover:border-[#7A1F24] hover:shadow-xs"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-stone-500/10 text-stone-700">
            <MessageSquarePlus size={16} />
          </span>
          <span className="min-w-0">
            <strong className="block text-xs font-bold text-[#2D1A10] group-hover:text-[#7A1F24]">
              Đem lên hỏi Cộng đồng
            </strong>
            <small className="mt-0.5 block text-[11.5px] leading-snug text-[#6E5D4B]">
              Đặt câu hỏi thảo luận kèm thẻ dẫn chiếu bài này
            </small>
          </span>
        </Link>
      </div>
    </section>
  );
}
