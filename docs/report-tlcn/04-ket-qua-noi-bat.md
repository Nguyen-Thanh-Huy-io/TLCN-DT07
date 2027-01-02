# KẾT QUẢ NỔI BẬT, ĐỐI CHIẾU KPI & ĐỊNH HƯỚNG PHÁT TRIỂN — HISGO (`TLCN-DT07`)

> **Hệ thống:** HISGO — Nền tảng học lịch sử trực tuyến tích hợp AI (`https://hisgo.io.vn`)  
> **Mốc chốt số liệu:** `02/01/2027` · Nhánh `main` commit `2124203` (PR `#69`)

---

## 1. Bảng đối chiếu 7 KPI cam kết so với kết quả thực đạt

| Mã KPI | Chỉ tiêu cam kết | Ngưỡng mục tiêu | Kết quả thực đạt đã kiểm chứng | Trạng thái |
| :---: | :--- | :--- | :--- | :---: |
| **KPI-01** | Thời gian phản hồi API đọc công khai (`p95`) | `≤ 1.000 ms`, `0` lỗi `5xx` (`10 VUs`) | `p95 = 21,98–106,47 ms` (`151,57–610,95 RPS`), **`0` lỗi `5xx`**; burst auth `401:10, 429:5` ([TEST_PLAN.md](../qa/TEST_PLAN.md)) | **Vượt mục tiêu** |
| **KPI-02** | Tự động hóa kiểm thử & Độ phủ dòng lệnh | Coverage `≥ 70%`, RTM `≥ 70%`, `100%` pass | BE **`86,39%`** (`114` suites / `1.240` tests), FE CI **`88,06%`** (`87` suites / `408` tests trên 14 mô-đun lõi), API E2E `14/14` (`126`), Playwright `16` suites (`91` đạt local), RTM **`97,44%`** (`76/78`) | **Vượt mục tiêu** |
| **KPI-03** | Nội dung biên tập qua duyệt 2 người (*4-eyes*) | `100%` nội dung `MODERATOR` | **`100%`** cưỡng chế bởi `ContentStatusStateMachine` (`approvedBy ≠ createdBy`) & `rejection_reason` bắt buộc | **Đạt 100%** |
| **KPI-04** | Khả năng trích nguồn của Sử Gia AI & AI học liệu | Có nguồn tham chiếu kiểm chứng | Benchmark 3 lượt (`204` ca): Sử Gia AI **`86/90`** đạt, **`18/18`** câu hỏi kiến thức mỗi lượt đính kèm nguồn trích dẫn kiểm chứng; `ai-sources` chọn đích danh nguồn cho Flashcard/Mindmap AI | **Đạt** |
| **KPI-05** | Tỷ lệ xanh & tốc độ pipeline CI/CD trên `main` | Pass `≥ 90%`, deploy `≤ 15 phút` | **`98/100` (`98,00%`)** lượt xanh trên `main` (`Backend 28/28`, `Frontend 28/28`, `Secret Scan 12/12`, `Deploy GCP 30/32`), TB **`7,39 phút`** ([03-pipeline-cicd-devsecops.md](./03-pipeline-cicd-devsecops.md)) | **Vượt mục tiêu** |
| **KPI-06** | Tỷ lệ người dùng thực hoàn thành 5 tác vụ (`NV1–NV5`) | `≥ 90%` | **`100%`** ở cả 2 vòng (Vòng 1: `35/35`, `29/35` mượt; Vòng 2: `25/25`, `22/25` mượt; lỗi HTTP Production `4/656 = 0,61%`) ([USER_TESTING_KIT.md](../qa/USER_TESTING_KIT.md)) | **Vượt mục tiêu** |
| **KPI-07** | Điểm khả năng sử dụng hệ thống (SUS) | `≥ 80 / 100` | Vòng 1 (`7` phiếu): **`81,79 ± 7,18`** (trung vị `82,50`) → Vòng 2 (`5` phiếu): **`84,50 ± 14,40`** (trung vị `87,50`) *(chênh lệch `+2,71` mang ý nghĩa mô tả)* | **Đạt** |

---

## 2. Năm trụ cột kết quả nổi bật

### 2.1. Hệ sinh thái học lịch sử khép kín & kho tư liệu quy mô lớn
- Hoàn thiện trọn vẹn **`17/17` nhóm chức năng cốt lõi** trên `29` thư mục Backend (`28` domain modules + `common`) và `33` features Frontend, `51` bảng CSDL PostgreSQL (`33` enum, `50` SQL migrations).
- Kho tư liệu đạt **`7.880+` bài viết**, **`75` bài học** tương tác `14` khối nội dung, **`11` bản đồ lịch sử 2D** tối ưu bằng static GeoJSON + MapLibre GL JS (`139` ghim địa danh, `34` vùng ranh giới, `47` tuyến diễn tiến), ngân hàng câu hỏi **7 dạng** (gồm nhóm đọc hiểu `PASSAGE_GROUP`) và công cụ học chủ động (Ghi chú/Highlight/Ink, Mindmap React Flow + Active Recall 7 bước, Flashcards SM-2, Gamification động).
- **Kho bài tổng quan bách khoa (theo cấu trúc 10 nhóm dạng Britannica):** Hoàn tất **`163/500` bài (`32,6%`)**, bao gồm **`100%` nhóm ưu tiên P1 (`153/153` bài — 85 bài viết mới + 68 bài nâng cấp)** và `8` bài P2 chuyên đề, tất cả đã `PUBLISHED` trên DB cục bộ và đồng bộ lên **GCS + Vertex AI RAG Corpus (`10.888` entries manifest)**.

