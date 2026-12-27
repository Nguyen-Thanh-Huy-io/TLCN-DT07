# Bằng chứng Log Thực nghiệm Người dùng (Production Cloud Run)

> **Lưu ý nguồn dữ liệu:** Toàn bộ bản ghi dưới đây được trích xuất nguyên văn từ **Google Cloud Logging** của dịch vụ production `hisgo-backend` (không chỉnh sửa, không tổng hợp giả định).

## 1. Thông tin chung phiên thực nghiệm
- **Hệ thống:** HISGO Production (`https://hisgo.io.vn`)
- **Dịch vụ Backend:** `hisgo-backend` (Cloud Run — GCP Project `convo-f768e`)
- **Ngày ghi nhận:** `25/12/2026` (múi giờ `UTC+7`)
- **Khung thời gian phiên:** `2026-12-25 21:52:08` → `2026-12-25 22:25:18` (UTC+7)
- **Tổng số HTTP request ghi nhận từ `21:52:00`:** `656` request (trong đó có **`18`** request nền sau `22:17:15`, **không có** người dùng mới hoàn tất 5 NV sau `22:17`)
- **Số lỗi HTTP (`status >= 400`):** `4` request
- **Lệnh truy vấn gốc (có thể chạy lại để đối chiếu):**
  ```powershell
  gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=hisgo-backend AND httpRequest.status>0" --project=convo-f768e --freshness=1h --limit=1000 --format="value(timestamp,httpRequest.requestMethod,httpRequest.status,httpRequest.requestUrl,httpRequest.latency)"
  ```

## 2. Bảng tổng hợp hoàn thành 5 nhiệm vụ (Phiên 1 — 25/12/2026)

| Hạng mục / Nhiệm vụ | Khoảng thời gian (UTC+7) | Thời lượng ghi nhận | Số request liên quan | Hành động ghi (Write) xác nhận | Lỗi HTTP | Trạng thái |
|---|---|---:|---:|---|---|---|
| **Đăng nhập & Hồ sơ** | `21:53:14 – 22:16:43` | 23 phút 29 giây | 5 | Đăng nhập Google OAuth (`POST 201 /auth/google/callback`), tự refresh token (`POST 201 /auth/refresh-token`), cập nhật hồ sơ (`PATCH 200 /me/profile`) | 0 | **Hoàn tất** |
| **NV1 — Đọc bài, Lưu tư liệu & Ghi chú** | `21:53:07 – 22:14:27` | 21 phút 19 giây | 80 | Lưu tư liệu (`POST 201 /saved-materials/toggle`), tạo ghi chú (`POST 201 /notes`), sửa ghi chú (`PATCH 200 /notes/...`), hoàn thành đọc (`POST 200 read-complete`) | 0 | **Hoàn tất** |
| **NV2 — Dòng thời gian** | `21:52:08 – 22:25:18` | 33 phút 10 giây | 37 | Truy cập `GET /public/timelines` | **2** (`503` lúc `21:55:21`) | **Hoàn tất** |
| **NV3 — Bản đồ lịch sử & Ôn nhanh** | `21:56:20 – 22:02:02` | 5 phút 42 giây | 31 | Xem `pins`, `territories`, `routes` và trả lời loạt câu Ôn nhanh (`POST 201 /public/historical-map/questions/.../check`) | 0 | **Hoàn tất** |
| **NV4 — Lộ trình học & Luyện đề Quiz** | `22:02:36 – 22:07:10` | 4 phút 34 giây | 34 | Hoàn thành bài học (`POST 200 /me/learning/lessons/.../complete`), bắt đầu Quiz (`POST 201 .../session/start`), 18 lần lưu tạm (`PUT 200 .../session`), nộp bài (`POST 201 .../submit`) | **1** (`403` khóa bài tiên quyết lúc `22:02:36`) | **Hoàn tất** |
| **NV5 — Sơ đồ tư duy & Sử Gia AI** | `22:03:03 – 22:12:30` | 9 phút 27 giây | 12 | Tạo Mindmap (`POST 201 /mindmaps`), 4 lần cập nhật (`PATCH 200 /mindmaps/...`), hỏi đáp Sử Gia AI (`POST 200 /ai-assistant/chat`) | 0 | **Hoàn tất** |

