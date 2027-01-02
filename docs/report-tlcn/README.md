# HỒ SƠ 7 HẠNG MỤC MINH CHỨNG & BÁO CÁO — HISGO (`TLCN-DT07`)

> **Trạng thái:** Đầy đủ 7/7 hạng mục ở định dạng Markdown trên GitHub · **Cập nhật:** `02/01/2027` (`main` `2124203`, PR `#69`)  
> **Production Live:** https://hisgo.io.vn · **Repository:** https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07

---

## Danh mục 7 hạng mục nộp & đối chiếu

| # | Hạng mục | Tệp Markdown chính | Tóm tắt số liệu nổi bật |
| :-: | :--- | :--- | :--- |
| **1** | **Bảng phân công công việc** | [01-bang-phan-cong.md](./01-bang-phan-cong.md) | Phân công chi tiết Nguyễn Thành Huy (`23110227`) & Võ Thanh Nhã (`23110277`), GVHD ThS. Nguyễn Trần Thi Văn |
| **2** | **SRS / SDD & Sơ đồ kiến trúc** | [02-srs-sdd.md](./02-srs-sdd.md) | `32` Use Case (`38` kịch bản), `14` Business Rules, `10` NFR, `51` bảng / `33` enum / `50` migrations, Strict RAG v2 & `11` sơ đồ Mermaid |
| **3** | **Phân tích tĩnh, Secret & Coding Convention** | [ESLINT_REPORT.md](../../ESLINT_REPORT.md) | `tsc` `0`, ESLint/SonarJS `0/0` (`1.146 → 0`), `jscpd` `2,01%` BE / `1,06%` FE, `knip` `0`, Gitleaks `v8.30.1` (`0` lộ secret), Trivy `0` CRIT |
| **4** | **Kiểm thử phần mềm (5 tầng + 5 AI + Bug Tracker)** | [TEST_PLAN.md](../qa/TEST_PLAN.md) · [TEST_CASES_RTM.md](../qa/TEST_CASES_RTM.md) · [BUG_TRACKER.md](../qa/BUG_TRACKER.md) | `231` suites / `1.865` ca PASS (`BE 86,39%`, `FE 88,06%`), RTM `76/78 = 97,44%`, AI 3 lượt `204` ca (RAG `86/90`), `0` issue mở |
| **5** | **Pipeline CI/CD, DevSecOps & Triển khai GCP** | [03-pipeline-cicd-devsecops.md](./03-pipeline-cicd-devsecops.md) | 4 workflows **`98/100` (`98,00%`)** xanh trên `main`, TB deploy `7,39p`, Terraform `8` modules, `16` Secret Manager, rollback live `21,01s` |
| **6** | **Khảo sát & Thực nghiệm người dùng (SUS 2 vòng)** | [USER_TESTING_KIT.md](../qa/USER_TESTING_KIT.md) · [USER_TESTING_EVIDENCE_LOGS.md](../qa/USER_TESTING_EVIDENCE_LOGS.md) | Khảo sát `N=36`, hoàn thành `100%` (`35/35` & `25/25`), SUS `81,79 → 84,50`, lỗi HTTP Prod `4/656 = 0,61%` |
| **7** | **Kết quả nổi bật & Đối chiếu KPI** | [04-ket-qua-noi-bat.md](./04-ket-qua-noi-bat.md) | `7/7` KPI đạt/vượt, `7.880+` bài viết, `163/500` bài tổng quan bách khoa synced Vertex AI RAG (`10.888` entries), `hisgo.io.vn` live |

---

## Kho 11 sơ đồ Mermaid (`diagrams/`)

- **Quy trình nghiệp vụ (`process/`):** [proc-01-as-is.mmd](./diagrams/process/proc-01-as-is.mmd) · [proc-02-to-be.mmd](./diagrams/process/proc-02-to-be.mmd)
- **Kiến trúc & Triển khai (`architecture/`):** [context-diagram.mmd](./diagrams/architecture/context-diagram.mmd) · [system-architecture.mmd](./diagrams/architecture/system-architecture.mmd) · [deployment-architecture.mmd](./diagrams/architecture/deployment-architecture.mmd)
- **Thiết kế CSDL (`erd/`):** [erd-01-auth-and-profile.mmd](./diagrams/erd/erd-01-auth-and-profile.mmd) · [erd-02-knowledge-cms.mmd](./diagrams/erd/erd-02-knowledge-cms.mmd) · [erd-03-curriculum-quiz.mmd](./diagrams/erd/erd-03-curriculum-quiz.mmd) · [erd-04-learner-tools.mmd](./diagrams/erd/erd-04-learner-tools.mmd) · [erd-05-community-moderation.mmd](./diagrams/erd/erd-05-community-moderation.mmd)
- **Pipeline CI/CD (`cicd/`):** [cicd-pipeline.mmd](./diagrams/cicd/cicd-pipeline.mmd)
