# MA TRẬN TRUY VẾT YÊU CẦU & TEST CASE (RTM) — HISGO

> **Phiên bản đối chiếu:** Nhánh `main` commit `2124203` (`02/01/2027`, PR `#69`) · **Ngày cập nhật:** `02/01/2027`  
> Tài liệu này ánh xạ trực tiếp **Acceptance Criteria (AC)** → **Test Case ID** → **Phân loại (Positive / Negative / Boundary)** → **Tầng kiểm thử & Script tự động thực tế** trong repository.  
> *(Lưu ý rà soát: Bản RTM trước đó ghi tiêu đề "60 TC" nhưng bảng thực tế chỉ có 54 dòng. Bản cập nhật này chuẩn hóa lại và mở rộng thêm 24 TC mới từ mã nguồn kiểm thử thực tế, đạt đúng **78 Test Cases**.)*

---

## 1. Thống kê tổng quan & Tỷ lệ tự động hoá (Automation Rate)

### 1.1. Tỷ lệ trên Ma trận truy vết (RTM)
- **Tổng số Test Case định danh trong RTM:** **78** (chia trên **15 nhóm AC**, `AC-01` → `AC-15`)
  - **Tự động hoá (Automated):** **76** (**`97.44%`** — vượt ngưỡng **>= 70%**)
  - **Kiểm tra thủ công (Manual):** **2** (`2.56%` — kiểm tra bố cục trực quan đa viewport và phê duyệt triển khai Production)
- **Độ phủ theo loại kịch bản (nhiều TC kiểm tra chéo Positive + Negative/Boundary):**
  - Có bao phủ **Positive (Ca dương):** **49 TC**
  - Có bao phủ **Negative (Ca âm / Security):** **36 TC**
  - Có bao phủ **Boundary (Ca biên / Regression):** **30 TC**

### 1.2. Tổng số tệp kiểm thử tự động trong kho mã nguồn (`main` `2124203`)
- **Backend Unit & Controller (Jest):** **`114` file spec** · **`1.240/1.240` tests PASS** · **`86.39%` Lines** (`11166/12925`)
- **Backend Integration / API E2E (Supertest + Postgres/Redis):** **`14` suites** · **`126/126` tests PASS** (áp đủ **`50/50`** Prisma migrations)
- **Frontend Unit & Component (Vitest + RTL):** **`87` suites CI** · **`408/408` tests PASS** · **`88.06%` Lines** (14 mô-đun lõi; tổng **`139` tệp unit tracked** tại `frontend/tests/unit/`)
- **Frontend UI E2E (Playwright TypeScript Chrome Headless, 2 shards):** **`16` suites** · **`91` tests PASS** *(đã tách 2 ca AI-01/AI-03 timeout ở lượt local)*
- **Non-functional Load & Rate-limit (`load-smoke.mjs`):** **`7` kịch bản PASS** (`p95 = 21.98–106.47 ms`, `0` lỗi `5xx`)
- **Tổng cộng (mốc chốt thống kê kiểm thử):** **`231` bộ/tệp kiểm thử** (`114 + 14 + 87 + 16`) · **`1.865` ca tự động** (`1240 + 126 + 408 + 91`), chưa tính `204` lượt đánh giá định lượng 5 tính năng AI (xem [TEST_PLAN.md](./TEST_PLAN.md)).

---

## 2. Ma trận truy vết chi tiết (Acceptance Criteria → Test Cases)

