# BÁO CÁO PHÂN TÍCH TĨNH, QUÉT SECRET, TRIVY & CODING CONVENTION — HISGO

> **Cập nhật:** `02/01/2027` · **Mốc đối chiếu:** Nhánh `main` commit `2124203` (PR `#69`; kết quả phân tích tĩnh toàn phần đồng bộ từ mốc PR `#52` `2baf16b`)  
> **Phạm vi:** Backend `backend/{src,apps,libs,test}/**/*.ts` · Frontend `frontend/` (`eslint --max-warnings=0`) · Container Images · Lịch sử Git  
> **Tài liệu liên quan:** [CLAUDE.md](CLAUDE.md) · [MAP_PROJECT.md](MAP_PROJECT.md) · [Chỉ mục hồ sơ 7 hạng mục](docs/report-tlcn/README.md) · [Pipeline CI/CD](docs/report-tlcn/03-pipeline-cicd-devsecops.md)

---

## 1. Tóm tắt Coding Convention trọng tâm

| Nhóm quy chuẩn | Nội dung chính áp dụng | Cơ chế cưỡng chế |
| :--- | :--- | :--- |
| **TypeScript & Kiểu dữ liệu** | Tránh `any`, tránh ép kiểu `as` tắt và `// @ts-ignore`; khai báo kiểu trả về tường minh; cấm magic string/number nghiệp vụ (dùng `enum` / `const`). | `tsc --noEmit`, ESLint |
| **Đặt tên & Cấu trúc** | Backend: `kebab-case` thư mục & tệp theo vai trò (`*.controller.ts`, `*.service.ts`, ...). Frontend: `PascalCase` cho component, `kebab-case` cho service/type/constant. | `eslint-plugin-check-file` |
| **Backend (NestJS + Prisma)** | Controller chỉ nhận/validate DTO (`whitelist`, `forbidNonWhitelisted`), không đặt default trên `Create*Dto` dùng với `PartialType`; `$transaction` cho ghi đa bảng; `prisma migrate diff/deploy` (cấm `db push`); lấy danh tính từ JWT, duyệt *4-eyes*. | Review + Integration E2E |
| **Frontend (Next.js + React 19)** | Giao tiếp qua `api.ts` / `/api-proxy` / `/bff/timeline-realm`; cấm `fetch()` tự do ngoài ngoại lệ khai báo (`entity-sources/**`); đủ 3 trạng thái Loading/Empty/Error; chống XSS bằng `escapeHtml()` & `sanitizeRichHtml()` (`DOMPurify`); tuân thủ `react-hooks/set-state-in-effect`. | ESLint + Vitest + Playwright |
| **Giới hạn & Kiến trúc** | Component `≤ 400` dòng, `*Parts.tsx ≤ 600` dòng, Hook/Facade `≤ 500` dòng; `cognitive-complexity ≤ 15`; phá `11/12` vòng phụ thuộc chéo Frontend bằng IoC `CmsFeatureSlots`. | `eslint-plugin-sonarjs`, đồ thị phụ thuộc |

---

## 2. Phương pháp, phiên bản công cụ & công thức đo

| Công cụ | Phiên bản thực đo | Phạm vi & Lệnh thực thi |
| :--- | :---: | :--- |
| **TypeScript (`tsc`)** | `5.9.3` (BE & FE) | `npx tsc --noEmit` kiểm tra biên dịch kiểu tĩnh |
| **ESLint** (+ SonarJS, `check-file`, Prettier) | `v9.39.5` (BE & FE) | BE: `eslint "{src,apps,libs,test}/**/*.ts" --max-warnings=0` · FE: `eslint --max-warnings=0` |
| **jscpd** | BE `5.4.3` · FE `5.4.4` | `npx jscpd src` (`minLines: 5`, `minTokens: 50`, ngưỡng config `≤ 5%`, mục tiêu chất lượng `≤ 3%`) |
| **knip** | BE `6.48.0` · FE `6.58.0` | `npm run audit:knip` phát hiện tệp, export, type, enum member & dependency chưa dùng |
| **Gitleaks** | `v8.30.1` (Docker) | `gitleaks detect --source=/repo --redact --gitleaks-ignore-path=/repo/.gitleaksignore` ([secret-scan.yml](.github/workflows/secret-scan.yml)) |
| **Trivy** | GitHub Actions CI | Quét ảnh container BE & FE: xuất JSON summary `CRITICAL,HIGH` (`ignore-unfixed: true`) và **chặn `exit-code: 1` với lỗ hổng `CRITICAL` có bản vá** |