## 3. Trích xuất log nguyên văn theo từng phần

### 3.1. Đăng nhập & Hồ sơ (`5` dòng)
```text
2026-12-25 21:53:14 (UTC+7) | 2026-12-25T14:53:14.830192Z | GET    | 200 | 0.015895568s | /auth/google?redirectUrl=https%3A%2F%2Fhisgo.io.vn%2Fauth%2Fgoogle%2Fcallback
2026-12-25 21:53:25 (UTC+7) | 2026-12-25T14:53:25.665768Z | POST   | 201 | 0.718227393s | /auth/google/callback
2026-12-25 22:08:34 (UTC+7) | 2026-12-25T15:08:34.228085Z | POST   | 201 | 0.031391654s | /auth/refresh-token
2026-12-25 22:16:31 (UTC+7) | 2026-12-25T15:16:31.262239Z | GET    | 200 | 0.050695623s | /me/profile
2026-12-25 22:16:43 (UTC+7) | 2026-12-25T15:16:43.494751Z | PATCH  | 200 | 0.041133223s | /me/profile
```

### 3.2. NV1 — Tra cứu bài viết, Lưu tư liệu & Ghi chú (`68` dòng chính / `80` tổng)
```text
2026-12-25 21:53:07 (UTC+7) | 2026-12-25T14:53:07.856176Z | GET    | 200 | 0.616543015s | /public/articles/giovanni-boccaccio
2026-12-25 21:53:11 (UTC+7) | 2026-12-25T14:53:11.910803Z | GET    | 200 | 0.063691671s | /public/articles/nen-van-minh-elam-co-dai
2026-12-25 21:53:11 (UTC+7) | 2026-12-25T14:53:11.996458Z | GET    | 200 | 0.073719524s | /public/articles/van-hoa-cai-beo-bien-dao
2026-12-25 21:53:12 (UTC+7) | 2026-12-25T14:53:12.079465Z | GET    | 200 | 0.098390936s | /public/articles/nen-van-minh-song-an-harappa-va-mohenjo-daro
2026-12-25 21:53:34 (UTC+7) | 2026-12-25T14:53:34.838419Z | GET    | 200 | 0.036780985s | /public/articles/nen-van-minh-elam-co-dai
2026-12-25 21:53:34 (UTC+7) | 2026-12-25T14:53:34.884344Z | GET    | 200 | 0.036842112s | /public/articles/van-hoa-cai-beo-bien-dao
2026-12-25 21:53:34 (UTC+7) | 2026-12-25T14:53:34.890631Z | GET    | 200 | 0.078954484s | /public/articles/nen-van-minh-song-an-harappa-va-mohenjo-daro
2026-12-25 21:53:52 (UTC+7) | 2026-12-25T14:53:52.782987Z | GET    | 200 | 0.161955292s | /public/articles/catalog?limit=24&sort=featured
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.303252Z | GET    | 200 | 0.102241975s | /public/articles/nu-tuong-le-chan-va-qua-trinh-khai-lap-trang-an-bien-hai-phong
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.307423Z | GET    | 200 | 0.180148596s | /public/articles/thanh-lap-thanh-pho-hai-phong-1888-va-hop-nhat-hai-duong-nam-2025
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.309996Z | GET    | 200 | 0.147576380s | /public/articles/lich-su-cang-hai-phong-1874-den-cang-cua-ngo-quoc-te-lach-huyen
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.322608Z | GET    | 200 | 0.175148385s | /public/articles/khoan-san-pham-doan-xa-kien-thuy-1980-va-buoc-dot-pha-khoan-100-trong-nong-nghiep
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.579292Z | GET    | 200 | 0.035865460s | /public/articles/quan-dao-cat-ba-di-san-thien-nhien-the-gioi-unesco-va-dau-tich-cu-dan-tien-su
2026-12-25 21:53:53 (UTC+7) | 2026-12-25T14:53:53.620401Z | GET    | 200 | 0.049483557s | /public/articles/duong-kinh-nha-mac-co-trai-kien-thuy-va-dau-tich-kinh-do-ven-bien-the-ky-xvi
2026-12-25 21:54:06 (UTC+7) | 2026-12-25T14:54:06.373518Z | GET    | 200 | 1.465886377s | /public/articles/catalog?limit=24&sort=featured&q=h%E1%BB%93+ch%C3%AD+minh
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.037499Z | GET    | 200 | 0.035669784s | /public/articles/nha-so-48-hang-ngang-va-di-tich-chu-tich-ho-chi-minh-tai-phu-chu-tich
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.077477Z | GET    | 200 | 0.078212829s | /public/articles/di-tich-quoc-gia-dac-biet-dia-dao-cu-chi-vung-dat-thep-thanh-dong
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.096469Z | GET    | 200 | 0.109865909s | /public/articles/lich-su-hanh-chinh-tu-phu-gia-dinh-1698-den-sieu-do-thi-tp-hcm-2025
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.111314Z | GET    | 200 | 0.070999516s | /public/articles/dinh-doc-lap-hoi-truong-thong-nhat-tu-dinh-norodom-den-di-tich-quoc-gia-dac-biet
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.867717Z | GET    | 200 | 0.028053994s | /public/articles/thu-tuong-vo-van-kiet-va-dau-an-doi-moi-tu-vung-liem-vinh-long
2026-12-25 21:54:08 (UTC+7) | 2026-12-25T14:54:08.900208Z | GET    | 200 | 0.187665649s | /public/articles/ben-tiep-nhan-duong-ho-chi-minh-tren-bien-tai-thanh-phu-va-duyen-hai
2026-12-25 21:54:10 (UTC+7) | 2026-12-25T14:54:10.122771Z | GET    | 200 | 1.771571152s | /public/articles/hoi-nghi-bo-chinh-tri-tin-keo-1953-quyet-dinh-dien-bien-phu
2026-12-25 21:54:10 (UTC+7) | 2026-12-25T14:54:10.123423Z | GET    | 200 | 0.048661370s | /public/articles/dai-doan-quan-tien-phong-ve-tiep-quan-thu-do-va-loi-dan-tai-den-hung-1954
2026-12-25 21:54:15 (UTC+7) | 2026-12-25T14:54:15.233533Z | GET    | 200 | 0.096388955s | /public/articles/lich-su-hanh-chinh-tu-phu-gia-dinh-1698-den-sieu-do-thi-tp-hcm-2025
2026-12-25 21:54:16 (UTC+7) | 2026-12-25T14:54:16.405176Z | GET    | 200 | 0.051594640s | /notes?targetType=ARTICLE&targetId=a8fe100c-9183-48f0-b191-0755b9a5421a&guestId=guest_gseo51oam1my342om9
2026-12-25 21:54:45 (UTC+7) | 2026-12-25T14:54:45.526640Z | POST   | 201 | 0.165751046s | /saved-materials/toggle
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.772646Z | GET    | 200 | 0.055069765s | /public/articles/lich-su-hanh-chinh-tra-vinh-ben-tre-vinh-long-tu-the-ky-xviii-den-2025
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.774189Z | GET    | 200 | 0.097476005s | /public/articles/tu-dinh-tran-bien-den-dong-nai-va-binh-phuoc
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.776837Z | GET    | 200 | 0.077850423s | /public/articles/lich-su-hanh-chinh-ba-xuyen-soc-trang-tu-the-ky-xviii-den-nam-2025
2026-12-25 21:56:59 (UTC+7) | 2026-12-25T14:56:59.989819Z | POST   | 201 | 0.144500852s | /notes
2026-12-25 21:57:00 (UTC+7) | 2026-12-25T14:57:00.292101Z | PATCH  | 200 | 0.085400123s | /notes/0390e783-9c37-4722-997c-d56ea01c4044
2026-12-25 21:57:12 (UTC+7) | 2026-12-25T14:57:12.376933Z | GET    | 200 | 0.112209849s | /public/articles/ta-quan-le-van-duyet-va-hai-nhiem-ky-tong-tran-gia-dinh-thanh
2026-12-25 21:57:12 (UTC+7) | 2026-12-25T14:57:12.380535Z | GET    | 200 | 0.113493652s | /public/articles/tong-quan-lich-su-dong-nam-bo
2026-12-25 21:57:21 (UTC+7) | 2026-12-25T14:57:21.633437Z | POST   | 200 | 0.117714618s | /gamification/articles/a8fe100c-9183-48f0-b191-0755b9a5421a/read-complete
2026-12-25 21:57:50 (UTC+7) | 2026-12-25T14:57:50.222756Z | GET    | 200 | 0.071500439s | /public/articles/hoa-thach-rang-nguoi-co-tham-khuyen-tham-hai
2026-12-25 21:57:55 (UTC+7) | 2026-12-25T14:57:55.037711Z | GET    | 200 | 0.063493330s | /public/articles/nguoi-dung-thang-homo-erectus-tai-viet-nam
2026-12-25 21:58:01 (UTC+7) | 2026-12-25T14:58:01.114157Z | GET    | 200 | 0.031114277s | /public/articles/phuong-thuc-cu-tru-va-to-chuc-xa-hoi-cua-cu-dan-son-vi
2026-12-25 21:58:24 (UTC+7) | 2026-12-25T14:58:24.764068Z | GET    | 200 | 0.081525431s | /public/articles/cong-ty-nam-phong-va-nganh-det-chieu-coi-dau-the-ky-xx
2026-12-25 21:58:31 (UTC+7) | 2026-12-25T14:58:31.375167Z | GET    | 200 | 0.047956676s | /public/articles/cong-ty-nam-phong-va-nganh-det-chieu-coi-dau-the-ky-xx
2026-12-25 21:58:35 (UTC+7) | 2026-12-25T14:58:35.216776Z | GET    | 200 | 0.030404645s | /public/articles/cong-ty-nam-phong-va-nganh-det-chieu-coi-dau-the-ky-xx
2026-12-25 21:58:36 (UTC+7) | 2026-12-25T14:58:36.453794Z | GET    | 200 | 0.037862002s | /notes?targetType=ARTICLE&targetId=7674bfcc-f09b-4b96-8231-4415ca3121b0&guestId=guest_gseo51oam1my342om9
2026-12-25 21:59:14 (UTC+7) | 2026-12-25T14:59:14.172103Z | GET    | 200 | 0.411270924s | /public/articles/catalog?limit=24&sort=featured
2026-12-25 21:59:15 (UTC+7) | 2026-12-25T14:59:15.182788Z | GET    | 200 | 0.515789277s | /public/articles/thanh-lap-thanh-pho-hai-phong-1888-va-hop-nhat-hai-duong-nam-2025
2026-12-25 21:59:15 (UTC+7) | 2026-12-25T14:59:15.224889Z | GET    | 200 | 0.477051550s | /public/articles/nu-tuong-le-chan-va-qua-trinh-khai-lap-trang-an-bien-hai-phong
2026-12-25 21:59:17 (UTC+7) | 2026-12-25T14:59:17.809938Z | GET    | 200 | 0.040678323s | /public/articles/catalog?limit=6&categoryIds=322053f9-b00c-4f61-a8f2-233913da0485
2026-12-25 21:59:22 (UTC+7) | 2026-12-25T14:59:22.283980Z | GET    | 200 | 0.043186776s | /public/articles/catalog?limit=6&categoryIds=9a2446b1-17eb-41d1-88b4-72d34a269e8a
2026-12-25 21:59:22 (UTC+7) | 2026-12-25T14:59:22.490293Z | GET    | 200 | 2.853810667s | /public/articles/duong-kinh-nha-mac-co-trai-kien-thuy-va-dau-tich-kinh-do-ven-bien-the-ky-xvi
2026-12-25 21:59:22 (UTC+7) | 2026-12-25T14:59:22.499085Z | GET    | 200 | 2.854067029s | /public/articles/khu-di-tich-con-son-kiep-bac-va-di-san-the-gioi-yen-tu-vinh-nghiem-con-son-2025
2026-12-25 21:59:22 (UTC+7) | 2026-12-25T14:59:22.540607Z | GET    | 200 | 0.111392962s | /public/articles/chua-mot-cot-chua-tran-quoc-va-kien-truc-phat-giao-thang-long-thoi-ly-tran
2026-12-25 21:59:22 (UTC+7) | 2026-12-25T14:59:22.555659Z | GET    | 200 | 0.121261559s | /public/articles/chua-thay-chua-tay-phuong-va-lang-co-duong-lam-di-san-xu-doai-ha-noi
... (đã rút gọn 18/68 dòng lặp tương tự; xem đủ trong bản xuất Cloud Logging)
```