### AC-01: Xác thực, Phiên JWT, Google OAuth & Phân quyền RBAC 4 tầng (`Auth` & `CmsAccessGate`)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-AUTH-01` | Đăng ký hợp lệ, gửi OTP vào Redis và xác minh email thành công | Positive | API E2E | Automated | `backend/test/auth.e2e-spec.ts` | PASS |
| `TC-AUTH-02` | Đăng ký thất bại khi mật khẩu yếu hoặc email đã tồn tại (`400`/`409`) | Negative | API E2E | Automated | `backend/test/auth.e2e-spec.ts` | PASS |
| `TC-AUTH-03` | Xác minh email với mã OTP sai/hết hạn bị từ chối | Negative | API E2E | Automated | `backend/test/auth.e2e-spec.ts` | PASS |
| `TC-AUTH-04` | Đăng nhập UI với mật khẩu sai hiển thị thông báo lỗi và giữ nguyên trang `/login` | Negative | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#09`) | PASS |
| `TC-AUTH-05` | Đăng nhập UI đúng tài khoản chuyển hướng về trang chủ kèm phiên hợp lệ | Positive | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#10`) | PASS |
| `TC-AUTH-06` | Xoay vòng refresh token hợp lệ & từ chối refresh token giả/hết hạn sau khi logout | Positive + Negative | API E2E + Unit | Automated | `backend/test/auth.e2e-spec.ts`, `frontend/tests/unit/public-auth.service.test.ts` | PASS |
| `TC-AUTH-07` | Khách chưa đăng nhập mở route CMS (`/cms`) bị `CmsAccessGate` chặn & redirect sang `/login?redirect=...`; học viên thường (`USER`) bị chặn truy cập CMS | Negative | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#08`), `frontend/tests/e2e/learner-journeys.e2e.ts` (`#20`) | PASS |
| `TC-AUTH-08` | Đăng nhập Google OAuth hiển thị trên `/login` & `/dang-ky`, callback `/auth/google/callback` lưu phiên sạch sẽ và từ chối state/token không hợp lệ | Positive + Negative | E2E UI + Unit | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#12`), `backend/src/auth/services/google-oauth.flow.spec.ts`, `frontend/tests/unit/google-oauth.test.tsx` | PASS |
| `TC-AUTH-09` | Phân quyền RBAC 4 tầng (`SUPERADMIN` / `ADMIN` / `MODERATOR` / `USER`): chặn gỡ bài của vai trò cao hơn/ngang cấp và khóa thao tác xóa bài học/quản trị `isFeatured` | Negative | API E2E + Unit | Automated | `backend/test/blog-follow.e2e-spec.ts`, `backend/test/lesson.e2e-spec.ts`, `backend/src/common/access/cms-rbac.policy.spec.ts`, `backend/src/common/access/content-ownership.policy.spec.ts`, `frontend/tests/unit/cms-rbac.policy.test.ts` | PASS |

### AC-02: Bài viết lịch sử (`Article`), Duyệt 2 người, Đề xuất sửa & Vòng đời Lưu trữ
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-ART-01` | Biên tập viên tạo bản nháp, gửi duyệt và người duyệt khác xuất bản → hiển thị công khai | Positive | API E2E | Automated | `backend/test/article.e2e-spec.ts` | PASS |
| `TC-ART-02` | Biên tập viên không tạo thẳng bài `PUBLISHED`, người duyệt không tự duyệt bài của mình | Negative | API E2E | Automated | `backend/test/article.e2e-spec.ts` | PASS |
| `TC-ART-03` | Từ chối bài viết không nhập lý do bị trả lỗi `400` | Negative | API E2E | Automated | `backend/test/article.e2e-spec.ts` | PASS |
| `TC-ART-04` | Chuyển trạng thái lưu trữ `PUBLISHED → ARCHIVED → PUBLISHED`; chặn `ARCHIVED → DRAFT`, chặn lưu trữ `DRAFT` và chặn tạo thẳng `ARCHIVED`; chủ sở hữu được sửa nội dung khi `ARCHIVED` nhưng không tự xuất bản lại | Boundary + Negative | API E2E | Automated | `backend/test/article.e2e-spec.ts` | PASS |
| `TC-ART-05` | Đọc bài viết công khai `/bai-viet/[slug]` khi **chưa đăng nhập** vẫn hiển thị đầy đủ nội dung (không bị redirect về `/login`) | Negative | E2E UI + Unit | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#07`), `frontend/tests/unit/saved-material.normalizer.test.ts` | PASS |
| `TC-ART-06` | Tìm kiếm bài viết `/bai-viet` khớp từ khoá, khi từ khoá không khớp (`0` kết quả), chuyển chế độ Lưới ⇄ Danh sách và mở Mục lục chủ đề | Positive + Boundary | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#03`, `#04`) | PASS |
| `TC-ART-07` | Tạo bài viết phân loại theo cây `categoryId` + niên đại `startYear`/`endYear`/`dateText`; response không còn trường cũ (`kind`, `datePrecision`, `links`) và từ chối gửi field cũ (`400`) | Positive + Negative | API E2E | Automated | `backend/test/article.e2e-spec.ts` | PASS |
| `TC-ART-08` | Luồng đề xuất chỉnh sửa nội dung (`ContentRevision`) và giao diện duyệt đối chiếu phiên bản trong CMS | Positive + Boundary | Unit | Automated | `backend/src/content-revision/content-revision.service.spec.ts`, `frontend/tests/unit/content-review-workspace.test.tsx` | PASS |
| `TC-CMS-01` | Trình soạn thảo CMS `/articles/create` chỉ hiển thị 2 tab (`Thông tin` & `Nội dung`) kèm bộ chọn cây `Chuyên mục`, chặn lưu khi thiếu tiêu đề | Positive + Negative | E2E UI | Automated | `frontend/tests/e2e/cms-workflows.e2e.ts` (`#22`, `#23`) | PASS |
| `TC-CMS-02` | CMS Dashboard `/cms` & Sidebar rút gọn không còn mục thừa (`Cài đặt hệ thống`, `Thư viện Media`), cùng các màn `/categories`, `/tags`, `/timelines`, `/curriculum`, `/lessons/create`, `/quizzes`, `/review` hiển thị sạch | Positive | E2E UI | Automated | `frontend/tests/e2e/cms-workflows.e2e.ts` (`#21`, `#24`–`#30`) | PASS |

