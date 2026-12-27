# BỘ KỊCH BẢN KHẢO SÁT NHU CẦU & THỰC NGHIỆM NGƯỜI DÙNG THỰC TẾ (TC1 & TC2.7)

> **Hệ thống:** HISGO — `https://hisgo.io.vn`  
> **Mục đích:** Cung cấp sẵn bộ biểu mẫu chuẩn hóa để nhóm triển khai thu thập **dữ liệu thật** phục vụ hai tiêu chí bắt buộc của Rubric v2:
> - **Phần A (`TC1`):** Khảo sát nhu cầu thực tế (`≥ 30` phiếu khảo sát hoặc phỏng vấn `≥ 3` bên liên quan thực tế).
> - **Phần B (`TC2.7`):** Thực nghiệm người dùng thực tế (`≥ 10` người thuộc nhóm đối tượng mục tiêu, không chỉ bạn cùng lớp), đo tỷ lệ hoàn thành tác vụ (`≥ 90%`), chấm thang đo **SUS** (`≥ 80`) và thực hiện **≥ 1 vòng cải tiến có đo lại trước – sau**.
>
> *Lưu ý quan trọng: Tài liệu này chỉ thiết lập sẵn thiết kế thực nghiệm và biểu mẫu trống. Tuyệt đối **không điền số liệu giả định**; toàn bộ ô `[...]` sẽ được điền từ phản hồi người dùng thực tế kèm bằng chứng lưu trữ (Google Form CSV / biên bản ký nhận).*

---

## PHẦN A — KHẢO SÁT NHU CẦU THỰC TẾ (PHỤC VỤ TC1)

### A.1. Phiếu khảo sát Google Form cho Học sinh THPT / Sinh viên (Mục tiêu: `≥ 30` phản hồi)
1. **Nhóm đối tượng của bạn là gì?** *(Học sinh THCS / Học sinh THPT / Sinh viên đại học / Người đi làm quan tâm lịch sử)*
2. **Tần suất bạn tự tìm đọc hoặc ôn luyện kiến thức Lịch sử trực tuyến?** *(Hằng ngày / 2–3 lần mỗi tuần / Trước kỳ thi / Hiếm khi)*
3. **Bạn thường sử dụng nguồn/nền tảng nào để học và tra cứu Lịch sử?** *(Chọn nhiều: SGK giấy, Wikipedia, VietJack/Tuyensinh247, YouTube, Quizlet, ChatGPT/Gemini, Khác)*
4. **Những khó khăn lớn nhất bạn gặp phải khi học Lịch sử trực tuyến là gì?** *(Chọn nhiều: Tư liệu rời rạc khó nhớ mốc thời gian; Bài đọc quá dài/thụ động dễ chán; Khó liên kết sự kiện VN với Thế giới; AI hay trả lời sai năm/nhân vật; Thiếu công cụ tự ôn tập/ghi chú tại chỗ)*
5. **Mức độ cần thiết của Dòng thời gian tương tác gắn trực tiếp bài viết chi tiết?** *(Thang 1–5)*
6. **Mức độ cần thiết của Trợ lý AI hỏi đáp Lịch sử có trích dẫn nguồn tư liệu đã kiểm duyệt?** *(Thang 1–5)*
7. **Bạn quan tâm nhất đến công cụ học chủ động nào tích hợp sẵn?** *(Chọn nhiều: Bôi đen/Ghi chú trực tiếp trên bài; Sơ đồ tư duy + Tự kiểm tra; Thẻ ghi nhớ lặp lại ngắt quãng SM-2; Luyện đề trắc nghiệm kèm giải thích; Huy hiệu & Chuỗi ngày học)*
8. **Góp ý mở:** Bạn mong muốn một website học Lịch sử trực tuyến cần cải thiện điểm gì nhất?

### A.2. Mẫu biên bản phỏng vấn bên liên quan (Mục tiêu nếu dùng phỏng vấn: `≥ 3` bên liên quan)
- **Đối tượng gợi ý:** (1) Học sinh lớp 11–12 ôn thi môn Lịch sử GDPT 2018; (2) Giáo viên Lịch sử hoặc CTV biên soạn học liệu; (3) Sinh viên không chuyên CNTT có nhu cầu tự học lịch sử.
- **Cấu trúc ghi biên bản:** Mã người phỏng vấn ẩn danh (`SH-01..03`) · Vai trò · Ngày/Hình thức · 3 khó khăn hiện tại · 3 kỳ vọng chính · Đánh giá về phạm vi HISGO.

---

