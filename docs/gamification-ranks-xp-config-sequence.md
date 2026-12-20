# Sequence Diagram — Cấp bậc (Scholar Ranks) & Điểm thưởng XP động

Tài liệu thiết kế luồng xử lý cho tính năng quản trị động **Cấp bậc sử học (`scholar_ranks`)** và **Quy tắc điểm thưởng XP (`gamification_xp_rules`)** theo kiến trúc Cache-Aside Config Provider + Strategy + Facade.

## 1. Luồng CMS Quản trị Cấp bậc & Quy tắc điểm XP

```mermaid
sequenceDiagram
    actor Admin as Admin / Reviewer (CMS)
    participant Ctrl as GamificationAdminController
    participant AdminSvc as GamificationAdminService
    participant ConfigSvc as GamificationConfigService
    participant DB as PostgreSQL (Prisma)
    participant Cache as In-Memory TTL Cache

    Admin->>Ctrl: POST /gamification/admin/ranks<br/>(hoặc PATCH / DELETE /:id)
    Ctrl->>Ctrl: AuthGuard + RolesGuard (REVIEWERS) + ValidationPipe
    Ctrl->>AdminSvc: createRank / updateRank / deleteRank
    AdminSvc->>ConfigSvc: Delegate thao tác CRUD
    ConfigSvc->>DB: Kiểm tra tồn tại, trùng code/minXp
    alt Vi phạm invariant (trùng code/minXp, xóa hoặc tắt cấp nền 0 XP)
        ConfigSvc-->>Ctrl: ConflictException / BadRequestException
        Ctrl-->>Admin: 409 / 400 kèm thông báo tiếng Việt
    else Hợp lệ
        ConfigSvc->>DB: INSERT / UPDATE / DELETE scholar_ranks
        ConfigSvc->>Cache: invalidateCache()
        ConfigSvc-->>AdminSvc: Bản ghi cấp bậc mới nhất
        AdminSvc-->>Admin: 201 / 200 OK
    end

    Admin->>Ctrl: PATCH /gamification/admin/xp-rules (batch)
    Ctrl->>AdminSvc: updateXpRules(dto.rules)
    AdminSvc->>ConfigSvc: updateXpRules(items)
    ConfigSvc->>DB: prisma.$transaction(upsert từng GamificationXpRule)
    ConfigSvc->>Cache: invalidateCache()
    ConfigSvc-->>Admin: 200 OK (danh sách quy tắc XP đã cập nhật)
```

## 2. Luồng Cộng điểm XP động khi học tập

```mermaid
sequenceDiagram
    participant Emitter as Domain Event / Controller
    participant Listener as GamificationEventListener
    participant Facade as GamificationFacadeService
    participant Tracker as ActivityTrackerService
    participant ConfigSvc as GamificationConfigService
    participant Cache as In-Memory TTL Cache
    participant DB as PostgreSQL (Prisma)

    Emitter->>Listener: LESSON_COMPLETED / QUIZ_SUBMITTED(isPassed) / ...
    Listener->>Facade: processLearningActivity(input)
    Facade->>Tracker: recordActivity(input)
    alt Có xpOverride
        Tracker->>Tracker: dùng input.xpOverride
    else Tra động từ cấu hình
        Tracker->>ConfigSvc: resolveXpForActivity(activityType, isPassed)
        ConfigSvc->>Cache: Kiểm tra cache còn hạn (TTL 60s)
        alt Cache miss / expired
            ConfigSvc->>DB: SELECT gamification_xp_rules
            ConfigSvc->>Cache: Lưu cache
        end
        alt Quy tắc bị tắt (isActive = false)
            ConfigSvc-->>Tracker: 0 XP
        else QUIZ_SUBMITTED & isPassed = false
            ConfigSvc-->>Tracker: failedXpAmount
        else Mặc định
            ConfigSvc-->>Tracker: xpAmount
        end
    end
    Tracker->>DB: INSERT learning_activities (dedupKey unique)
    Facade->>DB: prisma.$transaction(applyActivityToStats + syncGoalsOnActivity)
    Facade-->>Emitter: { skipped: false, xpEarned }
```

## 3. Luồng Học viên xem Tổng quan & Lộ trình Cấp bậc

```mermaid
sequenceDiagram
    actor Learner as Học viên (Web UI)
    participant Ctrl as GamificationController
    participant Facade as GamificationFacadeService
    participant ConfigSvc as GamificationConfigService
    participant Streak as StreakStatsService
    participant DB as PostgreSQL (Prisma)

    Learner->>Ctrl: GET /gamification/overview
    Ctrl->>Facade: getOverview(userId)
    Facade->>Streak: getOrCreateStats(userId)
    par Tải song song dữ liệu tổng quan
        Facade->>ConfigSvc: listActiveRanks()
        Facade->>ConfigSvc: listActiveXpRules()
        Facade->>DB: goals, recentDays, achievements, readArticleIds
    end
    Facade->>Streak: resolveScholarRank(stats.totalXp, activeRanks)
    Streak-->>Facade: { current, next, progressPercent, levelIndex, totalLevels }
    Facade-->>Learner: { streak, stats, rank, ranks[], xpRules[], primaryGoal, secondaryGoals, recentDays, achievements }
```