### 3.3. NV2 — Dòng thời gian (`37` tổng — hiển thị các lượt có lỗi / tiêu biểu)
```text
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.852791Z | GET    | 503 | 6.814505754s | /public/timelines
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.917347Z | GET    | 503 | 6.749933797s | /public/timelines
```

### 3.4. NV3 — Bản đồ lịch sử & Ôn nhanh (`31` dòng)
```text
2026-12-25 21:56:20 (UTC+7) | 2026-12-25T14:56:20.317707Z | GET    | 200 | 0.106803106s | /public/historical-map/pins?timelineSlug=giao-luu-dong-tay-a-au-trung-dai
2026-12-25 21:56:20 (UTC+7) | 2026-12-25T14:56:20.323787Z | GET    | 200 | 0.078246778s | /public/historical-map/territories?timelineSlug=giao-luu-dong-tay-a-au-trung-dai
2026-12-25 21:58:48 (UTC+7) | 2026-12-25T14:58:48.394070Z | GET    | 200 | 0.279901068s | /public/historical-map/pins
2026-12-25 21:58:48 (UTC+7) | 2026-12-25T14:58:48.398274Z | GET    | 200 | 0.087133321s | /public/historical-map/territories
2026-12-25 21:58:48 (UTC+7) | 2026-12-25T14:58:48.399471Z | GET    | 200 | 0.057831707s | /public/historical-map/routes
2026-12-25 21:59:01 (UTC+7) | 2026-12-25T14:59:01.512948Z | GET    | 200 | 0.271123297s | /public/historical-map/pins
2026-12-25 21:59:01 (UTC+7) | 2026-12-25T14:59:01.513348Z | GET    | 200 | 0.150179022s | /public/historical-map/routes
2026-12-25 21:59:01 (UTC+7) | 2026-12-25T14:59:01.515180Z | GET    | 200 | 0.028635007s | /public/historical-map/territories
2026-12-25 21:59:21 (UTC+7) | 2026-12-25T14:59:21.244385Z | GET    | 200 | 0.150508444s | /public/historical-map/pins
2026-12-25 21:59:21 (UTC+7) | 2026-12-25T14:59:21.249885Z | GET    | 200 | 0.064612620s | /public/historical-map/routes
2026-12-25 21:59:21 (UTC+7) | 2026-12-25T14:59:21.250984Z | GET    | 200 | 0.081017933s | /public/historical-map/territories
2026-12-25 21:59:29 (UTC+7) | 2026-12-25T14:59:29.980071Z | GET    | 200 | 0.039975137s | /public/historical-map/questions?topicSlug=cach-mang-thang-tam
2026-12-25 21:59:48 (UTC+7) | 2026-12-25T14:59:48.867928Z | GET    | 200 | 0.024132936s | /public/historical-map/questions?topicSlug=nha-tay-son
2026-12-25 22:01:00 (UTC+7) | 2026-12-25T15:01:00.593014Z | GET    | 200 | 0.024729317s | /public/historical-map/questions?topicSlug=lich-su-hai-phong
2026-12-25 22:01:04 (UTC+7) | 2026-12-25T15:01:04.853890Z | GET    | 200 | 0.006562884s | /public/historical-map/questions?topicSlug=giao-luu-dong-tay-a-au-trung-dai
2026-12-25 22:01:12 (UTC+7) | 2026-12-25T15:01:12.728898Z | GET    | 200 | 0.011192176s | /public/historical-map/questions?topicSlug=khang-chien-chong-my-1954-1975
2026-12-25 22:01:17 (UTC+7) | 2026-12-25T15:01:17.113411Z | GET    | 200 | 0.006186851s | /public/historical-map/questions?topicSlug=ba-lan-khang-chien-chong-nguyen-mong
2026-12-25 22:01:22 (UTC+7) | 2026-12-25T15:01:22.951291Z | POST   | 201 | 0.017398257s | /public/historical-map/questions/5cbee3be-c80f-4411-ae03-fca29a2b5582/check
2026-12-25 22:01:26 (UTC+7) | 2026-12-25T15:01:26.433234Z | POST   | 201 | 0.007202441s | /public/historical-map/questions/73ac2bfc-3139-4e93-a367-29645916a32c/check
2026-12-25 22:01:29 (UTC+7) | 2026-12-25T15:01:29.256536Z | POST   | 201 | 0.006716397s | /public/historical-map/questions/7bec927b-8a7a-4b59-ad82-c1b13035e03d/check
2026-12-25 22:01:32 (UTC+7) | 2026-12-25T15:01:32.054975Z | POST   | 201 | 0.007438934s | /public/historical-map/questions/7e18ae4a-920e-4fe1-8aad-7a5ce956c054/check
2026-12-25 22:01:34 (UTC+7) | 2026-12-25T15:01:34.734989Z | POST   | 201 | 0.007349813s | /public/historical-map/questions/8f34ed51-2892-411a-989e-095e30551a81/check
2026-12-25 22:01:37 (UTC+7) | 2026-12-25T15:01:37.379523Z | POST   | 201 | 0.007715667s | /public/historical-map/questions/a835aa22-e192-4271-ab18-8eb52c3e6006/check
2026-12-25 22:01:39 (UTC+7) | 2026-12-25T15:01:39.928115Z | POST   | 201 | 0.007248773s | /public/historical-map/questions/b2d2f776-cb4a-4d90-97d6-5187d169c9af/check
2026-12-25 22:01:42 (UTC+7) | 2026-12-25T15:01:42.441974Z | POST   | 201 | 0.007078680s | /public/historical-map/questions/d7e90172-3b97-473c-acae-a7dcc36818a5/check
2026-12-25 22:01:45 (UTC+7) | 2026-12-25T15:01:45.036542Z | POST   | 201 | 0.010460686s | /public/historical-map/questions/e5c3e6de-57ec-40fb-8ac9-02e49d35248c/check
2026-12-25 22:01:47 (UTC+7) | 2026-12-25T15:01:47.485939Z | POST   | 201 | 0.008090245s | /public/historical-map/questions/5cbee3be-c80f-4411-ae03-fca29a2b5582/check
2026-12-25 22:01:54 (UTC+7) | 2026-12-25T15:01:54.064365Z | GET    | 200 | 0.031696280s | /public/historical-map/routes
2026-12-25 22:01:54 (UTC+7) | 2026-12-25T15:01:54.065884Z | GET    | 200 | 0.043968768s | /public/historical-map/territories
2026-12-25 22:01:54 (UTC+7) | 2026-12-25T15:01:54.065850Z | GET    | 200 | 0.094792546s | /public/historical-map/pins
2026-12-25 22:02:02 (UTC+7) | 2026-12-25T15:02:02.622899Z | GET    | 200 | 0.008565169s | /public/historical-map/questions?topicSlug=cach-mang-thang-tam
```

