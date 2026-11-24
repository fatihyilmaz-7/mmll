# Architecture — English Learning Platform (LangRoom)

> **Tech Path:** A — Hızlı Başlangıç (Supabase)
> **Version:** 0.1.0 (Initial Architecture)

---

## 1. System Overview

```mermaid
flowchart TD
    subgraph Client["Client (PWA)"]
        NEXT["Next.js App Router\n(React + TypeScript)"]
        SW["Service Worker\n(Push + Offline)"]
        LK_SDK["LiveKit Client SDK"]
    end

    subgraph Edge["Edge / CDN"]
        VERCEL["Vercel Edge Network\n(SSR + ISR + Static)"]
    end

    subgraph Backend["Supabase Platform"]
        AUTH["Supabase Auth\n(JWT + MFA + OAuth)"]
        DB["PostgreSQL\n(RLS Enabled)"]
        RT["Supabase Realtime\n(WebSocket Channels)"]
        STORE["Supabase Storage\n(Files + Avatars)"]
        EF["Edge Functions\n(Deno Deploy)"]
    end

    subgraph LiveKit["LiveKit Cloud"]
        LK_SFU["SFU Server\n(Audio Rooms)"]
        LK_WH["Webhooks\n(Room Events)"]
    end

    subgraph External["External Services"]
        PUSH["Web Push API\n(FCM / APNs via SW)"]
    end

    NEXT --> VERCEL
    VERCEL --> AUTH
    VERCEL --> DB
    VERCEL --> RT
    VERCEL --> STORE
    VERCEL --> EF
    NEXT --> LK_SDK
    LK_SDK --> LK_SFU
    LK_SFU --> LK_WH
    LK_WH --> EF
    EF --> DB
    EF --> PUSH
    SW --> PUSH
    RT --> NEXT
```

---

## 2. Component Architecture

### 2.1 Frontend — Next.js App Router

```
app/
├── (auth)/                    # Auth layout group
│   ├── login/
│   ├── register/
│   └── verify-mfa/
├── (student)/                 # Student layout group
│   ├── home/                  # HOME tab
│   ├── speaking-club/         # Lobby + In-room
│   ├── events/                # Events list + detail
│   ├── games/                 # Game catalog + play + stats
│   ├── contact/               # Messaging
│   └── profile/               # Student profile + settings
├── (teacher)/                 # Teacher layout group
│   ├── dashboard/
│   ├── students/
│   ├── events/
│   ├── speaking-club/
│   └── games/
├── (superadmin)/              # SuperAdmin layout group
│   ├── dashboard/
│   ├── users/
│   ├── speaking-club/
│   ├── reports/
│   └── system/
└── api/                       # Route Handlers (BFF)
    ├── auth/
    ├── livekit/
    └── webhooks/
```

**Key Libraries:**

| Concern | Library |
|---------|---------|
| Styling | Tailwind CSS 4 |
| Animation | Framer Motion |
| State (server) | TanStack Query v5 |
| State (client) | Zustand |
| Charts (student/teacher) | Recharts |
| Charts (superadmin) | Apache ECharts |
| i18n | next-intl (TR + EN) |
| Forms | React Hook Form + Zod |
| PWA | next-pwa / Serwist |

### 2.2 Backend — Supabase

| Service | Usage |
|---------|-------|
| **Auth** | Email/password, magic link, OAuth (Google), MFA (TOTP), invite-based registration |
| **Database** | PostgreSQL 15 with RLS on every table, pg_cron for scheduled jobs |
| **Realtime** | Presence for speaking rooms, broadcast for lesson calls, Postgres Changes for messaging |
| **Storage** | Avatars, chat files (PDF, images), room recordings |
| **Edge Functions** | LiveKit token generation, webhook processing, push notifications, complex queries |

### 2.3 LiveKit Cloud

| Feature | Usage |
|---------|-------|
| **Audio Rooms** | Speaking Club voice rooms (audio-only, no video) |
| **Participant Tokens** | Generated server-side by Edge Function with pseudonym metadata |
| **Webhooks** | Room created/closed, participant join/leave → sync to `speaking_room_presence` |
| **Recording** | Triggered on spam report → stored in Supabase Storage |

---

## 3. Data Flow Diagrams

### 3.1 Authentication Flow

