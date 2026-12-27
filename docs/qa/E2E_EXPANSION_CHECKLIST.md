# CHECKLIST BỔ SUNG & CHUẨN HÓA KIỂM THỬ ĐA TẦNG — HISGO

> **Mốc đối chiếu mã nguồn:** Nhánh `main` commit `596340b` (`2026-12-20`) · **Ngày cập nhật:** `21/12/2026`  
> **Hiện trạng nền (đủ 5 tầng):** `86` BE Unit (`794/794` PASS, **`76.97%`** Lines) · `64` FE Unit (`271/271` PASS, **`82.36%`** Lines) · `12` BE API E2E (`111/111` PASS, `35/35` migrations) · `11` FE Playwright E2E (`74` ca: `72` PASS, `0` FAIL, `2` `test.skip` có điều kiện) · `4` Load Smoke (`p95 = 30.32–69.89 ms`, `0` `5xx`).  
> **Mục tiêu:** Đưa bộ kiểm thử đa tầng lên mức **0 ca skipped**, phủ đủ **AI**, **Duyệt bài 2 người trên UI**, **CMS mới (`/gamification`, `/users`, `ContentRevision`)**, vá các khoảng hở coverage/DB thật ở cả 5 tầng và dọn các ca trùng nhẹ.

---

## Thông tin nền & nguyên tắc thực thi

- **3 tài khoản đã seed sẵn** tại `backend/test/seed-ui-e2e.ts` (khai báo trong `frontend/tests/e2e/e2e.config.ts`):
  - `e2e_ui_learner` (`USER`)
  - `e2e_ui_author` (`MODERATOR`)
  - `e2e_ui_admin` (`ADMIN`)
- **Các endpoint AI thực tế trên Backend:**
  - `POST /ai-assistant/chat` (`OptionalAuthGuard`)
  - `GET /ai-sources/catalog` (`AuthGuard`)
  - `POST /flashcards/ai/generate-preview` & `POST /flashcards/decks/batch` (`AuthGuard`)
  - `POST /mindmaps/ai/generate-preview` (`AuthGuard`) *(đã hợp nhất thành 1 endpoint preview)*
- **Nguyên tắc Mock LLM trên CI:**
  - **Không gọi Vertex AI / Gemini thật trong CI** (tránh tốn quota và lỗi mạng ngẫu nhiên).
  - **FE Playwright:** dùng `page.route(...)` mock riêng phản hồi sinh nội dung AI; mọi thao tác tra cứu catalog, UI state và lưu PostgreSQL vẫn chạy thật.
  - **BE API E2E:** stub/override `GoogleAiService` để kiểm tra thật `AuthGuard` (`401`), `DTO Validation` (`400`), `AiSourceResolver` đọc DB thật và cô lập quyền sở hữu dữ liệu.

---

## 1. Xóa `2` ca `test.skip` trên CI & sửa tên test cũ

- [ ] **Seed thêm 1 bài Blog `LONG_FORM` đã xuất bản** trong `backend/test/seed-ui-e2e.ts` (ví dụ slug `e2e-ui-blog-chuyen-sau-hai-ba-trung`, `postType: PostType.LONG_FORM`, `status: ContentStatus.PUBLISHED`) và dọn sạch trong `cleanUiE2eFixtures()`.
  - *Tiêu chí PASS:* Ca `P0-02` trong `frontend/tests/e2e/blog-community-auth-p0.e2e.ts` chạy thật và PASS (không còn `skipped` ở Shard 1).
- [ ] **Seed thêm 1 Thời kỳ cha 0-node có thời kỳ con** trong `backend/test/seed-ui-e2e.ts` (ví dụ slug `e2e-ui-thoi-ky-cha-rong`, `parentId: null`, có con là `e2e-ui-dong-thoi-gian-hai-ba-trung`) và cập nhật ca `#05` trong `frontend/tests/e2e/unified-filters-and-timeline.e2e.ts` ưu tiên slug E2E này thay vì hardcode `lich-su-can-hien-dai`.
  - *Tiêu chí PASS:* Ca `#05` chạy thật và PASS (không còn `skipped` ở Shard 2).
- [ ] **Sửa tiêu đề test cũ `CMS02`** trong `frontend/tests/e2e/cms-all-blocks-smoke.e2e.ts` từ *"Khối Phim tư liệu"* thành *"Khối Hình ảnh & Tư liệu (chế độ Video)"* cho khớp nhãn UI hiện tại.

---