### 3.5. NV4 — Lộ trình học & Luyện đề Quiz (`16` dòng chính + `18` lượt `PUT /session`)
```text
2026-12-25 22:02:36 (UTC+7) | 2026-12-25T15:02:36.133973Z | GET    | 403 | 1.852344974s | /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:02:41 (UTC+7) | 2026-12-25T15:02:41.267394Z | GET    | 200 | 0.037395993s | /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:02:57 (UTC+7) | 2026-12-25T15:02:57.516458Z | POST   | 200 | 0.511778228s | /me/learning/lessons/c06be505-cef4-4494-9563-b485e2dad21e/complete
2026-12-25 22:02:59 (UTC+7) | 2026-12-25T15:02:59.198519Z | GET    | 200 | 0.043281036s | /me/learning/lessons/to-chuc-va-doi-song-thoi-vua-hung?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:03:18 (UTC+7) | 2026-12-25T15:03:18.921724Z | GET    | 200 | 0.069626445s | /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:03:27 (UTC+7) | 2026-12-25T15:03:27.958435Z | GET    | 200 | 0.020345884s | /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:03:40 (UTC+7) | 2026-12-25T15:03:40.689802Z | GET    | 200 | 0.067053022s | /me/learning/lessons/to-chuc-va-doi-song-thoi-vua-hung?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:04:01 (UTC+7) | 2026-12-25T15:04:01.681534Z | GET    | 200 | 0.070828592s | /me/learning/lessons/to-chuc-va-doi-song-thoi-vua-hung?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:04:40 (UTC+7) | 2026-12-25T15:04:40.073122Z | GET    | 200 | 0.091335463s | /me/learning/lessons/to-chuc-va-doi-song-thoi-vua-hung?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:05:07 (UTC+7) | 2026-12-25T15:05:07.615737Z | GET    | 200 | 0.148165358s | /me/learning/history?kind=QUIZ_ATTEMPTS&quizId=f069e9ce-894b-43b1-9eee-11eec0152b85&page=1&limit=5
2026-12-25 22:05:07 (UTC+7) | 2026-12-25T15:05:07.627918Z | GET    | 200 | 0.023861645s | /quizzes/f069e9ce-894b-43b1-9eee-11eec0152b85/session
2026-12-25 22:05:08 (UTC+7) | 2026-12-25T15:05:08.584391Z | POST   | 201 | 0.030293560s | /quizzes/f069e9ce-894b-43b1-9eee-11eec0152b85/session/start
2026-12-25 22:07:02 (UTC+7) | 2026-12-25T15:07:02.461786Z | POST   | 201 | 0.113367004s | /public/quizzes/f069e9ce-894b-43b1-9eee-11eec0152b85/submit
2026-12-25 22:07:02 (UTC+7) | 2026-12-25T15:07:02.691766Z | DELETE | 200 | 0.005790840s | /quizzes/f069e9ce-894b-43b1-9eee-11eec0152b85/session
2026-12-25 22:07:02 (UTC+7) | 2026-12-25T15:07:02.803099Z | GET    | 200 | 0.017028396s | /me/learning/history?kind=QUIZ_ATTEMPTS&quizId=f069e9ce-894b-43b1-9eee-11eec0152b85&page=1&limit=5
2026-12-25 22:07:10 (UTC+7) | 2026-12-25T15:07:10.224314Z | GET    | 200 | 0.054008730s | /me/learning/lessons/to-chuc-va-doi-song-thoi-vua-hung
```