```mermaid
sequenceDiagram
    participant SA as SuperAdmin
    participant SYS as System
    participant U as User (Invited)
    participant AUTH as Supabase Auth
    participant DB as PostgreSQL
    participant MFA as MFA Service

    SA->>SYS: Create invitation (email, role, class_id)
    SYS->>DB: INSERT invitations (token, expires_at)
    SYS->>U: Send invite email with token link

    U->>SYS: Click invite link (/register?token=xxx)
    SYS->>DB: Validate token (not expired, not used)
    U->>AUTH: Register (email, password, name)
    AUTH->>DB: Create auth.users record
    SYS->>DB: INSERT users, user_roles, student/teacher_profiles
    SYS->>DB: UPDATE invitations SET used_at = now()

    Note over U,AUTH: Subsequent Login Flow

    U->>AUTH: Login (email + password)
    AUTH->>AUTH: Validate credentials
    AUTH->>MFA: Check MFA enrollment
    alt MFA Enabled
        AUTH->>U: Request TOTP code
        U->>MFA: Submit TOTP
        MFA->>AUTH: Verify
    end
    AUTH->>U: JWT (access_token + refresh_token)
    U->>DB: All queries via RLS (JWT → role check)

    Note over U,DB: Session Management

    SYS->>DB: INSERT auth_sessions (device, ip, ua)
    SYS->>DB: INSERT activity_events (login)
```

### 3.2 Speaking Club Flow

```mermaid
sequenceDiagram
    participant S as Student
    participant APP as Next.js App
    participant EF as Edge Function
    participant LK as LiveKit Cloud
    participant RT as Supabase Realtime
    participant DB as PostgreSQL

    Note over S,DB: Lobby View
    S->>APP: Open Speaking Club tab
    APP->>DB: SELECT speaking_rooms WHERE is_active = true
    APP->>RT: Subscribe channel "speaking-rooms" (Presence)
    RT-->>APP: Presence sync (participant counts per room)

    Note over S,DB: Join Room
    S->>APP: Tap room card
    APP->>EF: POST /livekit/token {room_id, user_id}
    EF->>DB: Validate room capacity, user eligibility
    EF->>DB: Generate pseudonym (animal_adjective combo)
    EF->>EF: Create LiveKit participant token (with pseudonym)
    EF-->>APP: {token, pseudonym, room_config}
    APP->>LK: Connect with token
    LK-->>APP: Connected, receive audio tracks
    LK->>EF: Webhook: participant_joined
    EF->>DB: INSERT speaking_room_presence
    EF->>RT: Broadcast presence update

    Note over S,DB: Spam Report
    S->>APP: Long-press participant → Report
    APP->>DB: INSERT spam_reports (reporter, reported, room, reason)
    APP->>EF: POST /rooms/record {room_id}
    EF->>LK: Start recording (Egress API)
    LK-->>EF: recording_url
    EF->>DB: INSERT room_recordings

    Note over S,DB: Leave Room
    S->>LK: Disconnect
    LK->>EF: Webhook: participant_left
    EF->>DB: UPDATE speaking_room_presence SET left_at
    EF->>DB: UPDATE speaking_rooms SET current_participants -= 1
```

### 3.3 Lesson Call Flow

```mermaid
sequenceDiagram
    participant T as Teacher
    participant APP_T as Teacher App
    participant EF as Edge Function
    participant RT as Supabase Realtime
    participant DB as PostgreSQL
    participant PUSH as Web Push
    participant SW as Service Worker
    participant APP_S as Student App
    participant S as Student

    T->>APP_T: Initiate lesson call (event_id)
    APP_T->>EF: POST /lesson-calls/initiate {event_id, participants[]}
    EF->>DB: INSERT lesson_calls (status: ringing)
    EF->>DB: INSERT lesson_call_receipts per student
    EF->>RT: Broadcast "lesson-call:{event_id}" (ringing)
    EF->>PUSH: Send push notification per student

    PUSH->>SW: Push event
    SW->>S: Show notification "Lesson starting!"

    alt Student Online (App Open)
        RT-->>APP_S: Receive "ringing" event
        APP_S->>S: Show Ringing Screen (full-screen)
    else Student Offline
        S->>APP_S: Tap push notification
        APP_S->>S: Open → Ringing Screen
    end

    S->>APP_S: Accept call
    APP_S->>DB: UPDATE lesson_call_receipts SET answered_at
    APP_S->>APP_S: Navigate to event page

    Note over T,S: Timeout (30s default)
    EF->>DB: UPDATE lesson_calls SET status = completed
    EF->>DB: Mark unanswered receipts as missed
```