- **Công thức mật độ lỗi lint:** `Lỗi lint / 1.000 LOC = (Tổng số lỗi ESLint / Tổng LOC TypeScript) × 1.000` (mẫu số LOC: BE `129.915` dòng `.ts`, FE `192.732` dòng `.ts/.tsx`, tổng **`322.647` dòng TypeScript**).
- **Tiêu chí Blocker / Critical:** *Blocker* = lỗi biên dịch `tsc`, lỗi `error` trên ESLint khiến cổng `--max-warnings=0` thất bại, hoặc secret Production thực tế bị lộ qua Gitleaks. *Critical* = vi phạm quy ước an toàn/phức tạp (`no-floating-promises`, `no-restricted-syntax`, `cognitive-complexity > 15`) hoặc lỗ hổng container `CRITICAL` có bản vá.

---

## 3. Kết quả phân tích tĩnh (BE & FE)

| Hạng mục | Backend (`backend/`) | Frontend (`frontend/`) | Ngưỡng mục tiêu | Trạng thái |
| :--- | :---: | :---: | :---: | :---: |
| **`tsc --noEmit`** | **`0` lỗi** (`exit 0`) | **`0` lỗi** (`exit 0`) | `0` lỗi | **ĐẠT** |
| **ESLint + SonarJS (`--max-warnings=0`)** | **`0` lỗi / `0` cảnh báo** | **`0` lỗi / `0` cảnh báo** | `0` lỗi, `0` cảnh báo | **ĐẠT** |
| **Mật độ lỗi lint / 1.000 LOC** | `0 / 129.915 = 0,00` | `0 / 192.732 = 0,00` | `0,00` | **ĐẠT** |
| **Issue Blocker / Critical (tĩnh)** | **`0`** | **`0`** | `0` | **ĐẠT** |
| **Trùng lặp mã (`jscpd src`)** | **`2,01%`** (`975/48.606` dòng, `72` clones, `290` tệp; tokens `2,15%`) | **`1,06%`** (`1.833/172.923` dòng, `155` clones, `488` tệp; tokens `1,17%`) | `≤ 3%` (config `≤ 5%`) | **ĐẠT** |
| **Mã / export chưa dùng (`knip`)** | **`0` issue** (`exit 0`, từ PR `#52`) | **`0` issue** (`exit 0`, từ PR `#52`) | Không còn nợ | **ĐẠT** |

### Diễn tiến làm sạch mã nguồn
- **ESLint:** Từ mức ban đầu **`1.146` cảnh báo** (`143` BE / `1.003` FE) → dọn về **`0/0`** ngày `12/11/2026`. Các đợt rà soát sau PR `#48/#49` (ghi nhận thêm `11` cảnh báo `no-restricted-syntax` ở fallback domain email) đã được xử lý dứt điểm; mọi PR lên `main` đến PR `#69` (`2124203`) đều qua cổng CI `--max-warnings=0`.
- **Lỗi `tsc` cũ ở `story-chapter/*`:** Đã khắc phục triệt để từ tháng 11/2026; cả Backend và Frontend biên dịch sạch `exit 0`.
- **`knip`:** Trên PR `#51` ban đầu thoát `1` (BE: `1` file, `2` unlisted, `10` exports, `1` type; FE: `1` file, `22` exports, `12` types, `4` enum members). Đã cấu hình lại entry scripts và dọn toàn bộ về **`0` issue** ở PR `#52` (`2baf16b`).

### Ghi chú cấu hình `frontend/eslint.config.mjs`
1. Selector URL remote chỉ bắt URL có tên miền thật (`^https?:\/\/(?!localhost)(?!127\.0\.0\.1)[a-z0-9]`).
2. Ngoại lệ `fetch()` chỉ cho phép tại `src/features/lessons/strategies/entity-sources/**` (API Wikipedia/Wikimedia/Wikidata).
3. Ngoại lệ `<img>` được gom duy nhất vào `components/common/RemoteImage.tsx`.

---

## 4. Kết quả quét Secret lịch sử Git (Gitleaks `v8.30.1`)

