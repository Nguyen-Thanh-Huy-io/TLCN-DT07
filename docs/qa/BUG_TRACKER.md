# BÁO CÁO BUG TRACKER & VÒNG ĐỜI LỖI — HISGO

> **Hệ thống quản lý lỗi chính thức:** [GitHub Issues — Nguyen-Thanh-Huy-io/TLCN-DT07](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues)  
> **Ngày đối chiếu mã nguồn & GitHub Issues:** `02/01/2027` (commit `main` `2124203`, PR `#69`)  
> **Tiêu chuẩn cổng phát hành:** `0` defect mức **Blocker / Critical / Major / Minor** còn ở trạng thái `Open`.

---

## 1. Quy trình vòng đời lỗi (Defect Lifecycle)

```mermaid
flowchart LR
    Open["1. Open (New)<br/>Ghi nhận từ Test / Audit"] --> InProgress["2. In Progress<br/>Phân tích Root Cause & Sửa code"]
    InProgress --> Fixed["3. Fixed + Regression Test<br/>Viết test chặn tái diễn"]
    Fixed --> Verified["4. Verified (status:verified)<br/>Chạy toàn bộ suite CI PASS"]
    Verified --> Closed["5. Closed (Completed)<br/>Đóng Issue kèm link kiểm chứng"]
```

### Quy ước nhãn (Labels) trên GitHub Issues
- `severity:blocker` — Chặn build/deploy hoặc làm sập toàn hệ thống.
- `severity:critical` — Hỏng luồng nghiệp vụ cốt lõi / mất an toàn truy cập trên luồng chính.
- `severity:major` — Ảnh hưởng vận hành, phân quyền hoặc độ tin cậy quy trình kiểm thử/CI.
- `severity:minor` — Tồn đọng nhỏ không chặn phát hành (backlog cải tiến).
- `status:verified` — Đã khắc phục và có regression test / kiểm chứng xác nhận PASS.

---

## 2. Thống kê trạng thái Defect hiện tại (GitHub Issues `#3`–`#11`, `#40`–`#43`, `#46`)

| Mức độ / Nhóm | Tổng ghi nhận | Đã đóng (`Closed` + Verified) | Đang mở (`Open`) | Đạt ngưỡng Gate? |
|---|---:|---:|---:|---|
| **Blocker** | 0 | 0 | **0** | ✅ ĐẠT (`0` open) |
| **Critical** | 3 | 3 | **0** | ✅ ĐẠT (`0` open) |
| **Major** | 3 | 3 | **0** | ✅ ĐẠT (`0` open) |
| **Minor** | 1 | 1 (`#7` đã đóng) | **0** | ✅ ĐẠT (`0` open) |
| **Cải tiến & Bug UX/Reader (`#40–#43`, `#46`)** | 5 | 5 | **0** | ✅ ĐẠT (`0` open) |
| **Tổng cộng** | **12** | **12** | **0** | **PASS Gate** |

---

## 3. Chi tiết 7 Defect trên GitHub Issues & Bằng chứng Regression Test

