import type { Metadata } from 'next';
import Link from 'next/link';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { fetchEntityBySlugCached } from '@/services/entities/landing.service';
import { buildEntityReaderModel } from '@/components/entity-detail/entity-reader-adapter';
import { EntityHero } from '@/components/entity-detail/EntityReaderParts';
import { EntityReader } from '@/components/entity-detail/EntityReader';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import '@/components/entity-detail/entity-reader.css';

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const entity = await fetchEntityBySlugCached((await params).slug);
  return { title: entity ? `${entity.name} | HISGO` : 'Không tìm thấy bài viết | HISGO' };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const entity = await fetchEntityBySlugCached(slug);
  const model = entity ? buildEntityReaderModel(entity) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      <Header activeSectionId="explore" />
      <main className="flex-1">
        {model ? (
          <>
            <EntityHero model={model} />
            <EntityReader model={model} />
          </>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 py-28 text-center">
            <small className="text-xs font-bold tracking-widest text-[#8C6239] uppercase mb-2">BÀI VIẾT</small>
            <h1 className="text-3xl font-serif font-bold text-[#2D1A10] mb-3">Không tìm thấy bài viết</h1>
            <p className="text-stone-600 mb-6 max-w-md">Đường dẫn &ldquo;{slug}&rdquo; chưa có dữ liệu xuất bản.</p>
            <Link
              href={PUBLIC_ROUTES.ARTICLES}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#8C2D19] text-white font-semibold hover:bg-[#6D2111] transition-colors"
            >
              ← Quay về Thư viện bài viết
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
