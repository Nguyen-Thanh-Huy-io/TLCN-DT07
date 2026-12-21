# Sequence Diagram — Khối Tư liệu Media hợp nhất & Timeline Trục Dọc / Ngang

Tài liệu thiết kế theo quy trình Feature-by-Feature và Strategy Pattern (OCP) cho:
1. Hợp nhất UI khối **Tư liệu Media** đa định dạng (`IMAGE`, `VIDEO`, `AUDIO`, `DOCUMENT`) và chế độ bộ sưu tập **Dải ngang (Photos & Videos)** / **Lưới**, giữ tương thích ngược 100% với `IMAGE` và `VIDEO` cũ.
2. Bổ sung hướng trục **`Dọc` / `Ngang`** (`TimelineOrientation.VERTICAL` / `HORIZONTAL`) cho khối **Dòng thời gian**.

## 1. Luồng Khối Tư liệu Media hợp nhất

```mermaid
sequenceDiagram
    actor Editor as Biên tập viên (CMS)
    participant Palette as BlockLibraryPalette
    participant Inspector as ImageBlockInspector / VideoBlockInspector
    participant EditorUI as ImageBlockItemEditor / MediaGalleryBlockEditor
    participant Strategy as interactive-media.strategy
    participant UploadAPI as UploadApiService
    participant Compiler as imageBlockPlugin.toHtml
    participant Island as InteractiveImageBlockView / InteractiveMediaGalleryView

    Editor->>Palette: Chọn "Tư liệu Media" (btn-block-IMAGE)
    Editor->>Inspector: Chọn chế độ (Đơn / Bộ sưu tập / Video tương tác)
    alt Chuyển sang Bộ sưu tập
        Inspector->>EditorUI: mediaLayout = STRIP, gom src hiện tại vào mediaItems[]
    else Chuyển sang Video tương tác
        Inspector->>EditorUI: type = VIDEO (giữ src & caption)
    end
    Editor->>EditorUI: Tải nhiều tệp hoặc dán URL
    EditorUI->>Strategy: detectMediaAssetKind(urlOrName, mimeType)
    Strategy->>UploadAPI: UPLOAD_STRATEGY_BY_KIND[kind](file)
    UploadAPI-->>EditorUI: { url, kind, fileName }
    EditorUI->>Compiler: imageBlockPlugin.toHtml(block)
    Compiler-->>Island: Placeholder data-interactive-image + SSR fallback
    Island->>Island: Hydrate Dải ngang (cuộn + mũi tên) / Lưới / Audio / Document / Lightbox
```

## 2. Luồng Timeline Trục Dọc / Ngang

```mermaid
sequenceDiagram
    actor Editor as Biên tập viên (CMS)
    participant Inspector as TimelineBlockInspector
    participant Registry as timelineBlockPlugin.toHtml
    participant Browser as Trình duyệt (lesson-blocks.css)

    Editor->>Inspector: Chọn Hướng trục (Trục dọc / Trục ngang)
    Inspector->>Registry: onUpdateBlock(id, { orientation })
    Registry->>Registry: Gắn data-orientation & class .hisgo-timeline-block--horizontal
    Registry-->>Browser: Render HTML + mediaList (Ảnh / Video / Audio)
    Browser->>Browser: Xếp thẻ cuộn ngang scroll-snap kèm đường trục nối trên desktop/mobile
```

## 3. Luồng chọn & chỉnh thuộc tính khối con trong `SECTION_ROW`

```mermaid
sequenceDiagram
    actor Editor as Biên tập viên (CMS)
    participant RowUI as RowSectionBlockEditor
    participant Canvas as BlockBuilderCanvas
    participant Manager as useLessonBlockManager
    participant Strategy as row-layout.strategy
    participant Inspector as BlockPropertyInspector

    Editor->>RowUI: Bấm vào khối con trong cột (stopPropagation)
    RowUI->>Canvas: onSelectBlock(child.id)
    Canvas->>Manager: setActiveBlockId(child.id)
    Manager->>Strategy: findBlockLocation(blocks, child.id)
    Strategy-->>Inspector: { block, parentRowInfo }
    Inspector-->>Editor: Hiển thị breadcrumb "← Bố cục nhiều cột #N · Cột M" & ẩn Độ rộng thẻ
    Editor->>Inspector: Chỉnh thuộc tính hoặc xóa khối con
    Inspector->>Manager: updateBlock(child.id, updates) / removeBlock(child.id)
    Manager->>Strategy: updateBlockRecursive / removeBlockRecursive
    Strategy-->>Manager: Cập nhật bất biến & trả focus về row cha nếu xóa khối con
```

## 4. Luồng hiển thị `MediaCarouselView` (`Trình chiếu 1 / N`)

```mermaid
sequenceDiagram
    actor Reader as Người học
    participant Gallery as MediaGalleryCollection
    participant Carousel as MediaCarouselView
    participant Lightbox as MediaGalleryLightboxModal

    Gallery->>Carousel: mediaLayout === CAROUSEL (mặc định khi nằm trong cột)
    Carousel-->>Reader: Huy hiệu 1/N, nút ZoomIn, mũi tên < / >, chú thích + Xem thêm/Thu gọn
    Reader->>Carousel: Bấm < / > hoặc chuyển slide
    Carousel->>Carousel: Cập nhật safeIndex (clamp theo items.length)
    Reader->>Carousel: Bấm "Xem thêm" chú thích dài
    Carousel->>Carousel: expandedCaptionId = current.id
    Reader->>Carousel: Bấm ảnh hoặc nút ZoomIn
    Carousel->>Lightbox: Mở trình xem toàn màn hình tại safeIndex
```