### 3.4 Game Flow

```mermaid
sequenceDiagram
    participant S as Student
    participant APP as Next.js App
    participant DB as PostgreSQL
    participant EF as Edge Function

    Note over S,DB: Game Catalog
    S->>APP: Open GAME SPACE tab
    APP->>DB: SELECT games WHERE is_active = true
    APP-->>S: Display game catalog grid

    S->>APP: Select game → View detail
    APP->>DB: SELECT game details, topics, personal best

    Note over S,DB: Game Play
    S->>APP: Start game (topic selected)
    APP->>DB: INSERT game_sessions (started_at)

    loop Each Question/Round
        APP->>S: Present question/challenge
        S->>APP: Submit answer
        APP->>DB: INSERT game_attempts (question, answer, correct, time_ms)
    end

    Note over S,DB: Game End
    APP->>DB: UPDATE game_sessions SET finished_at, score, accuracy
    APP->>EF: POST /games/calculate-metrics {session_id}
    EF->>DB: UPSERT topic_performance_daily
    EF->>DB: UPSERT vocabulary_mastery
    EF->>DB: UPSERT leaderboards (if high score)
    EF-->>APP: {summary, rank_change, achievements}
    APP->>S: Show game-end summary card
```

### 3.5 Messaging Flow

```mermaid
sequenceDiagram
    participant U1 as User A
    participant APP1 as App (User A)
    participant RT as Supabase Realtime
    participant DB as PostgreSQL
    participant PUSH as Web Push
    participant APP2 as App (User B)
    participant U2 as User B

    Note over U1,U2: Conversation Initiation
    U1->>APP1: Open contact, start conversation
    APP1->>DB: INSERT conversations (type: dm/group)
    APP1->>DB: INSERT conversation_members

    Note over U1,U2: Send Message
    U1->>APP1: Type & send message
    APP1->>DB: INSERT messages (content, type: text/file/call_invite)
    DB->>RT: Postgres Changes trigger
    RT-->>APP2: New message event

    alt User B Online
        APP2->>U2: Show message in real-time
        APP2->>DB: UPDATE messages SET read_at (or read receipts)
    else User B Offline
        DB->>PUSH: Trigger push notification
        PUSH->>APP2: Push notification
    end

    Note over U1,U2: File Sharing
    U1->>APP1: Attach PDF/Image
    APP1->>DB: Upload to Supabase Storage
    APP1->>DB: INSERT files (url, mime_type, size)
    APP1->>DB: INSERT messages (type: file, file_id)

    Note over U1,U2: Message Report
    U2->>APP2: Long-press → Report message
    APP2->>DB: INSERT message_reports (message_id, reason)
```

---

## 4. Security Model

### Layered Security Architecture

```mermaid
flowchart TD
    subgraph L1["Layer 1: Network & Transport"]
        TLS["TLS 1.3 (HTTPS everywhere)"]
        CORS["CORS whitelist"]
        RATE["Rate Limiting (Vercel + Supabase)"]
    end

    subgraph L2["Layer 2: Authentication"]
        JWT["Supabase Auth (JWT)"]
        MFA_L["MFA (TOTP)"]
        INV["Invite-only Registration"]
        SESS["Session Management\n(device tracking, force logout)"]
    end

    subgraph L3["Layer 3: Authorization (RLS)"]
        RLS["Row-Level Security\non every table"]
        ROLE["Role-based policies\n(student/teacher/admin/superadmin)"]
        SCOPE["Scope rules\n(class-based, permission profile)"]
    end

    subgraph L4["Layer 4: Application Logic"]
        VALID["Input Validation (Zod)"]
        SANIT["Output Sanitization"]
        PERM["Permission Profile Checks"]
        BUSI["Business Rule Enforcement"]
    end

    subgraph L5["Layer 5: Audit & Monitoring"]
        AUDIT["audit_logs table\n(all sensitive actions)"]
        ACTIVITY["activity_events\n(user behavior tracking)"]
        ALERT["Anomaly Alerts\n(failed logins, mass reports)"]
    end

    L1 --> L2 --> L3 --> L4 --> L5
```

### Key Security Policies