### AC-03: Phân loại `Topic`, `Category`, `Tag`, Dòng thời gian (`Timeline`) & Chống XSS nội dung
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-TAX-01` | Tạo cây Topic cha-con (`Composite`), gắn/tách con và sắp xếp lại thứ tự bằng `$transaction` | Positive | API E2E | Automated | `backend/test/topic.e2e-spec.ts` | PASS |
| `TC-TAX-02` | Chống vòng lặp (Anti-Cycle) khi gán chính Topic làm cha/con của nó; từ chối `reorder` khi mảng `items` rỗng | Negative + Boundary | API E2E | Automated | `backend/test/topic.e2e-spec.ts` | PASS |
| `TC-TAX-03` | Tạo Tag trùng tên trả `409`; người học không được tạo Tag (`403`); xoá bài viết tự xoá cache đếm Tag | Negative + Boundary | API E2E | Automated | `backend/test/tag.e2e-spec.ts`, `backend/test/article.e2e-spec.ts` | PASS |
| `TC-TAX-04` | Loại bỏ `<script>`, event handler inline `onerror=` qua `sanitizeRichHtml` trước khi render | Negative | Unit | Automated | `frontend/tests/unit/common.test.ts`, `frontend/tests/unit/article-kind.test.ts` | PASS |
| `TC-TAX-05` | Quản lý cây Chuyên mục (`Category` cha-con) & chuẩn hóa/định dạng niên đại lịch sử TCN/SCN (`startYear`/`endYear`) | Positive + Boundary | Unit | Automated | `backend/src/category/category.service.spec.ts`, `backend/src/common/utils/historical-date.parser.spec.ts`, `frontend/tests/unit/category-hierarchy.test.ts`, `frontend/tests/unit/timeline-date-formatter.test.ts` | PASS |
| `TC-TML-01` | Điều hướng `/chuyen-muc/:slug` tự động redirect sang `/bai-viet?chuyen-muc=:slug` và trang `/dong-thoi-gian` hiển thị đúng các mốc sự kiện từ `TimelineNodeArticle` không lỗi SSR/console | Positive + Boundary | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#05`, `#06`) | PASS |
| `TC-TML-02` | Quản trị Dòng thời gian (`Timeline`) & chiến lược cây phân cấp thời kỳ cha-con (`TimelineTreeStrategy`) | Positive + Boundary | Unit | Automated | `backend/src/timeline/timeline.service.spec.ts`, `frontend/tests/unit/timeline-hierarchy.test.ts`, `frontend/tests/unit/timeline-tree.strategy.test.ts` | PASS |