## 2. Luồng AI End-to-End (FE Playwright + BE API E2E)

### 2.1. Suite FE UI: `frontend/tests/e2e/ai-study-flows.e2e.ts` *(tạo mới)*
- [ ] **AI-01 (`AiSourcePicker` + Flashcard AI lưu DB thật):** Đăng nhập `e2e_ui_learner` → mở `/luyen-tap` hoặc `/the-ghi-nho` → mở modal *Tạo thẻ bằng AI* → tìm & tick chọn nguồn thật từ `GET /ai-sources/catalog` (`E2E Khởi nghĩa Hai Bà Trưng`) → mock `POST /flashcards/ai/generate-preview` trả 3 thẻ mẫu → bỏ chọn 1 thẻ, bấm **Lưu bộ thẻ** (`POST /flashcards/decks/batch` vào DB thật) → F5 xác nhận bộ thẻ mới gồm đúng 2 thẻ vẫn tồn tại.
- [ ] **AI-02 (`AiSourcePicker` + Mindmap AI Studio):** Mở `/so-do-tu-duy` → nhập prompt + chọn nguồn tường minh từ `AiSourcePicker` → mock `POST /mindmaps/ai/generate-preview` → xác nhận canvas hiển thị đủ node gốc + nhánh con → bấm lưu sơ đồ vào DB thật (`POST /mindmaps`) → F5 xác nhận sơ đồ mở lại đúng.
- [ ] **AI-03 (Sử Gia AI Chat có trích nguồn nội bộ & ca lỗi):** Mở hộp chat Sử Gia AI từ trang đọc bài → gửi câu hỏi (mock `POST /ai-assistant/chat` trả nội dung kèm link `/bai-viet/e2e-ui-khoi-nghia-hai-ba-trung`) → xác nhận link nguồn bấm được; kiểm tra ca âm khi API trả `500` hoặc `429` hiển thị thông báo thân thiện, không crash trang.
- [ ] **AI-04 (Xử lý lỗi/timeout khi AI sinh preview):** Mock `generate-preview` trả `503` → xác nhận tắt overlay loading animation, hiện thông báo lỗi và nút tạo lại không bị kẹt disabled.

### 2.2. Suite BE API E2E: `backend/test/ai-sources-and-assistant.e2e-spec.ts` *(tạo mới)*
- [ ] **`GET /ai-sources/catalog`:** Chưa đăng nhập trả `401`; đã đăng nhập trả đúng `Article` / `Lesson` / `Note` thuộc quyền xem của user, **không lộ** `Note` hoặc `WrongQuiz` của user khác.
- [ ] **`POST /ai-assistant/chat`:** Khách chưa đăng nhập vẫn gọi được (`OptionalAuthGuard`, trả `200`); payload rỗng/sai DTO trả `400`.
- [ ] **`POST /flashcards/ai/generate-preview` & `POST /mindmaps/ai/generate-preview`:** Chưa đăng nhập trả `401`; gửi `sourceIds` thuộc `Note` của user khác bị lọc bỏ/chặn an toàn.

---

## 3. Luồng Duyệt bài 2 người (*4-eyes*) & Kiểm duyệt trên UI (`/review`)

### Suite FE UI: `frontend/tests/e2e/cms-review-approval.e2e.ts` *(tạo mới)*
- [ ] **RV-01 (Duyệt Bài viết xuyên 2 tài khoản `MODERATOR` → `ADMIN`):**
  - `e2e_ui_author` (`MODERATOR`) vào `/articles/create` tạo bài viết mới & bấm **Gửi duyệt**.
  - Đổi phiên sang `e2e_ui_admin` (`ADMIN`) mở `/review` → thấy bài trong tab Bài viết chờ duyệt.
  - Bấm **Từ chối** khi để trống lý do → bị chặn validation; nhập lý do → từ chối thành công.
  - `MODERATOR` sửa & gửi duyệt lại → `ADMIN` bấm **Duyệt xuất bản** → mở URL công khai `/bai-viet/[slug]` xác nhận HTTP `200` và hiển thị nội dung.
- [ ] **RV-02 (Duyệt Blog dài `LONG_FORM`):** `USER` gửi duyệt bài tại `/blog/create` → `ADMIN` mở `/review?tab=BLOG` bấm duyệt xuất bản → bài xuất hiện ở `/blog`.
- [ ] **RV-03 (Xử lý Báo cáo vi phạm 1-click):** `USER` báo cáo 1 bài đăng → `ADMIN` / `MODERATOR` mở `/review?tab=REPORT` xử lý báo cáo → số đếm badge hàng chờ giảm ngay lập tức không cần F5.

