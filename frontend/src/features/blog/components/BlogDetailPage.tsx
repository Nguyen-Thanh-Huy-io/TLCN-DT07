import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import {
  fetchBlogPost,
  fetchBlogPosts,
  type PublicBlogPostSummary,
} from '@/services/public/public-content.service';
import {
  BLOG_ACCENT_PALETTE as accentPalette,
  extractMetadataFromBlocks as extractMetadata,
} from '@/features/blog/utils/blog-metadata.util';
import {
  escapeBlogHtml as escapeHtml,
  renderBlogBlocksToHtml,
  splitBlogParagraphs,
} from '@/features/blog/utils/blog-block.strategy';
import { prepareBlogArticleHtml } from '@/features/blog/utils/blog-toc.util';
import { BlogReaderWorkspace, type BlogRelatedItem } from './BlogReaderWorkspace';

const getRelatedBlogPosts = (
  currentPost: PublicBlogPostSummary,
  allPosts: PublicBlogPostSummary[],
  currentTags: string[],
  limit = 3,
): BlogRelatedItem[] => {
  const normalizedCurrentTags = currentTags.map((t) => t.toLowerCase().trim());
  const currentAuthorId = currentPost.author?.id;
  const currentAuthorName = currentPost.author?.username?.toLowerCase().trim();

  const candidates = allPosts.filter(
    (p) => p.id !== currentPost.id && p.slug !== currentPost.slug,
  );
  if (candidates.length === 0) return [];

  const scored = candidates.map((candidate, index) => {
    const candidateMeta = extractMetadata(candidate.contentBlocks);
    const candidateTags = candidateMeta.tags.map((t) => t.toLowerCase().trim());
    const sharedTagsCount = candidateTags.filter((t) =>
      normalizedCurrentTags.includes(t),
    ).length;
    const isSameAuthor =
      (currentAuthorId &&
        candidate.author?.id &&
        currentAuthorId === candidate.author.id) ||
      (currentAuthorName &&
        candidate.author?.username &&
        currentAuthorName === candidate.author.username.toLowerCase().trim());

    const score =
      sharedTagsCount * 10 +
      (isSameAuthor ? 5 : 0) +
      (candidate.isFeatured ? 2 : 0);
    const timestamp = new Date(
      candidate.publishedAt || candidate.createdAt || 0,
    ).getTime();

    return { post: candidate, tags: candidateMeta.tags, score, timestamp, index };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.timestamp - a.timestamp;
  });

  return scored.slice(0, limit).map(({ post, tags, index }) => ({ post, tags, index }));
};

export async function BlogDetailPage({ slug }: { slug: string }) {
  const [post, allPosts] = await Promise.all([fetchBlogPost(slug), fetchBlogPosts()]);

  if (!post) {
    return (
      <div className="min-h-screen bg-[#f7f1e7] px-4 py-20 text-[#1f2a2b]">
        <Header activeTab="blog" />
        <div className="mx-auto mt-10 max-w-3xl rounded-[28px] border border-[#d7c7b2] bg-[#fffdf9] p-10 text-center shadow-[0_20px_40px_rgba(31,42,43,0.06)]">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.24em] text-[#8a4d2d]">
            Không tìm thấy
          </p>
          <h1 className="mb-4 font-[family-name:var(--font-heading)] text-4xl">
            Bài viết không tồn tại
          </h1>
          <p className="mb-6 text-[#536560]">
            Đường dẫn bạn mở hiện chưa có trong thư viện blog của HISGO.
          </p>
          <SmartBackButton
            fallbackHref="/blog"
            label="Quay lại"
            className="inline-flex items-center gap-2 rounded-full bg-[#1f2a2b] px-5 py-3 text-xs font-bold uppercase tracking-[0.18em] text-[#f7f1e7] cursor-pointer"
          />
        </div>
        <Footer />
      </div>
    );
  }

  const blocksHtml = renderBlogBlocksToHtml(post.contentBlocks);
  const rawArticleBody =
    blocksHtml ||
    `<p>${escapeHtml(post.excerpt || 'Nội dung bài viết đang được cập nhật.')}</p>`;
  const { htmlWithIds, tocItems, readingMinutes } =
    prepareBlogArticleHtml(rawArticleBody);
  const metadata = extractMetadata(post.contentBlocks);
  const validReferences = metadata.references.filter(
    (reference) => reference.title || reference.source || reference.url,
  );
  const excerptParagraphs = post.excerpt ? splitBlogParagraphs(post.excerpt) : [];
  const relatedPosts = getRelatedBlogPosts(post, allPosts, metadata.tags, 3);

  return (
    <main className="min-h-screen bg-[var(--bg-page)] text-[var(--ink)]">
      <Header activeTab="blog" />

      <AuthRequiredGate
        title="Đăng nhập để đọc bài Blog"
        description="Các bài viết chuyên khảo và chia sẻ từ thành viên chỉ dành cho người dùng đã đăng nhập HISGO."
      >
        <BlogReaderWorkspace
          post={post}
          htmlWithIds={htmlWithIds}
          tocItems={tocItems}
          readingMinutes={readingMinutes}
          tags={metadata.tags}
          references={validReferences}
          excerptParagraphs={excerptParagraphs}
          relatedPosts={relatedPosts}
          accentPalette={accentPalette}
        />
      </AuthRequiredGate>

      <Footer />
    </main>
  );
}