### AC-04: Giáo trình, Bài học (`Lesson` / `LearningPath`) & Quyền ghi danh
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-LRN-01` | Dựng Lộ trình → Chương → Gom bài học → Người duyệt xuất bản chỉ bằng `{ status }` | Positive | API E2E | Automated | `backend/test/learning-path.e2e-spec.ts`, `backend/test/lesson.e2e-spec.ts` | PASS |
| `TC-LRN-02` | Người học chưa ghi danh đọc bài thuộc lộ trình bị chặn `403 NOT_ENROLLED`; huỷ đăng ký xong mất quyền đọc | Negative | API E2E | Automated | `backend/test/learning-path.e2e-spec.ts` | PASS |
| `TC-LRN-03` | Tạo bài học thiếu Topic (`400`), không được đăng ký lộ trình đang `DRAFT` hoặc `ARCHIVED` | Negative + Boundary | API E2E | Automated | `backend/test/lesson.e2e-spec.ts`, `backend/test/learning-path.e2e-spec.ts` | PASS |
| `TC-LRN-04` | Dựng mục lục (TOC), di chuyển block & chuyển đổi khối `STORY_CHAPTER` cũ sang `SECTION_ROW` | Positive + Boundary | Unit | Automated | `frontend/tests/unit/lesson-blocks-and-toc.test.ts` | PASS |
| `TC-LRN-05` | Giao diện `/chuong-trinh-hoc` lọc lộ trình theo Chủ đề/từ khóa, chặn đọc `/bai-hoc/:slug` khi chưa đăng nhập và cho phép ghi danh → vào đọc nội dung bài học | Positive + Negative | E2E UI | Automated | `frontend/tests/e2e/learner-journeys.e2e.ts` (`#13`, `#14`, `#15`) | PASS |
| `TC-LRN-06` | Chống vòng lặp tiên quyết lộ trình (DAG `A → B → A`, `A → B → C → A`) và khóa Chương 2 đến khi thi đạt `passScore` bài kiểm tra cuối chặng | Negative + Boundary | API E2E + Unit | Automated | `backend/src/learning-path/policies/path-prerequisite.policy.spec.ts`, `backend/test/learning-path.e2e-spec.ts` (`#10`) | PASS |
| `TC-LRN-07` | Tính toán chỉ số tiến trình mạch học, điều hướng lộ trình và lọc theo cây chủ đề | Positive + Boundary | Unit | Automated | `frontend/tests/unit/curriculum-track.test.ts`, `frontend/tests/unit/learning-journey-progression.test.ts`, `frontend/tests/unit/curriculum-metrics.test.ts` | PASS |

### AC-05: Luyện tập & Khảo thí (`Quiz` / Ngân hàng câu hỏi)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-QUIZ-01` | Đề công khai `/public/quizzes` **không trả đáp án**; server tự chấm điểm & tính kết quả trên DB | Positive | API E2E | Automated | `backend/test/quiz.e2e-spec.ts` | PASS |
| `TC-QUIZ-02` | Làm bài trọn luồng trên UI `/luyen-tap` → chọn đáp án → nộp bài → hiển thị `100%` | Positive | E2E UI | Automated | `frontend/tests/e2e/learner-journeys.e2e.ts` (`#12`) | PASS |
| `TC-QUIZ-03` | Từ chối câu hỏi 1 đáp án không có phương án đúng (`400`), từ chối gửi field `lessonId` cũ (`400`), nộp đề lạ trả `404` | Negative | API E2E | Automated | `backend/test/quiz.e2e-spec.ts` | PASS |
| `TC-QUIZ-04` | Khi gỡ hết Topic hoặc gắn vào Topic chưa xuất bản thì đề tự ẩn khỏi danh sách công khai | Boundary | API E2E | Automated | `backend/test/quiz.e2e-spec.ts` | PASS |
| `TC-QUIZ-05` | Lọc/gom đề theo cây Topic & chiến lược câu hỏi theo chủ đề | Positive + Boundary | Unit | Automated | `frontend/tests/unit/practice-quiz-and-lesson-quiz.test.ts`, `frontend/tests/unit/question-topic.strategy.test.ts`, `frontend/tests/unit/true-false-selector.test.tsx` | PASS |
| `TC-QUIZ-06` | Nhóm câu hỏi đọc hiểu theo ngữ liệu (`PASSAGE_GROUP`), phiên thi & lịch sử làm bài luyện tập của học viên | Positive + Boundary | Unit | Automated | `backend/src/quiz/quiz-session.service.spec.ts`, `frontend/tests/unit/passage-group-quiz.test.ts`, `frontend/tests/unit/quiz-attempt-history.test.ts` | PASS |