---

## 4. CMS Gamification động, Quản lý Người dùng (`/users`) & Đề xuất sửa (`ContentRevision`)

### Suite FE UI: `frontend/tests/e2e/cms-gamification-and-users.e2e.ts` *(tạo mới)*
- [ ] **Chuẩn bị:**
  - Thêm hằng số route `CMS_GAMIFICATION = '/gamification'` vào `frontend/tests/e2e/e2e.config.ts`.
  - Seed thêm tài khoản `e2e_ui_superadmin` (`SUPERADMIN`) trong `backend/test/seed-ui-e2e.ts` (và dọn trong `cleanUiE2eFixtures()`).
- [ ] **GM-01 (Đồng bộ XP động từ CMS ra trang đọc):** `ADMIN` mở `/gamification`, đổi mức thưởng XP sự kiện `READ_ARTICLE` (ví dụ `25 → 35`) → lưu → mở `/bai-viet/e2e-ui-khoi-nghia-hai-ba-trung` xác nhận badge hiển thị đúng `+35 XP` (khôi phục lại `25 XP` ở `afterAll`).
- [ ] **GM-02 (Chặn quyền `/gamification`):** Học viên (`USER`) truy cập thẳng `/gamification` bị chặn bởi `CmsAccessGate`.
- [ ] **US-01 (RBAC 4 tầng trên `/users` & `isFeatured` trên `/articles`):** `MODERATOR` không có quyền nâng vai trò & không thấy nút `isFeatured`; `ADMIN` không sửa/khóa được `SUPERADMIN`; `SUPERADMIN` xem/lọc danh sách người dùng và bật/tắt `isFeatured` thành công.
- [ ] **CR-01 (Sửa chi tiết & Đề xuất chỉnh sửa `ContentRevision`):** Mở `/articles/[id]` & `/lessons/[id]` với nội dung đã `PUBLISHED` → `MODERATOR` gửi đề xuất sửa (`PROPOSAL`) → `ADMIN` mở `/review` kiểm tra đối chiếu diff (`ContentReviewWorkspace`) và chấp thuận/từ chối.

---

## 5. Bổ sung luồng Public phụ & Dọn ca trùng nhẹ

- [ ] **Quên mật khẩu (`/quen-mat-khau`):** Thêm `FORGOT_PASSWORD = '/quen-mat-khau'` vào `frontend/tests/e2e/e2e.config.ts`, kiểm tra validation email sai định dạng và gửi yêu cầu hợp lệ không lỗi console.
- [ ] **Ghi chú trực tiếp trên trang đọc bài (`/bai-viet/[slug]`):** Đăng nhập `e2e_ui_learner`, mở panel ghi chú tạo ghi chú mới gắn bài viết → F5 xác nhận nạp lại từ PostgreSQL → xóa ghi chú.
- [ ] **Dọn trùng nhẹ giữa các suite để rút ngắn thời gian CI:**
  - Gộp ca tìm kiếm `0` kết quả `/bai-viet` đang lặp giữa `public-and-auth.e2e.ts` (`#03`) và `comprehensive-public-matrix.e2e.ts` (`M08`).
  - Rút gọn `public-and-auth.e2e.ts` (`#11`) về smoke tải trang `/kham-pha-khai-niem` vì toàn bộ thao tác đã được bao phủ bởi `concept-canvas-sem.e2e.ts`.
  - Ghi rõ phạm vi tách biệt giữa `learner-journeys.e2e.ts` (`#12`: luồng chọn đề & đạt `100%`) và `comprehensive-public-matrix.e2e.ts` (`M12`: ca biên ẩn hộp gợi ý củng cố câu sai).

---

## 6. Bổ sung Backend API Integration E2E trên DB thật (`backend/test/`)

