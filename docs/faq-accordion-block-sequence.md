# Sequence Diagram — Khối Hỏi – Đáp nhanh (`FAQ` / Top Questions Accordion)

Tài liệu thiết kế theo quy trình Feature-by-Feature và Strategy Pattern (OCP) cho khối **`Hỏi – Đáp nhanh` (`LessonBlockType.FAQ`)** lấy cảm hứng từ **Top Questions Accordion** trên Britannica:
- Dùng chung cho **Bài học** và **Bài viết**, đặt được cả ở **toàn chiều rộng (root)** lẫn **bên trong cột của `Bố cục nhiều cột` (`SECTION_ROW`)**.
- Mặc định thu gọn toàn bộ, mở **1 câu cùng lúc** (có tùy chọn bật *Cho mở nhiều câu cùng lúc*), mặc định hiện **4 câu đầu** + nút **`Xem thêm` / `Thu gọn`** (`3 | 4 | 6 | Tất cả`).

## Luồng biên tập, biên dịch HTML và hydrate tương tác

```mermaid
sequenceDiagram
    actor Editor as Biên tập viên (CMS)
    participant Palette as BlockLibraryPalette
    participant EditorUI as FaqBlockItemEditor
    participant Inspector as FaqBlockInspector
    participant Plugin as faqBlockPlugin.toHtml
    participant Collector as collectInteractiveBlocks
    participant Island as useInteractiveBlockIslands
    participant View as InteractiveFaqBlockView
    actor Reader as Người học

    Editor->>Palette: Chèn khối "Hỏi – Đáp nhanh" (root hoặc cột SECTION_ROW)
    Palette-->>EditorUI: Khởi tạo { title, items[1], allowMultipleOpen: false, initialVisibleCount: 4 }
    Editor->>EditorUI: Bấm thanh câu hỏi để mở/thu & sửa câu hỏi + textarea trả lời
    Editor->>Inspector: Cấu hình "Số câu hiện ban đầu" (3/4/6/Tất cả) & "Cho mở nhiều câu"
    EditorUI->>Plugin: Biên dịch JSON block -> HTML
    Plugin-->>Collector: <div data-interactive-faq="id"> kèm fallback <details>/<summary>
    Collector->>Collector: Quét đệ quy root + cột trong SECTION_ROW
    Collector-->>Island: Trả danh sách FaqBlockData hợp lệ
    Island->>View: Hydrate React Portal Island vào [data-interactive-faq]
    Reader->>View: Bấm câu hỏi -> toggleFaqOpenIds(current, id, allowMultipleOpen)
    Reader->>View: Bấm "Xem thêm (N câu)" / "Thu gọn" -> mở rộng toàn bộ danh sách
```