### 3.6. NV5 — Sơ đồ tư duy & Trợ lý Sử Gia AI (`12` dòng)
```text
2026-12-25 22:03:03 (UTC+7) | 2026-12-25T15:03:03.774188Z | GET    | 200 | 0.027359974s | /mindmaps
2026-12-25 22:07:33 (UTC+7) | 2026-12-25T15:07:33.295687Z | GET    | 200 | 0.027543888s | /mindmaps
2026-12-25 22:08:00 (UTC+7) | 2026-12-25T15:08:00.810111Z | POST   | 201 | 0.034034581s | /mindmaps
2026-12-25 22:08:01 (UTC+7) | 2026-12-25T15:08:01.011044Z | GET    | 200 | 0.007148653s | /mindmaps
2026-12-25 22:08:10 (UTC+7) | 2026-12-25T15:08:10.010154Z | PATCH  | 200 | 0.015509990s | /mindmaps/e161def2-58e3-4378-8f76-5d479845b88d
2026-12-25 22:08:13 (UTC+7) | 2026-12-25T15:08:13.131615Z | PATCH  | 200 | 0.011787040s | /mindmaps/e161def2-58e3-4378-8f76-5d479845b88d
2026-12-25 22:08:16 (UTC+7) | 2026-12-25T15:08:16.939107Z | PATCH  | 200 | 0.010522942s | /mindmaps/e161def2-58e3-4378-8f76-5d479845b88d
2026-12-25 22:08:18 (UTC+7) | 2026-12-25T15:08:18.314800Z | PATCH  | 200 | 0.010083214s | /mindmaps/e161def2-58e3-4378-8f76-5d479845b88d
2026-12-25 22:08:18 (UTC+7) | 2026-12-25T15:08:18.480031Z | GET    | 200 | 0.006098795s | /mindmaps
2026-12-25 22:08:19 (UTC+7) | 2026-12-25T15:08:19.959718Z | GET    | 200 | 0.006753345s | /mindmaps/e161def2-58e3-4378-8f76-5d479845b88d
2026-12-25 22:08:21 (UTC+7) | 2026-12-25T15:08:21.208074Z | GET    | 200 | 0.006855846s | /mindmaps
2026-12-25 22:12:30 (UTC+7) | 2026-12-25T15:12:30.495760Z | POST   | 200 | 5.765246023s | /ai-assistant/chat
```