### 2.2. Hệ sinh thái 5 tính năng AI có trách nhiệm nguồn gốc (Grounded AI)
- **Strict RAG Pipeline v2 (PR `#69`):** Bổ sung **Conditional Query Decomposition** (có fallback giữ nguyên câu hỏi gốc khi timeout), **Vertex AI Semantic Reranking** (`semantic-ranker-default@latest`), **Strict Prompt V2** (chống đánh tráo trọng tâm *"đầu tiên/cuối cùng"*) và trích dẫn `[1]`, `[2]` bắt buộc từ bài viết `PUBLISHED`.
- **Kiểm định thực nghiệm 3 lượt (`204` ca — Gemini 3 Flash Preview / Vertex AI):** Sử Gia AI `28/30 – 29/30 – 29/30` (tổng `86/90`, `18/18` câu kiến thức có nguồn mỗi lượt); Mindmap AI `14/15`; Flashcard AI `14/15`; Bản đồ Khái niệm ngữ nghĩa SEM `23/24`; Kiểm duyệt AI Sentinel `59/60`.
- **Cô lập nguồn học liệu (`ai-sources`):** Cho phép người học chỉ định đích danh Bài viết, Bài học, Ghi chú hoặc Câu Quiz làm sai khi sinh Flashcard/Mindmap AI.

### 2.3. Chất lượng mã nguồn chuẩn mực & kiểm thử tự động 5 tầng
- Phân tích tĩnh đạt **`0` lỗi / `0` cảnh báo** ESLint `v9.39.5` + SonarJS (`--max-warnings=0`, giảm từ `1.146 → 0`), **`0` lỗi** `tsc --noEmit` trên `322.647` LOC TypeScript; trùng lặp mã `jscpd` chỉ **`2,01%` (BE)** và **`1,06%` (FE)**; `knip` **`0` issue** cả hai phía ([ESLINT_REPORT.md](../../ESLINT_REPORT.md)).
- **`0` GitHub Issues còn mở** ở mọi mức độ (tất cả `#3–#11`, `#40–#43`, `#46` đều đã `CLOSED` và có kiểm chứng hồi quy — [BUG_TRACKER.md](../qa/BUG_TRACKER.md)).

### 2.4. DevSecOps, Bảo mật & Hạ tầng GCP Production sống
- **4 pipeline GitHub Actions** đạt **`98/100` (`98,00%`)** trên `main`, gồm quét secret lịch sử Git **Gitleaks `v8.30.1`** (`12/12` blocking, `0` secret Production lộ) và **Trivy Container Gate** (`0` CRITICAL có bản vá, `0` lỗi OS alpine trên cả BE & FE sau PR `#52`).
- Hạ tầng **Terraform IaC (`8` module, `16` khóa Secret Manager)** vận hành trực tuyến tại `https://hisgo.io.vn`, tự động scale-to-zero Cloud Run, Redis 7 Docker nội bộ trên `e2-micro`, **diễn tập rollback live thành công trong `21,01 s`**.

### 2.5. Thực nghiệm người dùng thực tế & vòng cải tiến định lượng
- Khảo sát nhu cầu `N = 36` phiếu định hướng đúng tính năng cốt lõi (Bản đồ 2D, Mindmap/SEM, Dòng thời gian, AI bám nguồn).
- Thực nghiệm 2 vòng ghi nhận tỷ lệ hoàn thành **`100%`**, điểm SUS trung bình **`81,79 → 84,50`**, giảm tỷ lệ vướng thao tác bản đồ NV3 từ **`57,14%` xuống `40,00%`** sau 4 nhóm cải tiến thực tế (lazy-load MapLibre GL, giữ phiên chat AI khi bấm link nguồn, phân trang/ghim câu hỏi thi, tối ưu di động).

---

## 3. Nợ kỹ thuật (Technical Debt) & Hướng phát triển

| Mã TD | Hạng mục nợ kỹ thuật đã nhận diện | Mức độ | Hướng xử lý tiếp theo |
| :---: | :--- | :---: | :--- |
| **TD-01** | Còn 1 vòng phụ thuộc nhẹ giữa `common` ↔ `content-revision` (sau khi phá `11/12` vòng phụ thuộc bằng `CmsFeatureSlots`). | Thấp | Tách interface trừu tượng `RevisionAuditPort` vào `common/interfaces/`. |
| **TD-02** | Một số thao tác sắp xếp xu hướng bảng tin cộng đồng xử lý ở tầng ứng dụng. | Trung bình | Chuyển sang SQL `ORDER BY` với materialized score/index khi vượt `10.000` bài. |
| **TD-03** | Trivy còn 1 gói `HIGH` bắc cầu mỗi image (`effect 3.20.0` ở BE qua `@prisma/config`; `parse5 7.3.0` ở FE qua `isomorphic-dompurify`). | Thấp | Theo dõi bản vá thượng nguồn Prisma/jsdom để nâng cấp khi phát hành. |
| **TD-04** | Hoàn thiện kho bài tổng quan bách khoa `163/500 → 500/500` và tối ưu Uptime Check cold start (`period = 900s`). | Trung bình | Chạy theo batch kèm double-check & đồng bộ Vertex AI RAG; cân nhắc `min_instance_count = 1` cho giờ cao điểm khi có ngân sách. |
| **TD-05** | Chưa có ứng dụng di động gốc (Native Mobile App) & ôn thẻ SM-2 ngoại tuyến (Offline Mode). | Mở rộng (v2.0) | Triển khai PWA Service Worker / React Native đồng bộ tiến độ cục bộ. |