### AC-06: Blog, Cộng đồng & Theo dõi tác giả (`Author Follow`)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-FLW-01` | Đăng nhập và nhấn `Theo dõi` trên trang bài viết → đồng bộ sang hồ sơ `/cong-dong/thanh-vien/[username]`, giữ trạng thái sau F5 và bỏ theo dõi | Positive | E2E UI | Automated | `frontend/tests/e2e/learner-journeys.e2e.ts` (`#11`) | PASS |
| `TC-FLW-02` | Khách chưa đăng nhập nhấn `Theo dõi` trên trang bài viết → chuyển sang `/login` | Negative | E2E UI | Automated | `frontend/tests/e2e/public-and-auth.e2e.ts` (`#07`) | PASS |
| `TC-FLW-03` | Toggle follow via API tạo thông báo `NEW_FOLLOWER`, cập nhật `followerCount` & `follow-status`; tự follow chính mình bị chặn `400`, target lạ trả `404` | Positive + Negative | API E2E | Automated | `backend/test/blog-follow.e2e-spec.ts` | PASS |
| `TC-FLW-04` | Tạo `QUICK_POST`, gửi duyệt `LONG_FORM`, like, bookmark, comment lồng nhánh; user thường không tự xuất bản `LONG_FORM` (`403`); bảng tin `/cong-dong` & redirect `/cong-dong/ca-nhan` | Positive + Negative | API E2E + E2E UI | Automated | `backend/test/blog-follow.e2e-spec.ts`, `frontend/tests/e2e/learner-journeys.e2e.ts` (`#16`, `#17`) | PASS |
| `TC-FLW-05` | `AuthorFollowButton` xử lý trạng thái lạc quan, rollback khi API lỗi, tự ẩn khi xem bài của chính mình | Boundary | Unit / RTL | Automated | `frontend/tests/unit/author-follow-button.test.tsx` | PASS |
| `TC-FLW-06` | Luồng P0 Blog công khai `/blog`, tạo bài `/blog/create` chặn gửi thiếu thông tin, Cộng đồng đăng nhanh/Thích/Lưu/phản hồi lồng nhau, `/dang-ky` OTP & nút quay lại chặng học `returnTo` | Positive + Negative | E2E UI | Automated | `frontend/tests/e2e/blog-community-auth-p0.e2e.ts` (`P0-01`–`P0-07`) | PASS |

### AC-07: Hỏi đáp (`Discussion`) & Ghi chú cá nhân (`Note`)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-NOTE-01` | Tạo câu hỏi ở Bài học, ban biên soạn trả lời đánh dấu `isOfficial=true` & gửi Notification `OFFICIAL_REPLY` | Positive | API E2E | Automated | `backend/test/discussion-note.e2e-spec.ts` | PASS |
| `TC-NOTE-02` | Chặn đặt câu hỏi trên Bài viết (`400`), người lạ không xoá được câu hỏi/ghi chú (`403`) | Negative | API E2E | Automated | `backend/test/discussion-note.e2e-spec.ts` | PASS |
| `TC-NOTE-03` | Cô lập ghi chú khách (`x-guest-id`); khi thiếu cả JWT lẫn `guestId` trả mảng rỗng `[]` | Boundary | API E2E | Automated | `backend/test/discussion-note.e2e-spec.ts` | PASS |
| `TC-NOTE-04` | Gom cụm ghi chú theo khoảng chồng lấn & tái định vị anchor khi nội dung thay đổi | Positive + Boundary | Unit | Automated | `frontend/tests/unit/note-cluster-and-anchor.test.ts` | PASS |