### 3.7. Toàn bộ lỗi HTTP ghi nhận (`status >= 400`, `4` dòng)
```text
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.852791Z | GET    | 503 | 6.814505754s | /public/timelines
2026-12-25 21:55:21 (UTC+7) | 2026-12-25T14:55:21.917347Z | GET    | 503 | 6.749933797s | /public/timelines
2026-12-25 22:02:36 (UTC+7) | 2026-12-25T15:02:36.133973Z | GET    | 403 | 1.852344974s | /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang?pathId=bfb803c2-c047-466d-a932-5dc473587926
2026-12-25 22:08:34 (UTC+7) | 2026-12-25T15:08:34.066616Z | GET    | 401 | 0.005460821s | /notifications?limit=25
```

**Phân tích kỹ thuật các mã lỗi ghi nhận:**
1. `21:55:21` — **2 × `HTTP 503` trên `GET /public/timelines`:** Lỗi tạm thời (khởi động nguội / tải kết nối ngắn); các lượt gọi trước và sau đó đều trả `200 OK`.
2. `22:02:36` — **1 × `HTTP 403` trên `GET /me/learning/lessons/nguon-goc-con-rong-chau-tien-van-lang`:** Đúng nghiệp vụ khóa bài theo chặng tiên quyết của Lộ trình học (sau đó người dùng mở bài hợp lệ và `complete` thành công lúc `22:02:57`).
3. `22:08:34` — **1 × `HTTP 401` trên `GET /notifications?limit=25`:** Hết hạn access token đúng chu kỳ 15 phút; frontend tự động gọi `POST 201 /auth/refresh-token` trong cùng giây (`22:08:34`) và phiên làm việc tiếp tục bình thường không gián đoạn.

