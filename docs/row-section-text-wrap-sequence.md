# Sequence Diagram — Bao chữ quanh khối nổi (Britannica-style Text Wrap)

Tài liệu mô tả luồng cấu hình và biên dịch thuộc tính `layoutMode` (`GRID` / `WRAP_RIGHT` / `WRAP_LEFT`) cho khối **Bố cục nhiều cột (`SECTION_ROW`)** áp dụng Strategy Pattern (OCP).

## 1. Luồng Biên tập viên cấu hình trong CMS

```mermaid
sequenceDiagram
    actor Editor as Biên tập viên (CMS)
    participant Inspector as RowSectionBlockInspector
    participant Manager as useLessonBlockManager
    participant Canvas as RowSectionBlockEditor

    Editor->>Inspector: Chọn "Kiểu bố cục" (Cột đều / Bao phải / Bao trái)
    alt Chuyển sang WRAP_RIGHT hoặc WRAP_LEFT
        opt Số cột hiện tại !== 2
            Inspector->>Manager: onChangeRowColumnCount(rowId, 2)
        end
        Inspector->>Manager: onUpdateBlock(rowId, { layoutMode, showColumnDivider: false })
        Inspector->>Manager: onUpdateRowRatio(rowId, resolveWrapModeWidths(mode, floatWidth))
    else Chọn Cột đều (GRID)
        Inspector->>Manager: onUpdateBlock(rowId, { layoutMode: GRID })
    end

    Editor->>Inspector: Chọn "Độ rộng khối nổi" (30% / 35% / 40% / 45%)
    Inspector->>Manager: onUpdateRowRatio(rowId, resolveWrapModeWidths(mode, width))

    Manager-->>Canvas: Cập nhật RowSectionBlockData mới
    Canvas-->>Editor: Hiển thị dải chú thích & nhãn vai trò cột (Văn bản chính / Khối nổi)
```

## 2. Luồng Biên dịch HTML & Hiển thị cho Người đọc

```mermaid
sequenceDiagram
    participant Registry as LessonBlockRegistry / lesson-toc
    participant Strategy as RowLayoutStrategy
    participant StrategyMap as ROW_RENDER_STRATEGIES
    participant Browser as Trình duyệt (lesson-blocks.css)

    Registry->>Strategy: compileRowToHtml(row, blockToHtmlFn)
    Strategy->>Strategy: resolveRowLayoutMode(row.layoutMode)
    Strategy->>StrategyMap: Dispatch theo RowLayoutMode
    alt GRID (hoặc columns.length < 2)
        StrategyMap-->>Strategy: Xuất lưới CSS Grid (giữ nguyên tương thích ngược)
    else WRAP_RIGHT
        StrategyMap-->>Strategy: Đặt columns[1] (.hisgo-column--float-right, width: w%) TRƯỚC columns[0] (.hisgo-column--flow-body)
    else WRAP_LEFT
        StrategyMap-->>Strategy: Đặt columns[0] (.hisgo-column--float-left, width: w%) TRƯỚC columns[1] (.hisgo-column--flow-body)
    end
    Strategy-->>Registry: HTML có wrapper .hisgo-row-container & data-layout-mode
    Browser->>Browser: .hisgo-column--flow-body (container-type: normal) chảy bao quanh khối float
    Browser->>Browser: Clearfix trên .hisgo-row-section & tự xếp chồng 100% khi <= 540px
```