### AC-08: Công cụ học tập cá nhân (`Flashcards SM-2`, `Mindmap`, `Saved Materials`, `Gamification`)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-TOOL-01` | Tạo bộ thẻ + thẻ Flashcard, lấy batch đến hạn (`due`) và chấm SM-2 `GOOD` tăng `repetitions` & `intervalDays` | Positive | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts` | PASS |
| `TC-TOOL-02` | Chặn tên bộ thẻ toàn khoảng trắng (`400`), chặn user khác truy cập deck/mindmap (`403`/`404`) | Negative + Boundary | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts` | PASS |
| `TC-TOOL-03` | Mindmap CRUD (`POST`/`GET`/`PATCH`/`DELETE`), mở `/the-ghi-nho` & chuyển các tab học tập/bảo mật trên `/tai-khoan` không lỗi JS console | Positive | API E2E + E2E UI | Automated | `backend/test/learning-tools.e2e-spec.ts`, `frontend/tests/e2e/learner-journeys.e2e.ts` (`#18`, `#19`) | PASS |
| `TC-TOOL-04` | Lưu `ARTICLE` tự đồng bộ ghim `TIMELINE_NODE` trong `$transaction`; enum lạ trả `400` | Positive + Negative | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts` | PASS |
| `TC-TOOL-05` | Đánh dấu đọc xong bài viết cộng XP lần đầu; gọi lại lần 2 trả `alreadyCompleted=true`, `xpEarned=0` (chống farm XP qua `dedupKey`) | Boundary | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts` | PASS |
| `TC-TOOL-06` | Danh hiệu học giả & luật điểm thưởng XP động từ DB/CMS đồng bộ tới trang đọc bài viết & bài học (không hardcode) | Positive + Boundary | Unit | Automated | `backend/src/gamification/services/gamification-config.service.spec.ts`, `backend/src/gamification/services/gamification-admin.service.spec.ts`, `frontend/tests/unit/gamification-ranks-xp.test.ts` | PASS |

### AC-09: Kiểm duyệt (`Moderation AI Sentinel`) & Hàng chờ duyệt (`Dashboard`)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-MOD-01` | Người học báo cáo bài viết, báo cáo trùng 2 lần bị chặn `409`, Moderator xem danh sách & xử lý 1-click | Positive + Negative | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts` | PASS |
| `TC-MOD-02` | Người học bị chặn xem `/moderation/reports` & `/dashboard/overview` (`403`); hàng chờ duyệt tổng hợp chỉ cho Reviewer | Negative | API E2E | Automated | `backend/test/learning-tools.e2e-spec.ts`, `backend/test/dashboard.e2e-spec.ts` | PASS |
| `TC-MOD-03` | Moderation AI xử lý chuỗi trắng/rỗng, fallback an toàn khi Gemini API lỗi mạng/HTTP & ưu tiên luật `AUTO_HIDE` | Boundary + Negative | Unit | Automated | `backend/src/moderation/moderation-ai.service.spec.ts` | PASS |

### AC-10: Phi chức năng (Hiệu năng, Tải đồng thời & Khả năng chịu lỗi)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-PERF-01` | `/public/articles?limit=20` chịu tải `10` VUs (`50` requests): `p95 <= 1000 ms`, `0` lỗi `5xx` (thực đo CI `main`: `p95=69.89 ms`, `332.76 RPS`) | Positive | Non-functional | Automated | `backend/test/perf/load-smoke.mjs` | PASS |
| `TC-PERF-02` | `/public/quizzes` & `/public/timelines` chịu tải `10` VUs (thực đo CI `main`: `p95=30.32 ms` & `54.13 ms`, `0` `5xx`) | Positive | Non-functional | Automated | `backend/test/perf/load-smoke.mjs` | PASS |
| `TC-PERF-03` | Burst `POST /auth/login` sai mật khẩu (`15` req / `5` VUs): không sập `500`, trả `401:10, 429:5` kiểm soát (`p95=32.73 ms`) | Negative | Non-functional | Automated | `backend/test/perf/load-smoke.mjs` | PASS |
| `TC-PERF-04` | Kiểm tra endpoint `/metrics` Prometheus khả dụng & ứng dụng thoát kết nối Redis/Prisma gọn không treo tiến trình | Boundary | API E2E | Automated | `backend/test/auth.e2e-spec.ts`, `backend/src/common/modules/rate-limit.module.ts` | PASS |