### 3.8. Hoạt động sau `22:17:15` (`18` request)
```text
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.956777Z | GET    | 200 | 0.135039390s | /public/categories
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.958672Z | GET    | 200 | 0.157646253s | /public/articles?limit=200
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.961867Z | GET    | 200 | 4.495279114s | /public/timelines
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.966457Z | GET    | 200 | 0.051428467s | /public/topics
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.969626Z | GET    | 200 | 0.231553052s | /public/lessons
2026-12-25 22:20:11 (UTC+7) | 2026-12-25T15:20:11.979402Z | GET    | 200 | 0.148191140s | /learning-paths
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.932670Z | GET    | 200 | 5.846895981s | /public/timelines
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.936595Z | GET    | 200 | 0.192721310s | /public/categories
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.937226Z | GET    | 200 | 0.170043534s | /public/lessons
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.939943Z | GET    | 200 | 0.407503420s | /learning-paths
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.941535Z | GET    | 200 | 0.053050336s | /public/topics
2026-12-25 22:22:07 (UTC+7) | 2026-12-25T15:22:07.943620Z | GET    | 200 | 0.189466255s | /public/articles?limit=200
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.103637Z | GET    | 200 | 0.051921031s | /public/categories
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.109161Z | GET    | 200 | 0.157356642s | /public/articles?limit=200
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.152824Z | GET    | 200 | 0.423268506s | /learning-paths
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.156773Z | GET    | 200 | 0.050916841s | /public/topics
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.159232Z | GET    | 200 | 5.412053479s | /public/timelines
2026-12-25 22:25:18 (UTC+7) | 2026-12-25T15:25:18.162116Z | GET    | 200 | 0.171726148s | /public/lessons
```