### `[BUG-001]` Flashcards: Thiếu Prisma migration cho bảng `flashcard_decks` & `flashcards` gây HTTP `500`
- **GitHub Issue:** [#3](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/3) · **Ngày đóng:** `2026-11-20`
- **Mức độ:** `severity:critical` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Phát hiện tại:** Tầng API Integration E2E ([learning-tools.e2e-spec.ts](../../backend/test/learning-tools.e2e-spec.ts)) khi gọi `POST /flashcards/decks` trên DB dựng mới từ `migrations/`.
- **Nguyên nhân gốc:** [flashcard.prisma](../../backend/prisma/schema/flashcard.prisma) khai báo 2 model nhưng thiếu file migration (unit test mock Prisma nên không bắt được).
- **Khắc phục:** Tạo và kiểm tra SQL tại [20261121021500_flashcards/migration.sql](../../backend/prisma/migrations/20261121021500_flashcards/migration.sql).
- **Regression Test:** `npm run test:e2e:prepare` (hiện áp đủ **`35/35` migrations**) + [learning-tools.e2e-spec.ts](../../backend/test/learning-tools.e2e-spec.ts) (`14/14` suite E2E PASS trên CI `main`).

### `[BUG-002]` Public Reader: Khách chưa đăng nhập đọc bài viết (`/bai-viet/[slug]`) bị tự động redirect sang `/login`
- **GitHub Issue:** [#4](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/4) · **Ngày đóng:** `2026-11-20`
- **Mức độ:** `severity:critical` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Phát hiện tại:** Tầng UI E2E truy cập ẩn danh (chuẩn hóa sang Playwright tại [public-and-auth.e2e.ts](../../frontend/tests/e2e/public-and-auth.e2e.ts) `#07`).
- **Nguyên nhân gốc:** [ReadingAidsPanel.tsx](../../frontend/src/features/reading-aids/components/ReadingAidsPanel.tsx) gọi `useSavedMaterialsSnapshot(Boolean(articleId))` ngay cả khi chưa đăng nhập → `GET /saved-materials` trả `401` → Axios interceptor ở [api.ts](../../frontend/src/services/api.ts) ép chuyển sang `/login`.
- **Khắc phục:** Chỉ kích hoạt `useSavedMaterialsSnapshot` khi đã có phiên đăng nhập tại `ReadingAidsPanel.tsx`, và trả snapshot rỗng sớm khi không có access token tại [saved-material.service.ts](../../frontend/src/features/saved-materials/services/saved-material.service.ts).
- **Regression Test:** [saved-material.normalizer.test.ts](../../frontend/tests/unit/saved-material.normalizer.test.ts) + [public-and-auth.e2e.ts](../../frontend/tests/e2e/public-and-auth.e2e.ts) (`#07`, PASS trên CI `main`).

### `[BUG-003]` Backend E2E: Rò rỉ kết nối Redis ở `RateLimitModule` & thiếu `app.close()` gây treo Jest
- **GitHub Issue:** [#5](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/5) · **Ngày đóng:** `2026-11-20`
- **Mức độ:** `severity:major` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Phát hiện tại:** Chạy `npm run test:e2e` trong `backend/`.
- **Nguyên nhân gốc:** `ThrottlerStorageRedisService(redisClient)` không tự ngắt `Redis` client truyền từ ngoài vào; [app.e2e-spec.ts](../../backend/test/app.e2e-spec.ts) thiếu `app?.close()` và vượt timeout mặc định `5000 ms`.
- **Khắc phục:** Bọc bằng `OwnedThrottlerStorageRedisService` (`onModuleDestroy`) tại [rate-limit.module.ts](../../backend/src/common/modules/rate-limit.module.ts), thêm `app?.close()` và đặt `testTimeout: 60000` tại [jest-e2e.json](../../backend/test/jest-e2e.json).
- **Regression Test:** Toàn bộ `14/14` suite (`126/126` tests) tự thoát sạch `exit 0` trên CI `#51236749763`.

### `[BUG-004]` CI Docker Build: Frontend Docker build & Backend CI trigger thiếu cấu hình cho nhánh `develop`
- **GitHub Issue:** [#6](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/6) · **Ngày đóng:** `2026-11-20`
- **Mức độ:** `severity:major` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Phát hiện tại:** GitHub Actions PR `#2` (`pr/batch-1-core -> develop`).
- **Nguyên nhân gốc:** Cấu hình Dockerfile/font build và nhánh trigger của `backend-ci.yml` thiếu `develop`.
- **Khắc phục:** Sửa tại commit `e89df18` (PR `#2`), chuẩn hóa trigger cho `main`, `master`, `develop`.
- **Regression Test:** Cả [backend-ci.yml](../../.github/workflows/backend-ci.yml) và [frontend-ci.yml](../../.github/workflows/frontend-ci.yml) chạy xanh 100% trên `develop` & `main`.

### `[BUG-005]` Backlog (Minor): `SystemSettingsView` tĩnh, `MediaManagerView` lưu `localStorage` & `NotificationBell` gọi axios trực tiếp
- **GitHub Issue:** [#7](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/7) · **Trạng thái:** `CLOSED` (`severity:minor`)
- **Ghi chú đối chiếu mã nguồn thực tế (`main` `2124203`, `02/01/2027`):** Hai màn hình tĩnh `SystemSettingsView` và `MediaManagerView` **đã được gỡ khỏi CMS & sidebar** (được xác nhận tự động bởi [cms-workflows.e2e.ts](../../frontend/tests/e2e/cms-workflows.e2e.ts) `#21`) và Issue `#7` đã đóng trên GitHub.

### `[BUG-006]` CMS Article: Cho phép Biên tập viên tự tick `isFeatured` và ghi đè qua `PROPOSAL`
- **GitHub Issue:** [#10](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/10) · **Ngày đóng:** `2026-11-24`
- **Mức độ:** `severity:major` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Nguyên nhân gốc:** Checkbox `isFeatured` hiển thị cho cả `MODERATOR`, backend chưa khóa vai trò `SUPERADMIN` và `isFeatured` còn nằm trong `REVISION_FIELDS.ARTICLE`.
- **Khắc phục:** Thêm endpoint `PATCH /articles/:id/featured` khóa cứng `@RequireRoles(...ROLE_GROUPS.SUPERADMIN)`, loại `isFeatured` khỏi `REVISION_FIELDS.ARTICLE`, ẩn checkbox trên UI với vai trò khác và bổ sung bộ lọc/nút sao bật tắt nhanh cho `SUPERADMIN`.
- **Regression Test:** Kiểm chứng RBAC trong [cms-rbac.policy.spec.ts](../../backend/src/common/access/cms-rbac.policy.spec.ts), [article.service.spec.ts](../../backend/src/article/article.service.spec.ts) và kiểm thử trình duyệt trực tiếp với `MODERATOR` & `SUPERADMIN`.

### `[BUG-007]` CMS Lessons & Quizzes: Lỗi UI/UX P0–P1 (pre-fill giả, mất dữ liệu, tràn Mobile, validation, microcopy)
- **GitHub Issue:** [#11](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/11) · **Ngày đóng:** `2026-11-24`
- **Mức độ:** `severity:critical` · **Trạng thái:** `CLOSED` (`status:verified`)
- **Nguyên nhân gốc:** Dữ liệu mẫu pre-fill giả ở `/lessons/create`, thiếu cảnh báo `isDirty` khi đóng/quay lại, validation dùng `window.alert()`, tràn ngang Mobile `390×844` ở `/curriculum` & modal `/quizzes`, lồng 2 thẻ `<main>`, microcopy trộn Anh–Việt.
- **Khắc phục:** Sửa đồng bộ nhóm component trình soạn Bài học, Curriculum Studio và Quiz/Question Bank modal.
- **Regression Test:** `tsc --noEmit` 0 lỗi, kiểm chứng trực tiếp Desktop `1440×900` & Mobile `390×844`, cùng suite [cms-workflows.e2e.ts](../../frontend/tests/e2e/cms-workflows.e2e.ts) (`#27`–`#29`) & [cms-all-blocks-smoke.e2e.ts](../../frontend/tests/e2e/cms-all-blocks-smoke.e2e.ts).

---

## 4. Các lỗi QA / CI phát hiện & khắc phục nội bộ (Tuần 13–14)

*(Bảng tách riêng khỏi GitHub Issues để minh bạch lịch sử bắt lỗi và kiểm thử hồi quy gần nhất trước mốc chốt `main` `0d902f0`.)*

| Mã nội bộ | Mức độ | Mô tả lỗi & Nguyên nhân gốc | Khắc phục & Commit | Regression Test | Trạng thái |
|---|---|---|---|---|---|
| `QA-W13-01` | Critical | Nguy cơ vòng lặp điều kiện tiên quyết lộ trình (`A → B → A` hoặc `A → B → C → A`) gây kẹt mở khóa chặng học | Bổ sung `PathPrerequisitePolicy` kiểm tra chu trình đồ thị có hướng (DAG) trước khi lưu | [path-prerequisite.policy.spec.ts](../../backend/src/learning-path/policies/path-prerequisite.policy.spec.ts) (`100%` Lines) | Closed |
| `QA-W14-01` | Major | Sinh trùng dấu `?` trong URL khi nhấn **Mở studio** từ Bản đồ Khái niệm AI | Chuẩn hóa hàm dựng query string điều hướng Mindmap Studio (`5e16a57`) | Kiểm tra điều hướng `mindmap` trên FE unit & E2E | Closed |
| `QA-W14-02` | Major | Hardcode mức `+20 XP` ở nút hoàn tất đọc bài lệch với cấu hình `25 XP` động trong CMS | Mở `GET /gamification/public/xp-rules` + hook `useActivityXpReward` đồng bộ trang đọc bài/bài học (`d6261f5`, `467e812`) | [gamification-config.service.spec.ts](../../backend/src/gamification/services/gamification-config.service.spec.ts), [gamification-ranks-xp.test.ts](../../frontend/tests/unit/gamification-ranks-xp.test.ts) | Closed |
| `QA-W14-03` | Major | Header `X-Frame-Options` chặn iframe xem PDF `/uploads` trong trình soạn thảo & thiếu dependency `@aws-sdk/client-s3` sau khi thêm Cloudflare R2 | Mở ngoại lệ header iframe cho `/uploads` tại [main.ts](../../backend/src/main.ts) và cài `@aws-sdk/client-s3` (`fd3d1a9`) | [upload.service.spec.ts](../../backend/src/upload/upload.service.spec.ts) + Backend build CI PASS | Closed |
| `QA-W14-04` | Major | Dư dấu `}` tại [events-library.css](../../frontend/src/features/public-articles/events-library.css) làm lỗi build Next.js và 3 ca Playwright (`CMS01`, `CMS02`, `IM01`) timeout do selector cũ `'Phim tư liệu'` sau khi hợp nhất vào `'Hình ảnh & Tư liệu'` | Vá cú pháp CSS và cập nhật selector/inspector trong [cms-all-blocks-smoke.e2e.ts](../../frontend/tests/e2e/cms-all-blocks-smoke.e2e.ts) & [interactive-media-blocks.e2e.ts](../../frontend/tests/e2e/interactive-media-blocks.e2e.ts) (`fd3d1a9`) | Frontend CI `#51236749682` (`86/86` thực thi PASS) | Closed |
| `QA-W14-05` | Minor | Kỳ vọng chuỗi plain-text trong test khối FAQ chứa thẻ HTML thô khiến regex `HTML_TAG_DETECT_RE` kích hoạt nhánh rich-text | Chuẩn hóa dữ liệu ca kiểm thử plain-text tại [faq-block.test.ts](../../frontend/tests/unit/faq-block.test.ts) (`fd3d1a9`) | `faq-block.test.ts` (`5/5` PASS trên CI) | Closed |
| `QA-W14-06` | Major | Thiếu `key` prop tại `BlogBrowser` / `BlogLandingPage.tsx` gây Console Error React khi duyệt `/blog` | Bổ sung `key` duy nhất (PR `#35`/`#36`) | Kiểm thử `/blog` không console error trên CI | Closed |
| `QA-W14-07` | Critical | Trang đọc bài lỗi runtime `Cannot read properties of undefined (reading 'length')` do `fetchPublicRevisionHistory` chưa unwrap response envelope `{ statusCode, data }` | Bổ sung unwrap `body?.data ?? body` tại `public-content.service.ts` (PR `#37`, `2216a3e`) | `author-hover-and-revision-history.test.tsx` & `public-revision-history.service.spec.ts` | Closed |
| `QA-W14-08` | Major | Lỗi CI Playwright `M21` (`strict mode violation: locator('main')`) và race condition `boundingBox()` tại `concept-canvas-sem.e2e.ts` | Siết selector và bọc `expect.poll` (PR `#35`, `#37`) | Frontend CI `#51236749682` (`86/86` thực thi PASS) | Closed |
| `QA-W14-09` | Critical | Production `hisgo.io.vn` thiếu 4 biến `GOOGLE_CLOUD_RAG_*` trên Cloud Run khiến Trợ lý Sử Gia AI không kết nối được kho RAG | Bổ sung vào Terraform `compute`/`prod`, `deploy-gcp.yml` và GitHub Actions Variables (`673527a`) | Deploy GCP Production `#51239097063` (6/6 jobs xanh) | Closed |

---

## 5. GitHub Issues phát sinh từ Thực nghiệm Người dùng & Kiểm thử bổ sung (`#40`–`#43`, `#46`)

| Issue | Nhãn | Mô tả vấn đề | Trạng thái |
| :---: | :---: | :--- | :---: |
| [#40](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/40) | `enhancement` | Bản đồ lịch sử tải lần đầu chậm và thao tác chưa mượt (lazy-load danh mục, MapLibre GL vector tiles, tự căn nhãn & đặt lại toàn cảnh) | **CLOSED** |
| [#41](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/41) | `bug` | Bấm vào link bài viết trong Chatbot Sử Gia AI khiến chuyển trang tải lại và tự tắt khung chat (chuyển sang điều hướng client-side giữ state chat) | **CLOSED** |
| [#42](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/42) | `enhancement` | Bài kiểm tra nhiều câu phải kéo dài liên tục và thiếu chức năng ghim câu chưa chắc chắn (phân trang, ghim xem lại, trộn đề) | **CLOSED** |
| [#43](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/43) | `enhancement` | Khối câu hỏi kiểm tra nhanh trong bài viết/bài học hiển thị quá to (thu gọn vào thanh đọc) | **CLOSED** |
| [#46](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/issues/46) | `bug` | Khung ảnh nổi (`WRAP_LEFT`/`WRAP_RIGHT`) bị co dọc mất ảnh và đè chữ sau khi sanitize HTML (giữ lớp căn ảnh & độ rộng hợp lệ) | **CLOSED** |

---

## 6. Tổng hợp lỗi trọng tâm theo mã đối chiếu commit (`DEF-01` – `DEF-08`)

| Mã lỗi | Mức độ | Mô tả lỗi và nguyên nhân | Khắc phục | Commit | Kiểm thử lại |
| :---: | :---: | :--- | :--- | :---: | :--- |
| `DEF-01` | Critical | CSDL mới thiếu bảng bộ thẻ & thẻ ghi nhớ do thiếu migration | Thêm migration `flashcard_decks` & `flashcards` | `c4956e5` | Prisma áp thành công trên DB E2E mới |
| `DEF-02` | Major | Trang đọc gọi dữ liệu cá nhân khi khách chưa đăng nhập, gây redirect `/login` | Chỉ tải tư liệu đã lưu khi có phiên đăng nhập | `c4956e5` | Playwright mở bài công khai với tư cách khách |
| `DEF-03` | Major | Kết nối Redis rate-limit còn mở khi ứng dụng test dừng | Đóng kết nối khi `onModuleDestroy` | `c4956e5` | 14 bộ API E2E thoát sạch |
| `DEF-04` | Major | Tác giả có thể duyệt bài của mình do thiếu kiểm tra người tạo | So sánh `approvedBy` với `createdBy` | `943cb5e` | Jest xác nhận chặn tự duyệt |
| `DEF-05` | Minor | Bộ lọc HTML loại lớp định dạng khiến chữ không bao quanh ảnh | Giữ lớp căn ảnh và độ rộng cột hợp lệ | `26c68f6` | Vitest xác nhận HTML giữ lớp & độ rộng |
| `DEF-06` | Major | Bộ lọc còn hiện chuyên mục đã ẩn do cache & danh sách chưa cập nhật | Xóa cache công khai & lọc theo trạng thái hiển thị | `c4b92af` | Vitest kiểm tra ẩn/hiện & bỏ chọn |
| `DEF-07` | Major | API từ chối sắp xếp bài do FE gửi `orderedLessonIds` thay cho `items` | Gửi mảng `items` gồm `lessonId` & `displayOrder` | `b47bcaf` | Vitest xác nhận payload khớp API |
| `DEF-08` | Minor | Bài học thuộc nhiều chương hiển thị thành 1 dãy đánh số liên tục | Tách danh sách theo chương, đánh số lại từ `01` | `b47bcaf` | Vitest xác nhận từng chương có dãy riêng |