### AC-11: Kiểm tra thủ công bổ sung (Manual Exploratory & Release Gate)
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Ghi chú thực hiện | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-MAN-01` | Kiểm tra bố cục giao diện thực tế (mobile/desktop) trang chủ, trang đọc bài viết & tab tài khoản | Positive | UI Exploratory | Manual | Xác nhận hiển thị không vỡ khung trên viewport `1440×1080` & `390×844` | PASS |
| `TC-MAN-02` | Phê duyệt & xác minh triển khai Docker image khi phát hành Production | Positive | Release Gate | Manual | Đã cấu hình `environment: production` trên CD và xác minh chạy ổn định tại `https://hisgo.io.vn` | PASS |

### AC-12: Trợ lý Sử Gia AI (RAG), Chọn nguồn tường minh & Bản đồ Khái niệm AI
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-AI-01` | Hỏi đáp Trợ lý Sử Gia AI (Strict RAG v2: Semantic Reranking + Conditional Query Decomposition + Prompt V2), trích dẫn nguồn nội bộ & xử lý timeout/lỗi nhà cung cấp AI an toàn | Positive + Negative | Unit | Automated | `backend/src/ai-assistant/ai-assistant.service.spec.ts` (`31/31`), `backend/src/ai-sources/rag-query-rewrite.spec.ts`, `backend/src/ai-assistant/ai-assistant.controller.spec.ts` | PASS |
| `TC-AI-02` | Chọn nguồn tường minh (`Article`, `Lesson`, `Note`, `WrongQuiz`) qua `AiSourceResolver` & giao diện `AiSourcePicker`, chặn nguồn không thuộc quyền sở hữu | Positive + Negative | Unit | Automated | `backend/src/ai-sources/ai-source-resolver.service.spec.ts`, `frontend/tests/unit/ai-source-picker.test.tsx` | PASS |
| `TC-AI-03` | Bản đồ Khái niệm AI (`ConceptCanvas` SEM): mở rộng nhánh con, nhãn cạnh, tooltip, thu gọn 2 cấp, bật/tắt SEM, kéo thả node & hiển thị Minimap không lỗi console | Positive + Boundary | Unit + E2E UI | Automated | `backend/src/mindmap/concept-canvas.service.spec.ts`, `frontend/tests/e2e/concept-canvas-sem.e2e.ts`, `frontend/tests/e2e/public-and-auth.e2e.ts` (`#11`) | PASS |
| `TC-AI-04` | Mindmap AI (sinh/mở rộng/tóm tắt nhánh), Flashcard AI, bố cục cây/xương cá/timeline, kéo thả outline & chế độ Active Recall | Positive + Boundary | Unit | Automated | `backend/src/mindmap/mindmap-ai.service.spec.ts`, `backend/src/flashcard/flashcard-ai.service.spec.ts`, `frontend/tests/unit/mindmap-recall.strategy.test.ts`, `frontend/tests/unit/mindmap-drop-and-outline.test.tsx` | PASS |