## PHẦN B — THIẾT KẾ THỰC NGHIỆM NGƯỜI DÙNG THỰC TẾ (PHỤC VỤ TC2.7)

### B.1. Thiết kế thực nghiệm
- **Môi trường thực nghiệm:** Bản Production trực tuyến `https://hisgo.io.vn` (thiết bị cá nhân của người tham gia: laptop hoặc điện thoại).
- **Đối tượng tham gia (`≥ 10` người, ưu tiên 12–15 người):** Học sinh THCS/THPT, sinh viên các ngành khác (kinh tế, xã hội, kỹ thuật) và người yêu thích lịch sử — **không chỉ giới hạn trong sinh viên cùng lớp CNTT**.
- **Phương pháp thu thập:** Người tham gia thực hiện độc lập **5 kịch bản tác vụ chuẩn** dưới sự quan sát/ghi nhận (không hướng dẫn chi tiết từng nút bấm), sau đó điền **Phiếu SUS 10 câu** và **3 câu góp ý cải tiến**.
- **Chỉ số đo lường xác định trước:**
  1. **Tỷ lệ hoàn thành tác vụ (Task Success Rate):** Số tác vụ hoàn thành đúng mục tiêu / Tổng số tác vụ (Ngưỡng Mức 5: `≥ 90%`).
  2. **Thời gian hoàn thành trung bình mỗi tác vụ** (giây).
  3. **Điểm khả năng sử dụng hệ thống SUS** (Ngưỡng Mức 4: `≥ 68`, Ngưỡng Mức 5: `≥ 80`).
  4. **So sánh định lượng Trước – Sau vòng cải tiến:** Đo vòng 1 → Tổng hợp phản hồi & triển khai bản sửa lỗi/UX lên `https://hisgo.io.vn` → Đo kiểm chứng lại ở vòng 2.

### B.2. Bộ 5 kịch bản tác vụ chuẩn (Task Scenarios)

| Mã tác vụ | Mục tiêu nghiệp vụ | Kịch bản giao cho người dùng | Điều kiện tính là Hoàn thành (Pass) |
|---|---|---|---|
| **T1** | Tra cứu tư liệu & Dòng thời gian (`UC05–UC07`) | Truy cập `hisgo.io.vn`, tìm một bài viết về giai đoạn **Cách mạng tháng Tám 1945** (hoặc **Chiến thắng Điện Biên Phủ 1954**) qua bộ lọc hoặc Dòng thời gian, đọc bài và lưu tư liệu/bôi đen 1 đoạn ghi chú. | Mở đúng bài viết và lưu được ghi chú hoặc tư liệu trong `≤ 3 phút` không cần trợ giúp. |
| **T2** | Luyện tập Quiz & Xem giải thích (`UC12–UC13`) | Vào mục **Luyện tập**, chọn 1 đề trắc nghiệm bất kỳ, hoàn thành nộp bài và xem lại giải thích đáp án ở bảng kết quả. | Nộp bài thành công, thấy điểm phần trăm và mở được phần giải thích câu hỏi. |
| **T3** | Hỏi đáp Sử Gia AI (RAG) (`UC20`) | Mở khung chat **Sử Gia AI**, đặt 1 câu hỏi lịch sử (VD: *"Ý nghĩa lịch sử của chiến thắng Bạch Đằng năm 938 là gì?"*) và nhấp mở 1 bài viết nguồn mà AI trích dẫn. | Nhận được câu trả lời bám sát sử liệu và mở được bài viết nguồn trích dẫn. |
| **T4** | Công cụ học chủ động (`UC16–UC18`) | Đăng nhập tài khoản, vào **Tài khoản → Thẻ ghi nhớ** (tạo/ôn 1 lượt thẻ SM-2) HOẶC **Sơ đồ tư duy** (mở sơ đồ, bật thử chế độ Tự kiểm tra Active Recall / xuất PNG). | Hoàn thành tối thiểu 1 thao tác tạo/ôn thẻ hoặc xem/xuất sơ đồ thành công. |
| **T5** | Học theo Lộ trình (`UC09–UC10`) | Vào **Chương trình học**, đăng ký 1 Lộ trình học tập, mở bài học đầu tiên tương tác với nội dung và nhấn **Hoàn thành bài học**. | Đăng ký thành công, mở được bài học và hệ thống ghi nhận hoàn thành + cộng XP. |

### B.3. Phiếu khảo sát chuẩn hóa SUS (System Usability Scale — Brooke, 1996)

Người tham gia đánh giá từng câu theo thang **1 (Hoàn toàn không đồng ý)** đến **5 (Hoàn toàn đồng ý)**:

1. Tôi nghĩ rằng mình sẽ muốn sử dụng hệ thống HISGO này thường xuyên. *(Câu lẻ)*
2. Tôi thấy hệ thống phức tạp một cách không cần thiết. *(Câu chẵn)*
3. Tôi nghĩ hệ thống này dễ sử dụng. *(Câu lẻ)*
4. Tôi nghĩ mình cần sự hỗ trợ của người am hiểu kỹ thuật mới dùng được hệ thống này. *(Câu chẵn)*
5. Tôi thấy các chức năng khác nhau trong hệ thống được tích hợp tốt với nhau. *(Câu lẻ)*
6. Tôi nghĩ có quá nhiều sự thiếu nhất quán trong hệ thống này. *(Câu chẵn)*
7. Tôi hình dung hầu hết mọi người sẽ học cách sử dụng hệ thống này rất nhanh. *(Câu lẻ)*
8. Tôi thấy hệ thống này rất rườm rà/khó thao tác khi sử dụng. *(Câu chẵn)*
9. Tôi cảm thấy rất tự tin khi sử dụng hệ thống này. *(Câu lẻ)*
10. Tôi phải tìm hiểu rất nhiều thứ trước khi có thể bắt đầu sử dụng hệ thống này. *(Câu chẵn)*

**Công thức tính điểm SUS (thang 0–100):**
- Với câu **lẻ** (`1, 3, 5, 7, 9`): điểm quy đổi $= \text{Điểm chọn} - 1$.
- Với câu **chẵn** (`2, 4, 6, 8, 10`): điểm quy đổi $= 5 - \text{Điểm chọn}$.
- **Tổng điểm SUS** $= \left(\sum_{i=1}^{10} \text{Điểm quy đổi}_i\right) \times 2.5$.

---

## PHẦN C — BIỂU MẪU TỔNG HỢP KẾT QUẢ THỰC NGHIỆM (ĐIỀN DỮ LIỆU THẬT)

### C.1. Danh sách người tham gia ẩn danh & Kết quả Vòng 1 (Trước cải tiến)

| Mã ẩn danh | Nhóm đối tượng | Thiết bị | T1 | T2 | T3 | T4 | T5 | Tỷ lệ hoàn thành | Điểm SUS (Vòng 1) | Nhận xét / Vướng mắc chính |
|---|---|---|---|---|---|---|---|---:|---:|---|
| `U01` | `[VD: HS Lớp 12]` | `[Laptop/Mobile]` | `[P/F]` | `[P/F]` | `[P/F]` | `[P/F]` | `[P/F]` | `[...%]` | `[...]` | `[...]` |
| `U02` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` | `[...%]` | `[...]` | `[...]` |
| ... | *(tối thiểu đến `U10`)* | | | | | | | | | |
| **Trung bình Vòng 1** | **N = `[...]` người** | — | | | | | | **`[...%]`** | **`[... / 100]`** | — |

### C.2. Nhật ký cải tiến theo phản hồi người dùng (Vòng 1 → Vòng 2)

| Mã cải tiến | Phản hồi từ người dùng (tần suất) | Vấn đề UX / Chức năng phát hiện | Giải pháp đã triển khai | Commit Hash / PR minh chứng |
|---|---|---|---|---|
| `IMP-01` | `[VD: 4/10 người góp ý...]` | `[...]` | `[...]` | `[commit hash]` |
| `IMP-02` | `[...]` | `[...]` | `[...]` | `[commit hash]` |
| `IMP-03` | `[...]` | `[...]` | `[...]` | `[commit hash]` |

### C.3. Bảng so sánh định lượng Trước – Sau cải tiến

| Chỉ số đo lường | Vòng 1 (Trước cải tiến) | Vòng 2 (Sau cải tiến) | Chênh lệch (Δ) | Đạt ngưỡng Mức 5? |
|---|---:|---:|---:|---|
| Số người dùng thực tham gia (`N`) | `[≥ 10]` | `[≥ 10]` | — | `[Đạt / Chưa]` |
| Tỷ lệ hoàn thành tác vụ (Task Success Rate) | `[...%]` | `[...%]` | `[+...%]` | Ngưỡng `≥ 90%` |
| Thời gian hoàn thành trung bình 5 tác vụ | `[... giây]` | `[... giây]` | `[-... giây]` | Giảm rõ rệt |
| Điểm SUS trung bình (0–100) | `[...]` | `[...]` | `[+...]` | Ngưỡng `≥ 80` |