| Concern | Implementation |
|---------|---------------|
| **Registration** | Invite-only; no open sign-up |
| **Password** | Min 8 chars, bcrypt hash (Supabase Auth default) |
| **MFA** | Optional TOTP, enforced for SuperAdmin |
| **Sessions** | JWT (1h access, 7d refresh), device fingerprint stored |
| **RLS** | Every table has policies; `auth.uid()` and `auth.jwt() ->> 'role'` checks |
| **Scope** | Teachers see only their class students (unless `can_add_outside_students` flag) |
| **File Upload** | MIME validation, size limits, virus scan (future), Storage policies |
| **Encryption** | `mfa_credentials.secret` encrypted at rest (pgcrypto) |
| **Audit** | All create/update/delete on sensitive tables → `audit_logs` |
| **Data Retention** | Room recordings: 30 days; activity events: 90 days; audit: 1 year |

---

## 5. Deployment Architecture

```mermaid
flowchart LR
    subgraph Region["EU-Frankfurt (eu-central-1)"]
        subgraph Vercel["Vercel"]
            SSR["Next.js SSR\n(Serverless Functions)"]
            STATIC["Static Assets\n(CDN Edge)"]
            ISR["ISR Pages"]
        end

        subgraph Supa["Supabase (Managed)"]
            PG["PostgreSQL 15\n(2 vCPU, 4GB RAM)"]
            GOTR["GoTrue Auth"]
            REAL["Realtime Server"]
            STOR["Storage (S3)"]
            EFUN["Edge Functions\n(Deno Deploy)"]
        end

        subgraph LKC["LiveKit Cloud"]
            SFU["SFU Servers\n(Audio routing)"]
        end
    end

    USER["Users\n(PWA Browser)"] --> STATIC
    USER --> SSR
    SSR --> PG
    SSR --> GOTR
    SSR --> EFUN
    USER --> REAL
    USER --> SFU
    SFU --> EFUN
    EFUN --> PG
```

### Environment Tiers

| Tier | URL | Database | Purpose |
|------|-----|----------|---------|
| **Development** | `localhost:3000` | Local Supabase (Docker) | Developer workstations |
| **Staging** | `staging.langroom.app` | Supabase project (staging) | QA, demo |
| **Production** | `app.langroom.app` | Supabase project (prod) | Live users |

### MVP Scale Targets

| Metric | Target |
|--------|--------|
| Total users | ~500 |
| Concurrent users | ~50 |
| Concurrent speaking rooms | ~5 |
| Database size | < 1 GB |
| Supabase plan | Pro ($25/mo) |
| Vercel plan | Pro ($20/mo) |
| LiveKit plan | Starter (pay-as-you-go) |

---

## 6. Technology Stack Summary (Path A)

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | Next.js (App Router) | 15.x | SSR, routing, API routes |
| **Language** | TypeScript | 5.x | Type safety |
| **UI Library** | React | 19.x | Component model |
| **Styling** | Tailwind CSS | 4.x | Utility-first CSS |
| **Animation** | Framer Motion | 11.x | UI animations, transitions |
| **Server State** | TanStack Query | 5.x | Data fetching, caching |
| **Client State** | Zustand | 5.x | Lightweight global state |
| **Forms** | React Hook Form + Zod | 7.x + 3.x | Validation, form state |
| **Charts (Student)** | Recharts | 2.x | Simple, responsive charts |
| **Charts (Admin)** | Apache ECharts | 5.x | Complex dashboards |
| **i18n** | next-intl | 3.x | TR + EN translations |
| **Auth** | Supabase Auth | - | JWT, MFA, OAuth |
| **Database** | Supabase PostgreSQL | 15 | Data store with RLS |
| **Realtime** | Supabase Realtime | - | WebSocket, Presence |
| **Storage** | Supabase Storage | - | File uploads |
| **Edge Functions** | Supabase Edge Functions | - | Server logic (Deno) |
| **Voice** | LiveKit Cloud | - | Audio rooms (SFU) |
| **Hosting** | Vercel | - | CDN + Serverless |
| **PWA** | Serwist / next-pwa | - | Offline, push notifications |
| **Package Manager** | pnpm | 9.x | Fast, disk-efficient |
| **Testing** | Vitest + Playwright | - | Unit + E2E |
| **Linting** | ESLint + Prettier | - | Code quality |

---

> **Document Status:** Initial architecture draft. Subject to revision as spec decisions (§16) are finalized.