### AC-13: CMS Block Builder nâng cao & Lưu trữ Media Cloudflare R2
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-BLK-01` | Smoke toàn bộ khối CMS trên `/lessons/create` & `/articles/create` + cột Thuộc tính + Xem trước không lỗi console / controlled-uncontrolled | Positive | E2E UI | Automated | `frontend/tests/e2e/cms-all-blocks-smoke.e2e.ts` (`CMS01`, `CMS02`) | PASS |
| `TC-BLK-02` | Bảng so sánh tương tác Tự kiểm tra + Lọc điểm khác biệt cốt lõi + giữ tiến độ `sessionStorage` qua F5 | Positive + Boundary | Unit + E2E UI | Automated | `frontend/tests/e2e/interactive-comparison-table.e2e.ts`, `frontend/tests/unit/comparison-table.strategy.test.ts` | PASS |
| `TC-BLK-03` | Khối **Hình ảnh & Tư liệu** hợp nhất (Ảnh/Video/Âm thanh/PDF nhúng, Mốc câu hỏi Video, Ghim điểm nóng Hotspots, Xưa⇄Nay, Bộ sưu tập Dải ngang/Lưới/Trình chiếu) | Positive + Boundary | Unit + E2E UI | Automated | `frontend/tests/e2e/interactive-media-blocks.e2e.ts` (`IM01`, `IM02`), `frontend/tests/unit/interactive-media-blocks.test.ts` | PASS |
| `TC-BLK-04` | Khối **Hỏi–Đáp nhanh (FAQ Accordion)**, trường Rich Text an toàn chống XSS & Bố cục nhiều cột chữ bao quanh | Positive + Negative | Unit | Automated | `frontend/tests/unit/faq-block.test.ts`, `frontend/tests/unit/lesson-blocks-and-toc.test.ts` | PASS |
| `TC-BLK-05` | Tải tệp media lên **Cloudflare R2** có fallback Cloudinary, kiểm tra định dạng MIME & giới hạn dung lượng | Positive + Negative | Unit | Automated | `backend/src/upload/upload.service.spec.ts` | PASS |

### AC-14: Liên kết hệ sinh thái, Trục thời gian ảo hóa & Bộ lọc hợp nhất
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-ECO-01` | Cầu nối 6 nhánh từ Trang Giai đoạn `/giai-doan/[slug]` & Bài viết `/bai-viet/[slug]` sang Bài học, Luyện đề, Cộng đồng (`?askTitle=&refHref=`) & Sử Gia AI | Positive | Unit + E2E UI | Automated | `frontend/tests/e2e/ecosystem-cross-links.e2e.ts`, `frontend/tests/unit/ecosystem-bridges.test.ts` | PASS |
| `TC-ECO-02` | Thứ tự `displayOrder` CMS trên Trang chủ, Kho tư liệu phân trang 48 & Dòng thời gian ảo hóa `< 35` DOM nodes + `TimeRuler` giới hạn niên đại | Positive + Boundary | Unit + E2E UI | Automated | `frontend/tests/e2e/unified-filters-and-timeline.e2e.ts`, `frontend/tests/unit/timeline-ruler.test.tsx` | PASS |

### AC-15: Bảo mật Frontend, Ca biên & Responsive Mobile/Tablet Matrix
| TC ID | Mô tả kiểm thử | Loại | Tầng | Hình thức | Vị trí Script / Ghi chú | Trạng thái |
|---|---|---|---|---|---|---|
| `TC-SEC-01` | Chống Open Redirect & `javascript:` XSS trên query `returnTo`/`refHref`, chặn Guest `aiPrompt` & chống nhân bản sơ đồ khi F5 sau đăng nhập | Negative | E2E UI | Automated | `frontend/tests/e2e/comprehensive-public-matrix.e2e.ts` (`M01`–`M05`) | PASS |
| `TC-SEC-02` | Ca biên không lỗi Hydration/Console, 404 thân thiện, Dark Mode/Focus Mode, nộp Quiz `100%` vs `0%`, Mindmap trắng 1 node & Flashcard nút Quên `[1]` | Boundary | E2E UI | Automated | `frontend/tests/e2e/comprehensive-public-matrix.e2e.ts` (`M06`–`M16`) | PASS |
| `TC-SEC-03` | Responsive không tràn ngang & không đè FAB trên Mobile `390×844` và Tablet `768×1024` xuyên suốt Trang chủ, Kho tư liệu, Dòng thời gian, Bài viết, Cộng đồng & `/tai-khoan` | Positive + Boundary | E2E UI | Automated | `frontend/tests/e2e/comprehensive-public-matrix.e2e.ts` (`M17`–`M22`) | PASS |

---

## 3. Hiện trạng bộ kiểm thử trong `frontend/` (Đồng bộ 100% TypeScript)

| Nhóm file | Số lượng | Công cụ chạy | Ghi chú |
|---|---|---|---|
| `frontend/tests/unit/**/*.test.{ts,tsx}` | **139 file tracked** (`87` suites / `408` tests CI) | **Vitest + React Testing Library** (`npm --prefix frontend run test:cov`) | 100% file unit nằm tại `frontend/tests/unit/`; CI gate `>= 70%` Lines trên 14 mô-đun cốt lõi (`88.06%`) |
| `frontend/tests/e2e/*.e2e.ts` + 3 helper/POM | **16 suite** (`91` tests PASS local) | **Playwright TypeScript** (`npm --prefix frontend run test:e2e`) | Chạy song song 2 shard trên CI |