- **Quét toàn lịch sử cục bộ (`27/12/2026`, mốc `fe04308`):** `668` commits có diff, dung lượng `29,86 MB`, thời gian `4m21s`.
- **Kết quả phân loại:** **`24` findings** (`23` `generic-api-key`, `1` `curl-auth-header` trên `10` tệp duy nhất) — **`0` secret Production thực tế bị lộ**.
- **CI tự động blocking ([secret-scan.yml](.github/workflows/secret-scan.yml)):** Đã bổ sung `.gitleaksignore` chứa đúng `24` fingerprint đã phân loại; trên nhánh `main` đạt **`12/12` lượt `SUCCESS` (`100%`)**, mới nhất [`#53273221583`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221583) (`2124203`, PR `#69`).

| Nhóm phân loại (`24/24` findings) | Số lượng | Vị trí chính | Giải thích & Trạng thái |
| :--- | :---: | :--- | :--- |
| 1. False positive — Mã bản đồ & slug seed | 5 | `backend/prisma/seeds/*.ts` | Mã định danh vùng bản đồ (`HCM_BOUNDARY_2025`, `WW2_EUROPE_1939_1945`...) & slug bài viết |
| 2. False positive — Mock token trong Unit Test | 1 | `backend/src/common/services/google-ai.service.spec.ts` | `ya29.retrieve-tok` — chuỗi giả lập trong test đơn vị |
| 3. False positive — Hằng tỷ lệ bố cục UI | 2 | `frontend/src/features/lessons/strategies/row-layout.strategy.ts` | `LEGACY_RATIO_4_8` — hằng số tỷ lệ cột giao diện |
| 4. Placeholder trong tài liệu & tệp mẫu | 12 | `terraform.tfvars.example`, `TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md`, `backend/README.md` | Chuỗi minh họa cấu hình, không chứa payload/chữ ký thật |
| 5. Fallback CI E2E cũ — đã gỡ bỏ | 4 | `.github/workflows/{backend-ci,frontend-ci}.yml` | Đã xóa `ci-e2e-jwt-secret-tlcn-dt07`; hiện đọc hoàn toàn từ GitHub Secrets (`CI_E2E_JWT_*`) |

---

## 5. Kết quả quét lỗ hổng ảnh Container (Trivy)

- **Chính sách CI thực tế:** Hai workflow [backend-ci.yml](.github/workflows/backend-ci.yml) và [frontend-ci.yml](.github/workflows/frontend-ci.yml) đều chạy 2 bước: (1) xuất báo cáo JSON `CRITICAL,HIGH` (`ignore-unfixed: true`, `exit-code: "0"`) lên UI Summary & Artifact; (2) **chặn pipeline (`exit-code: "1"`) nếu còn bất kỳ lỗ hổng `CRITICAL` nào có bản vá**.
- **Kết quả sau nâng cấp PR `#52` (`2baf16b`):**

| Ảnh container | Mốc PR `#51` (trước vá) | Mốc PR `#52` trên `main` (sau vá) | Gói `HIGH` bắc cầu còn lại | Gate `CRITICAL` |
| :--- | :---: | :---: | :--- | :---: |
| **Backend** (`1,23 → 1,20 GB`) | OS `3H/0C` · App `13H/3C` | **OS `0H/0C` · App `1H/0C`** (`alpine 3.25.1`) | `effect 3.20.0` (`CVE-2026-121707`, ghim bởi `@prisma/config 7.10.1` cho CLI migrate) | **PASS (`0` CRIT)** |
| **Frontend** (`1,62 → 1,35 GB`) | OS `3H/0C` · App `19H/5C` | **OS `0H/0C` · App `1H/0C`** (`alpine 3.25.1`) | `parse5 7.3.0` (`CVE-2026-133245`, qua `isomorphic-dompurify 2.26.0 → jsdom 26`) | **PASS (`0` CRIT)** |

*(Chi tiết kỹ thuật vá phụ thuộc ở PR `#52`: bổ sung `apk upgrade --no-cache`, chuyển `prisma` sang `dependencies` cho Job `hisgo-db-migrate`, nâng `express`/`multer`/`nodemailer` và `overrides` cho `body-parser`, `engine.io`, `ws`, `cross-spawn`...)*

---

## 6. Lệnh kiểm tra lại

```bash
cd backend && npx tsc --noEmit && npm run lint
cd frontend && npx tsc --noEmit && npx eslint . --max-warnings=0
```
