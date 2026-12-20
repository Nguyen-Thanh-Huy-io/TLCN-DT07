import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Danh mục tập trung toàn bộ 31 nhóm Swagger Tag khớp 1-1 với @ApiTags trên các Controller.
 * Tránh tag cũ/mồ côi và đảm bảo mọi endpoint hiển thị mô tả rõ ràng trên /docs (local/staging).
 */
export const SWAGGER_API_TAGS: ReadonlyArray<readonly [string, string]> = [
  [
    'Auth - Xác thực & Phân quyền',
    'Endpoints xác thực đăng ký, đăng nhập, OTP, đổi mật khẩu và Google OAuth',
  ],
  [
    'Account - Tài khoản của tôi',
    'Hồ sơ cá nhân, đổi mật khẩu và đăng xuất mọi thiết bị của người dùng đang đăng nhập',
  ],
  [
    'Users - Quản lý Người dùng',
    'Endpoints quản trị danh sách người dùng và phân quyền CMS',
  ],
  [
    'Public Content (Trang công khai)',
    'Dữ liệu công khai cho Trang chủ, Thư viện bài viết, Dòng thời gian, Giai đoạn và Đề luyện tập',
  ],
  [
    'Public Concept Canvas - Bản đồ Khái niệm Không gian AI',
    'Khám phá mối liên kết khái niệm lịch sử & quan hệ ngữ nghĩa (SEM) bằng AI',
  ],
  [
    'AI Assistant - Trợ lý Sử học & Điều hướng HISGO',
    'Hỏi đáp Sử Gia AI (Vertex AI RAG + Google Grounding) và gợi ý điều hướng học tập',
  ],
  [
    'Articles (Bài viết)',
    'Quản trị CMS bài viết tư liệu lịch sử, trạng thái xuất bản và duyệt nội dung',
  ],
  [
    'Categories (Chuyên mục bài viết)',
    'Quản trị cây chuyên mục phân loại bài viết lịch sử (động N cấp)',
  ],
  ['Topics - Chủ đề Lịch sử', 'Quản trị cây chủ đề / giai đoạn lịch sử đa cấp'],
  [
    'Timelines (Dòng thời gian)',
    'Quản trị các trục dòng thời gian biên niên sử và liên kết bài viết vào mốc',
  ],
  [
    'Tags (Nhãn phân loại)',
    'Quản trị nhãn/thẻ tìm kiếm dùng chung cho bài viết, bài học và cộng đồng',
  ],
  [
    'Lessons - Bài học Lịch sử',
    'Quản trị bài học Block Builder tương tác (video checkpoint, ảnh hotspot, bảng so sánh)',
  ],
  [
    'Learning Paths - Lộ trình học & Cấu trúc chương',
    'Quản trị lộ trình học tập, chương học và thứ tự bài học (HISGO Studio)',
  ],
  [
    'Questions - Ngân hàng câu hỏi tập trung',
    'Quản trị ngân hàng câu hỏi trắc nghiệm lịch sử',
  ],
  [
    'Quizzes - Quản lý bộ đề thi & ôn tập độc lập',
    'Quản trị đề kiểm tra, gắn câu hỏi và nộp bài luyện tập',
  ],
  [
    'Learner - Đăng ký lộ trình & tiến độ học',
    'Ghi danh lộ trình, theo dõi hoàn thành bài học và lịch sử hoạt động của người học',
  ],
  [
    'Mindmaps - Sơ đồ tư duy Lịch sử',
    'Tạo, chỉnh sửa sơ đồ tư duy React Flow, Active Recall và xuất Flashcard',
  ],
  [
    'Flashcards - Thẻ ghi nhớ SM-2',
    'Quản lý bộ thẻ ghi nhớ và lập lịch ôn tập ngắt quãng theo thuật toán SM-2',
  ],
  [
    'Notes (Ghi chú bài học & bài viết)',
    'Ghi chú bôi đen văn bản và lớp vẽ tay gắn neo trên bài đọc',
  ],
  [
    'Tư liệu đã lưu (bài viết / bài học / dấu mốc lịch sử)',
    'Đánh dấu và truy xuất nhanh các tư liệu người dùng đã lưu',
  ],
  [
    'Blog / Community',
    'Bảng tin cộng đồng sử học, chia sẻ bài viết, bình luận và theo dõi thành viên',
  ],
  [
    'Discussions (Hỏi đáp & Thảo luận)',
    'Trao đổi hỏi đáp theo từng bài học và bài viết lịch sử',
  ],
  [
    'Gamification - Chuỗi ngày học, Mục tiêu & Thành tựu',
    'Theo dõi streak, điểm kinh nghiệm, mục tiêu ngày và huy hiệu của người học',
  ],
  [
    'Gamification Admin - Quản trị Huy hiệu & Nhịp học tập',
    'Quản trị danh mục huy hiệu và cấu hình gamification',
  ],
  [
    'Notifications (Thông báo)',
    'Thông báo trong ứng dụng về duyệt bài, tương tác cộng đồng và thành tựu',
  ],
  [
    'Content revisions (Phiên bản nội dung)',
    'Lịch sử chỉnh sửa, so sánh khác biệt và phê duyệt bản sửa nội dung CMS',
  ],
  [
    'Moderation (AI Sentinel & CMS)',
    'Kiểm duyệt nội dung cộng đồng bằng AI Sentinel và xử lý báo cáo vi phạm',
  ],
  [
    'Dashboard - Thống kê & Tổng quan CMS',
    'Số liệu tổng quan hệ thống và hàng chờ duyệt hợp nhất CMS',
  ],
  [
    'Upload',
    'Tải lên hình ảnh và tệp phương tiện lên Cloudflare R2 / lưu trữ tĩnh',
  ],
  ['health', 'Endpoints kiểm tra sức khỏe hệ thống'],
  ['metrics', 'Endpoints theo dõi giám sát hệ thống (JSON & Prometheus)'],
];

export function setupSwagger(app: INestApplication): void {
  const builder = new DocumentBuilder()
    .setTitle('Hệ Thống Học Lịch Sử Online API')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Nhập JWT access token để xác thực',
        in: 'header',
      },
      'JWT-auth',
    );

  for (const [name, description] of SWAGGER_API_TAGS) {
    builder.addTag(name, description);
  }

  const config = builder.build();

  const document = SwaggerModule.createDocument(app, config, {
    extraModels: [],
  });

  // Customize Swagger UI
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'Tài liệu API Hệ Thống Học Lịch Sử Online',
    customfavIcon:
      process.env.SWAGGER_FAVICON_URL ||
      `https://${'nestjs.com/img/logo-small.svg'}`,
    customCss: `
      .swagger-ui .topbar { display: none }
      .swagger-ui .info { margin: 20px 0 }
      .swagger-ui .scheme-container { margin: 20px 0 }
    `,
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      showRequestDuration: true,
      tryItOutEnabled: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });
}