- [ ] **Gamification động DB/CMS** (xác nhận migration #35 `gamification_ranks_and_xp_rules` chạy thật trên PostgreSQL): kiểm tra `GET /gamification/public/xp-rules` và `GET`/`PATCH /gamification/admin/*` (chặn `401`/`403` với Guest/`USER`, cập nhật mức XP phản ánh ngay ra endpoint công khai).
- [ ] **Đề xuất chỉnh sửa (`ContentRevision` — `/content-revisions`):** kiểm chứng tạo `PROPOSAL`, lấy diff và áp dụng cập nhật vào `Article`/`Lesson` trong `$transaction` thật (chặn tự duyệt & rollback sạch khi lỗi).
- [ ] **Quản lý Người dùng RBAC 4 tầng (`/users`):** kiểm chứng trên DB thật quyền xem/đổi vai trò/khóa tài khoản (`MODERATOR` bị chặn `403`, `ADMIN` không sửa/khóa được `SUPERADMIN`).
- [ ] **Category & Timeline CRUD (`/categories`, `/timelines`):** kiểm chứng ràng buộc khóa ngoại khi xóa danh mục đang có con/bài viết và luồng gắn/sắp xếp `TimelineNodeArticle`.
- [ ] **Upload media (`/upload`):** kiểm chứng `AuthGuard` (`401`) và chặn MIME type/kích thước file không hợp lệ (`400`) qua HTTP thật.

---

## 7. Bổ sung Backend Unit Test (`backend/src/**/*.spec.ts`)

- [ ] **Nhóm `ai-sources`:** thêm unit test cho `ai-source-catalog.controller.ts` & `ai-source-catalog.service.ts` (đang `0%`), mở rộng `note-source.strategy.ts` (đang `40%`) và `wrong-quiz-source.strategy.ts` (đang `60%`).
- [ ] **Nhóm `gamification/listeners`:** thêm unit test cho các event listener cộng điểm thưởng XP (đang `0%`).
- [ ] **Nhóm `realtime`:** thêm unit test cho `BlogGateway` và `NotificationGateway` (đang `30.43%`).
- [ ] **Nhóm `content-revision` & `upload`:** nâng độ phủ dòng lệnh hai module đang dưới `70%` (`content-revision`: `55.83%`, `upload`: `68.80%`).

---

## 8. Bổ sung Frontend Unit & Component Test (`frontend/tests/unit/`)

- [ ] **`hooks/useEventCategories.ts`:** bổ sung test cho luồng tải/cache/lỗi (đang `11.11%` Lines, `0%` Functions — thấp nhất trong 14 mô-đun cốt lõi).
- [ ] **`features/lessons/extensions/typography.extension.ts`:** bổ sung test cho các command/cấu hình TipTap typography (đang `59.44%` Lines, `12.50%` Functions).
- [ ] **`services/auth/public-auth.service.ts`:** bổ sung các ca lỗi refresh token/logout/hết hạn phiên (đang `68.20%` Lines, kéo vượt `80%`).
- [ ] **Component/hook mới tuần 14 (ngoài 14 file coverage chính):** thêm unit test cho hook `useActivityXpReward` (lấy XP động từ CMS) và modal `MediaGalleryBlockEditor`.

---

## 9. Mở rộng Tầng 5 Load & Rate-limit Smoke (`backend/test/perf/load-smoke.mjs`)

- [ ] Thêm kịch bản đọc chi tiết bài viết nhiều khối (`GET /public/articles/:slug`) ở tải đồng thời `10 VUs` (`p95 <= 1000 ms`, `0` lỗi `5xx`).
- [ ] Thêm kịch bản đọc danh sách lộ trình học (`GET /public/learning-paths`) ở tải đồng thời `10 VUs` (`p95 <= 1000 ms`, `0` lỗi `5xx`).
- [ ] Thêm 1 kịch bản có xác thực hoặc tải nghiệp vụ nóng (nộp Quiz đồng thời hoặc `GET /gamification/public/xp-rules`) để kiểm tra không nghẽn DB khi nhiều học viên tương tác cùng lúc.

---

## 10. Kiểm chứng & Đồng bộ hồ sơ sau khi hoàn thành

- [ ] Chạy local & CI xác nhận: Backend Unit `npm run test:cov` (`>= 70%` Lines), Frontend Unit `npm run test:cov` (`>= 70%` Lines), Backend API E2E **`100%` PASS**, Frontend Playwright 2 shards **`0` failed · `0` skipped**, và Load Smoke **`100%` PASS (`0` lỗi `5xx`)**.
- [ ] Cập nhật đồng bộ số liệu mới vào:
  - `docs/qa/TEST_PLAN.md`
  - `docs/qa/TEST_CASES_RTM.md`
  - `docs/nop-ho-so-tlcn/09-ke-hoach-va-ket-qua-kiem-thu.md`
  - `docs/nop-ho-so-tlcn/09-Ho_So_Kiem_Thu_5_Tang_HISGO.docx`
