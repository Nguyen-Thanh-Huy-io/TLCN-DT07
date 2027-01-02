# BẢNG PHÂN CÔNG CÔNG VIỆC THEO TỪNG THÀNH VIÊN

- **Trường:** Đại học Công nghệ Kỹ thuật TP. Hồ Chí Minh — Khoa Công nghệ Thông tin
- **Tên đề tài:** Xây dựng hệ thống học lịch sử trực tuyến **HISGO** (`TLCN-DT07`)
- **Ngành:** Công nghệ thông tin
- **Giảng viên hướng dẫn:** ThS. Nguyễn Trần Thi Văn
- **Thời gian thực hiện:** `08/09/2026 – 02/01/2027` (cập nhật đồng bộ mốc `main` `2124203`, PR `#69`)
- **Repository:** https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07

---

## 1. Bảng phân công công việc và kết quả thực hiện

| Thành viên (MSSV) | GitHub | Nhiệm vụ chính (Báo cáo & Đồ án) | Kết quả thực hiện đã kiểm chứng |
| :--- | :--- | :--- | :--- |
| **Nguyễn Thành Huy**<br>MSSV: `23110227` | [`Nguyen-Thanh-Huy-io`](https://github.com/Nguyen-Thanh-Huy-io) | **Nội dung báo cáo:**<br>• Viết Chương 1 (Tổng quan đề tài, mục tiêu, phạm vi, kế hoạch)<br>• Viết Chương 2 (Cơ sở lý thuyết & công nghệ Backend, AI/RAG, thuật toán SM-2, GCP/Terraform/CI-CD)<br>• Viết đặc tả Use Case và vẽ lược đồ Sequence nhóm Xác thực, Flashcard SM-2, Sử Gia AI/SEM, Blog – Cộng đồng<br>• Viết thiết kế kiến trúc hệ thống, mô tả CSDL (ERD) và ứng dụng Trí tuệ nhân tạo<br>• Viết phần Triển khai trên Google Cloud, CI/CD và đánh giá Trợ lý Sử Gia AI<br><br>**Chức năng trong đồ án:**<br>• Kiến trúc máy chủ Backend cốt lõi (NestJS 11, Prisma 7, PostgreSQL 17, Redis/BullMQ)<br>• Xác thực, bảo mật & phân quyền (JWT, Google OAuth 2.0, OTP, quản lý phiên, RBAC 4 vai trò)<br>• Quản lý & ôn thẻ ghi nhớ lặp lại ngắt quãng (Flashcard SM-2)<br>• Hệ sinh thái 5 dịch vụ AI: Trợ lý **Sử Gia AI** (Vertex AI RAG kèm trích dẫn nguồn, Strict RAG v2 với Semantic Reranking & Conditional Query Decomposition), **Bản đồ Khái niệm ngữ nghĩa (SEM)**, sinh bộ thẻ **Flashcard AI**, gợi ý nhánh **Mindmap AI** và kiểm duyệt **AI Sentinel**<br>• Blog, Cộng đồng Q&A và Thông báo thời gian thực (Socket.IO)<br>• Đóng gói Docker, hạ tầng Terraform (8 module GCP), 4 workflow CI/CD GitHub Actions (`secret-scan`, `backend-ci`, `frontend-ci`, `deploy-gcp`) & triển khai Google Cloud Run | • Hoàn thiện toàn bộ phân hệ Backend cốt lõi, Auth/RBAC, Flashcard SM-2, Blog/Cộng đồng/Thông báo và 5 dịch vụ AI theo phạm vi đề tài.<br>• Độ phủ dòng lệnh Backend (Jest): **`86,39%`** (`1.240/1.240` tests, độ phủ nhánh `72,19%`) trên `114` bộ kiểm thử.<br>• Đánh giá 5 tính năng AI 3 lượt (`204` lượt, Gemini 3 Flash Preview / Vertex AI): Sử Gia AI đạt **`86/90`** (`28/30`, `29/30`, `29/30`), `18/18` câu hỏi kiến thức mỗi lượt đính kèm nguồn trích dẫn kiểm chứng; nâng cấp Strict RAG v2 (PR `#69`, `2124203`).<br>• Pipeline CI/CD trên nhánh `main` (100 lượt chạy gần nhất đến `02/01/2027`): **`98/100` (`98,00%`)** thành công (`Backend CI 28/28`, `Frontend CI 28/28`, `Secret Scan 12/12`, `Deploy GCP 30/32`); hệ thống chạy ổn định tại `https://hisgo.io.vn`.<br>• Hoàn thành các chương/mục báo cáo và hồ sơ triển khai được phân công. |
| **Võ Thanh Nhã**<br>MSSV: `23110277` | [`vothnha26`](https://github.com/vothnha26) | **Nội dung báo cáo:**<br>• Khảo sát hiện trạng & xác định yêu cầu hệ thống (Chương 1, Chương 3)<br>• Vẽ 08 lược đồ Use Case và viết đặc tả Use Case nhóm Kho tư liệu, Chương trình học, Trắc nghiệm, Mindmap, CMS<br>• Vẽ lược đồ Sequence nhóm Kho tư liệu – Bản đồ 2D, Chương trình học, Trắc nghiệm, Mindmap, CMS<br>• Viết thiết kế giao diện và các quyết định thiết kế chính<br>• Viết kiểm thử tự động, thực nghiệm người dùng (SUS) và Kết luận – Hướng phát triển<br><br>**Chức năng trong đồ án:**<br>• Cổng quản trị nội dung (CMS Studio), quy trình duyệt độc lập hai người (*4-eyes*) & lịch sử phiên bản (`ContentRevision`)<br>• Kho tư liệu lịch sử, tìm kiếm không dấu, Dòng thời gian tương tác & Bản đồ lịch sử 2D (`MapLibre GL JS`)<br>• Chương trình học theo lộ trình & bài học đa khối tương tác (14 loại khối)<br>• Ngân hàng câu hỏi (7 dạng), đề kiểm tra trắc nghiệm chấm điểm phía máy chủ & ôn lại câu sai<br>• Ghi chú, tô sáng, bút vẽ Ink trên tài liệu; Sơ đồ tư duy (Mindmap), tự kiểm tra (Active Recall) & Gamification động<br>• Kiểm thử tự động (Frontend Vitest, Playwright E2E) & thực nghiệm người dùng 2 vòng | • Hoàn thiện CMS Studio (14 loại khối, duyệt độc lập hai người, `ContentRevision`), Kho tư liệu (`7.880+` bài viết, `75` bài học, `11` bản đồ 2D), Chương trình học, Trắc nghiệm, Ghi chú/Ink, Mindmap Active Recall & Gamification.<br>• Độ phủ dòng lệnh Frontend (Vitest CI): **`88,06%`** trên 14 mô-đun cốt lõi (`87` bộ / `408` ca); bộ kịch bản E2E Playwright được chạy kiểm chứng (`16` bộ / `91` ca đạt ở mốc kiểm thử local).<br>• Thực nghiệm người dùng 2 vòng: `100%` hoàn thành 5 nhiệm vụ (`35/35` Vòng 1, `25/25` Vòng 2); điểm SUS trung bình **`81,79 ± 7,18`** (Vòng 1, `7` phiếu) và **`84,50 ± 14,40`** (Vòng 2, `5` phiếu).<br>• Hoàn thành `08` lược đồ Use Case chi tiết, `38` kịch bản Sequence và các chương/mục báo cáo được phân công. |

---

## 2. Danh mục tài liệu và minh chứng đối chiếu

| STT | Hạng mục tài liệu / Minh chứng | Nội dung đối chiếu & thành viên phụ trách | Đường dẫn |
| :---: | :--- | :--- | :--- |
| **1** | **Kho mã nguồn tổng hợp (GitHub Repository)** | Mã nguồn Backend (NestJS/Prisma), Frontend (Next.js/React), cấu hình hạ tầng Terraform (`8` module) và bộ kiểm thử tự động. | [Repo chính](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07) · [Terraform](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/tree/main/terraform) |
| **2** | **Lịch sử đóng góp & Pull Request review chéo** | Đối chiếu commit, nhánh tính năng và quá trình review chéo giữa hai thành viên trước khi hợp nhất vào nhánh `main`. | [PR đã đóng](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/pulls?q=is%3Apr+is%3Aclosed) · [Commits Huy](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/commits?author=Nguyen-Thanh-Huy-io) · [Commits Nhã](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/commits?author=vothnha26) |
| **3** | **Pipeline CI/CD & Nhật ký kiểm thử tự động** | 4 workflow (Gitleaks, Backend CI, Frontend CI, Deploy GCP): **`98/100` (`98,00%`)** lượt thành công trên nhánh `main` (100 runs gần nhất đến `02/01/2027`). | [GitHub Actions](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions) · [Báo cáo CI/CD](./03-pipeline-cicd-devsecops.md) |
| **4** | **Báo cáo phân tích tĩnh, Secret & Kiểm thử** | ESLint/SonarJS `0/0`, `tsc` `0`, `jscpd`, `knip`, Gitleaks `v8.30.1`, Trivy, Test Plan, RTM (`76/78` tự động), Bug Tracker (`0` open). | [ESLINT_REPORT.md](../../ESLINT_REPORT.md) · [TEST_PLAN.md](../qa/TEST_PLAN.md) · [TEST_CASES_RTM.md](../qa/TEST_CASES_RTM.md) · [BUG_TRACKER.md](../qa/BUG_TRACKER.md) |
| **5** | **Hệ thống triển khai thực tế (Production Demo)** | Ứng dụng web công khai trên Google Cloud Run (`/bai-viet`, `/dong-thoi-gian`, `/ban-do-lich-su`, `/chuong-trinh-hoc`, `/luyen-tap`, `/the-ghi-nho`, `/so-do-tu-duy`, `/kham-pha-khai-niem`, `/cong-dong`, `/blog`, `/cms`). | https://hisgo.io.vn |

---

## 3. Xác nhận của hai thành viên

| Thành viên 1 | Thành viên 2 |
| :---: | :---: |
| **Nguyễn Thành Huy** — `23110227` | **Võ Thanh Nhã** — `23110277` |
