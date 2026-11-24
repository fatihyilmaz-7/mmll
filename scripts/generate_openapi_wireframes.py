import os

DOCS_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab/docs"

# 1. openapi.yaml
openapi_content = """openapi: 3.1.0
info:
  title: LangRoom English Learning Platform API
  description: >
    Production-ready REST & WebSocket API specification for LangRoom mobile-first English platform.
    Complies with Master Prompt specifications (§14 API Design, §4 Security, §5 Data Model).
    All error responses follow RFC 7807 (Problem Details for HTTP APIs).
  version: 1.0.0
servers:
  - url: https://api.langroom.app/v1
    description: Production API
  - url: http://localhost:3000/api
    description: Local Development API

paths:
  # ==========================================
  # AUTHENTICATION (§4.1)
  # ==========================================
  /auth/register:
    post:
      summary: Register via invitation token
      description: Validates invite token, creates student/teacher account, sets initial credentials.
      tags: [Auth]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [token, email, password, displayName, locale]
              properties:
                token: { type: string, description: "Invitation code/hash" }
                email: { type: string, format: email }
                password: { type: string, minLength: 10, description: "Argon2id checked against HIBP" }
                displayName: { type: string, minLength: 2, maxLength: 50 }
                locale: { type: string, enum: [tr, en], default: tr }
      responses:
        '201':
          description: Registration initiated, verification email dispatched
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthResponse'
        '400': { $ref: '#/components/responses/400BadRequest' }
        '409': { $ref: '#/components/responses/409Conflict' }
        '429': { $ref: '#/components/responses/429TooManyRequests' }

  /auth/login:
    post:
      summary: Authenticate user
      description: Validates credentials, issues short-lived JWT (15m) + rotating httpOnly refresh token cookie.
      tags: [Auth]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [email, password]
              properties:
                email: { type: string, format: email }
                password: { type: string }
      responses:
        '200':
          description: Authenticated successfully or 2FA required
          content:
            application/json:
              schema:
                oneOf:
                  - $ref: '#/components/schemas/AuthSuccess'
                  - $ref: '#/components/schemas/MfaChallenge'
        '401': { $ref: '#/components/responses/401Unauthorized' }
        '429': { $ref: '#/components/responses/429TooManyRequests' }

  /auth/refresh:
    post:
      summary: Rotate refresh token
      description: Validates refresh token cookie, checks for reuse attacks, issues new token pair.
      tags: [Auth]
      responses:
        '200':
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AuthSuccess'
        '401': { $ref: '#/components/responses/401Unauthorized' }

  /auth/logout:
    post:
      summary: Terminate session
      tags: [Auth]
      security: [{ bearerAuth: [] }]
      responses:
        '204': { description: Session revoked successfully }

  /auth/mfa/verify:
    post:
      summary: Verify TOTP / 2FA Challenge
      tags: [Auth]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [challengeToken, code]
              properties:
                challengeToken: { type: string }
                code: { type: string, example: "123456" }
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/AuthSuccess' }
        '401': { $ref: '#/components/responses/401Unauthorized' }

  # ==========================================
  # CLASSES & GROUPS (§6)
  # ==========================================
  /classes:
    get:
      summary: List classes
      description: Returns classes filtered by user scope (Teacher sees assigned, Student sees enrolled).
      tags: [Classes]
      security: [{ bearerAuth: [] }]
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/Class' }
    post:
      summary: Create class
      tags: [Classes]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [name, level]
              properties:
                name: { type: string }
                level: { type: string, enum: [A1, A2, B1, B2, C1, C2] }
                description: { type: string }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Class' }

  # ==========================================
  # EVENTS (§6.3)
  # ==========================================
  /events:
    get:
      summary: List accessible events
      tags: [Events]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: status
          in: query
          schema: { type: string, enum: [upcoming, live, past] }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/Event' }
    post:
      summary: Create event (Multi-step wizard)
      tags: [Events]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/CreateEventInput' }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Event' }

  /events/{id}/join:
    post:
      summary: Join an active event
      tags: [Events]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  redirectUrl: { type: string }
                  linkKind: { type: string }

  # ==========================================
  # LESSON CALLS (§7)
  # ==========================================
  /lesson-calls:
    post:
      summary: Initiate live lesson call to students
      tags: [LessonCalls]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [eventId]
              properties:
                eventId: { type: string, format: uuid }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/LessonCall' }
        '429': { $ref: '#/components/responses/429TooManyRequests' }

  /lesson-calls/{id}/answer:
    post:
      summary: Student answers lesson call
      tags: [LessonCalls]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  eventUrl: { type: string }

  /lesson-calls/{id}/decline:
    post:
      summary: Student declines lesson call
      tags: [LessonCalls]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '204': { description: Declined recorded }

  # ==========================================
  # SPEAKING CLUB (§8)
  # ==========================================
  /speaking-rooms:
    get:
      summary: List speaking rooms
      tags: [SpeakingRooms]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: sort
          in: query
          schema: { type: string, default: "active" }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/SpeakingRoom' }
    post:
      summary: Open new speaking room
      tags: [SpeakingRooms]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [title, topicText, level, capacity]
              properties:
                title: { type: string }
                topicText: { type: string }
                level: { type: string }
                capacity: { type: integer, default: 50 }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/SpeakingRoom' }

  /speaking-rooms/{id}/token:
    post:
      summary: Generate LiveKit WebRTC Access Token
      description: Generates an anonymous pseudonym for student listeners or verified identity for teachers.
      tags: [SpeakingRooms]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  token: { type: string }
                  livekitServerUrl: { type: string }
                  alias: { type: string, example: "Purple Fox" }
                  role: { type: string, enum: [teacher, student] }

  /speaking-rooms/{id}/report:
    post:
      summary: Report spam or inappropriate behavior in voice room
      tags: [SpeakingRooms]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [reportedAlias, reason]
              properties:
                reportedAlias: { type: string }
                reason: { type: string, enum: [spam, abusive, noise, inappropriate, other] }
      responses:
        '201':
          description: Report recorded; auto-mute evaluated; recording triggered if applicable.

  # ==========================================
  # GAME SPACE (§9.5)
  # ==========================================
  /games:
    get:
      summary: Get game catalog
      tags: [Games]
      security: [{ bearerAuth: [] }]
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/Game' }

  /games/{id}/sessions:
    post:
      summary: Start game session
      tags: [Games]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/GameSession' }

  /game-sessions/{id}/attempts:
    post:
      summary: Record single game attempt (question answer)
      tags: [Games]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [topicId, itemRef, questionType, isCorrect, responseTimeMs, userAnswer, correctAnswer]
              properties:
                topicId: { type: string, format: uuid }
                itemRef: { type: string }
                questionType: { type: string }
                isCorrect: { type: boolean }
                responseTimeMs: { type: integer }
                userAnswer: { type: string }
                correctAnswer: { type: string }
      responses:
        '201': { description: Attempt saved }

  /game-sessions/{id}/finish:
    post:
      summary: Conclude game session
      tags: [Games]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [score, maxScore, durationSeconds]
              properties:
                score: { type: integer }
                maxScore: { type: integer }
                durationSeconds: { type: integer }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  sessionSummary: { $ref: '#/components/schemas/GameSession' }
                  topicBreakdown:
                    type: array
                    items:
                      type: object
                      properties:
                        topicName: { type: string }
                        correct: { type: integer }
                        total: { type: integer }
                        percentage: { type: number }

  # ==========================================
  # STATS & ANALYTICS (§12)
  # ==========================================
  /me/stats/overview:
    get:
      summary: Student personal performance metrics
      tags: [Analytics]
      security: [{ bearerAuth: [] }]
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/StudentStats' }

  /students/{id}/stats:
    get:
      summary: Get student metrics for teacher (scope-governed)
      tags: [Analytics]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/StudentStats' }
        '403': { $ref: '#/components/responses/403Forbidden' }

  # ==========================================
  # CONVERSATIONS & CHAT (§9.6)
  # ==========================================
  /conversations:
    get:
      summary: List user conversations
      tags: [Chat]
      security: [{ bearerAuth: [] }]
      responses:
        '200':
          content:
            application/json:
              schema:
                type: array
                items: { $ref: '#/components/schemas/Conversation' }

  /conversations/{id}/messages:
    get:
      summary: Get messages in conversation (Cursor pagination)
      tags: [Chat]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
        - name: cursor
          in: query
          schema: { type: string }
        - name: limit
          in: query
          schema: { type: integer, default: 30 }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  items:
                    type: array
                    items: { $ref: '#/components/schemas/Message' }
                  nextCursor: { type: string }
    post:
      summary: Post message
      tags: [Chat]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [kind, body]
              properties:
                kind: { type: string, enum: [TEXT, PDF, CALL_INVITE] }
                body: { type: string, maxLength: 1000 }
                fileId: { type: string, format: uuid }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Message' }

  # ==========================================
  # FILES & UPLOAD (§4.2)
  # ==========================================
  /files:
    post:
      summary: Upload file (PDF / Avatar)
      tags: [Files]
      security: [{ bearerAuth: [] }]
      requestBody:
        required: true
        content:
          multipart/form-data:
            schema:
              type: object
              required: [file, kind]
              properties:
                kind: { type: string, enum: [PDF, AVATAR] }
                file: { type: string, format: binary }
      responses:
        '201':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/File' }

  # ==========================================
  # SUPERADMIN ENDPOINTS (§11)
  # ==========================================
  /admin/dashboard/kpis:
    get:
      summary: Get live dashboard KPI numbers
      tags: [Admin]
      security: [{ bearerAuth: [] }]
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  onlineUsers: { type: integer }
                  activeSpeakingRooms: { type: integer }
                  todayGameSessions: { type: integer }
                  openSpamReports: { type: integer }
                  avgSessionSeconds: { type: integer }

  /admin/users:
    get:
      summary: List users with filters and pagination
      tags: [Admin]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: role
          in: query
          schema: { type: string }
        - name: status
          in: query
          schema: { type: string }
        - name: search
          in: query
          schema: { type: string }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                properties:
                  users:
                    type: array
                    items: { $ref: '#/components/schemas/AdminUser' }

  /admin/teachers/{id}/permissions:
    patch:
      summary: Update teacher permission profile flags
      tags: [Admin]
      security: [{ bearerAuth: [] }]
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, format: uuid }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                permissionProfileId: { type: string, format: uuid }
                customPermissions: { type: object }
      responses:
        '200': { description: Permissions updated and logged to audit }

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT

  schemas:
    AuthResponse:
      type: object
      properties:
        userId: { type: string, format: uuid }
        message: { type: string }
    AuthSuccess:
      type: object
      properties:
        accessToken: { type: string }
        expiresIn: { type: integer, example: 900 }
        user: { $ref: '#/components/schemas/User' }
    MfaChallenge:
      type: object
      properties:
        mfaRequired: { type: boolean, example: true }
        challengeToken: { type: string }
    User:
      type: object
      properties:
        id: { type: string, format: uuid }
        email: { type: string }
        displayName: { type: string }
        avatarUrl: { type: string }
        roles: { type: array, items: { type: string } }
    Class:
      type: object
      properties:
        id: { type: string, format: uuid }
        name: { type: string }
        level: { type: string }
        studentCount: { type: integer }
    Event:
      type: object
      properties:
        id: { type: string, format: uuid }
        title: { type: string }
        topicType: { type: string, enum: [GAME, FILM, SPEAKING_CLUB, LESSON] }
        linkKind: { type: string, enum: [INTERNAL_GAME, SPEAKING_ROOM, GOOGLE_MEET] }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [draft, scheduled, live, ended, cancelled] }
        coverImageUrl: { type: string }
    CreateEventInput:
      type: object
      required: [title, topicType, linkKind, linkTarget, startsAt, audience]
      properties:
        title: { type: string }
        topicType: { type: string, enum: [GAME, FILM, SPEAKING_CLUB, LESSON] }
        linkKind: { type: string, enum: [INTERNAL_GAME, SPEAKING_ROOM, GOOGLE_MEET] }
        linkTarget: { type: string }
        startsAt: { type: string, format: date-time }
        audience:
          type: object
          properties:
            type: { type: string, enum: [USER, GROUP, CLASS, ALL] }
            targetIds: { type: array, items: { type: string, format: uuid } }
    LessonCall:
      type: object
      properties:
        id: { type: string, format: uuid }
        eventId: { type: string, format: uuid }
        status: { type: string, enum: [ringing, active, ended] }
    SpeakingRoom:
      type: object
      properties:
        id: { type: string, format: uuid }
        title: { type: string }
        topicText: { type: string }
        participantCount: { type: integer }
        status: { type: string, enum: [open, closed] }
    Game:
      type: object
      properties:
        id: { type: string, format: uuid }
        slug: { type: string }
        name: { type: string }
        category: { type: string }
        cefrRange: { type: string }
    GameSession:
      type: object
      properties:
        id: { type: string, format: uuid }
        gameId: { type: string, format: uuid }
        score: { type: integer }
        maxScore: { type: integer }
    StudentStats:
      type: object
      properties:
        totalSpeakingSeconds: { type: integer }
        totalGameSeconds: { type: integer }
        streakDays: { type: integer }
        topicAverages:
          type: array
          items:
            type: object
            properties:
              topicName: { type: string }
              correctPercentage: { type: number }
    Conversation:
      type: object
      properties:
        id: { type: string, format: uuid }
        type: { type: string }
        lastMessage: { type: string }
        unreadCount: { type: integer }
    Message:
      type: object
      properties:
        id: { type: string, format: uuid }
        senderId: { type: string, format: uuid }
        kind: { type: string }
        body: { type: string }
        createdAt: { type: string, format: date-time }
    File:
      type: object
      properties:
        id: { type: string, format: uuid }
        storageKey: { type: string }
        url: { type: string }
    AdminUser:
      type: object
      properties:
        id: { type: string, format: uuid }
        email: { type: string }
        displayName: { type: string }
        status: { type: string }
        roles: { type: array, items: { type: string } }
        lastSeenAt: { type: string, format: date-time }

  responses:
    400BadRequest:
      description: Bad Request (Validation failed)
      content:
        application/problem+json:
          schema:
            type: object
            properties:
              type: { type: string }
              title: { type: string }
              status: { type: integer, example: 400 }
              detail: { type: string }
    401Unauthorized:
      description: Authentication required or invalid token
    403Forbidden:
      description: Permission or scope violation
    409Conflict:
      description: Resource already exists
    429TooManyRequests:
      description: Rate limit exceeded
"""

with open(os.path.join(DOCS_DIR, "openapi.yaml"), "w", encoding="utf-8") as f:
    f.write(openapi_content)
print("Created docs/openapi.yaml")

# 2. UI_WIREFRAMES.md
wireframes_content = """# UI Wireframes & Layout Specification

> **Design Paradigm:** Mobile-First Responsive PWA (360px - 430px base, desktop expansion for SuperAdmin)
> **Spec Reference:** Bölüm 9 (Ekran ve Arayüz Tasarımı), Bölüm 10 (Öğretmen), Bölüm 11 (SuperAdmin)

---

## 1. Student / Teacher Mobile Shell: Fixed Bottom Navbar

```
+-------------------------------------------------------------+
| [Home]       [Events]    [Game Space]   [Contact]   [Profile] |
|   *             o             o             o           o     |
+-------------------------------------------------------------+
```
*Note: Safe-area-inset-bottom padded, active tab highlighted in Indigo `#4F46E5`, unread badges on Contact and Events.*

---

## 2. HOME SCREEN (Student View)

```
+-------------------------------------------------------------+
| Hi, Fatih 👋                                    [🔔] [(Avatar)]|
|-------------------------------------------------------------|
| 🎙 SPEAKING CLUBS (LIVE)                                    |
| +---------------------------------------------------------+ |
| | [● LIVE]  Travel & Culture                  [ 42 👥 ]  | |
| | 👩‍🏫 Ms. Ayşe (Teacher)                                  | |
| +---------------------------------------------------------+ |
| | [● LIVE]  Job Interviews                    [ 31 👥 ]  | |
| | 👨‍🏫 Mr. Can (Teacher)                                   | |
| +---------------------------------------------------------+ |
| | [● LIVE]  Daily Routines & Slang            [ 27 👥 ]  | |
| | 👩‍🏫 Ms. Elif (Teacher)                                  | |
| +---------------------------------------------------------+ |
|   [ See All Speaking Clubs → ]                              |
|-------------------------------------------------------------|
| 📅 UPCOMING EVENT                                           |
| +---------------------------------------------------------+ |
| | [SVG Cover] Business Pitch Workshop - In 2 hours        | |
| +---------------------------------------------------------+ |
| 🔥 Streak: 5 Days  |  🎯 Daily Goal: [=====>   ] 60%        |
| 📈 Weekly Progress: 4.5h active English practice            |
+-------------------------------------------------------------+
| [Home*]      [Events]    [Game Space]   [Contact]   [Profile]|
+-------------------------------------------------------------+
```

---

## 3. SPEAKING CLUB LOBBY SHEET (90% Height Bottom Sheet)

*Opened when clicking any club card or "See All Clubs". Seamless page-like appearance without heavy backdrop.*

```
+=============================================================+
|                      [ === Grabber === ]                    |
| [X Close]              Speaking Rooms                       |
|-------------------------------------------------------------|
| v Room: Travel & Culture                          [42 👥]   |
|   Topic: Sharing backpacking experiences & airport English  |
|   Teachers: Ms. Ayşe, Mr. David                             |
|   Level: B1 - C1                                            |
|   [ 🎧 Join Room as Listener / Speaker ]                    |
|-------------------------------------------------------------|
| > Room: Job Interviews                            [31 👥]   |
|-------------------------------------------------------------|
| > Room: Daily Routines & Slang                    [27 👥]   |
|-------------------------------------------------------------|
| > Room: Tech & AI Debates                         [18 👥]   |
|                                                             |
|                                                             |
|                  +---------------------+                    |
|                  |  🎙 MicFAB [Muted]  |   <- Centered Mic  |
|                  +---------------------+      Over Nav      |
+=============================================================+
```

---

## 4. IN-ROOM SPEAKING VIEW (Inside Speaking Room)

*Student sees ONLY teachers and topic. Other students remain anonymous.*

```
+=============================================================+
|                      [ === Grabber === ]                    |
| [<- Back to Lobby]    Travel & Culture                      |
| Level: B1-C1  |  Active Listeners: 42                       |
|-------------------------------------------------------------|
| TEACHERS IN ROOM:                                           |
| [Avatar] Ms. Ayşe 👩‍🏫 [🎙 Speaking...]                        |
| [Avatar] Mr. David 👨‍🏫 [🔇 Muted]                             |
|-------------------------------------------------------------|
| ACTIVE PARTICIPANTS (ANONYMOUS):                            |
| * Student 7 (Purple Fox) [🎙 Speaking]         [ 🚩 Report ] |
| * Student 12 (Golden Eagle) [🔇]               [ 🚩 Report ] |
| * Student 3 (Silver Wolf)  [🔇]               [ 🚩 Report ] |
|                                                             |
| [ Leave Room ]                                              |
|                  +---------------------+                    |
|                  |  🎙 MicFAB [LIVE]   |                    |
|                  +---------------------+                    |
+=============================================================+
```

---

## 5. EVENTS SCREEN (Accordion List with Assignments)

```
+-------------------------------------------------------------+
| Events                                          [Filter v]  |
| [All]  [Live Now (1)]  [Upcoming (3)]  [Past]               |
|-------------------------------------------------------------|
| v [SVG: Game Cover] Friday Vocabulary Battle  [● LIVE]      |
|   Time: Today, 19:00 - 20:00 (Starts in 10 mins)            |
|   Host: Mr. Can  |  Audience: Class 10-A, 10-B              |
|   Description: Live speed matching game on phrasal verbs.   |
|   📁 Assignments & PDFs:                                    |
|      📄 Pre-game_Phrasal_Verbs.pdf (2.1 MB) [Download]     |
|   [ 🎮 Enter Game Arena Now ]                               |
|-------------------------------------------------------------|
| > [SVG: Film Cover] Movie Night: Inception Analysis         |
|   Time: Tomorrow, 20:30                                     |
|-------------------------------------------------------------|
| > [SVG: Speaking Cover] Fluency Workshop: Accent Training   |
|   Time: Saturday, 14:00                                     |
+-------------------------------------------------------------+
| [Home]       [Events*]   [Game Space]   [Contact]   [Profile]|
+-------------------------------------------------------------+
```

---

## 6. GAME SPACE SCREEN

```
+-------------------------------------------------------------+
| Game Space                      [My Stats 📊] [Rankings 🏆] |
| Categories: [All] [Vocabulary] [Grammar] [Spelling] [Battle]|
|-------------------------------------------------------------|
| +-------------------------+     +-------------------------+ |
| | 🔤 Word Match          |     | ⚔️ Quiz Battle 1v1      | |
| | Solo / Casual           |     | Competitive             | |
| | CEFR: A1 - B2           |     | Realtime Matchmaking    | |
| | [ Play Now ]            |     | [ Find Match ]          | |
| +-------------------------+     +-------------------------+ |
| +-------------------------+     +-------------------------+ |
| | 🧩 Sentence Builder     |     | 🎧 Listening Challenge  | |
| | Grammar Focus           |     | Audio Speed Test        | |
| | CEFR: B1 - C1           |     | CEFR: B2 - C2           | |
| | [ Play Now ]            |     | [ Play Now ]            | |
| +-------------------------+     +-------------------------+ |
+-------------------------------------------------------------+
| [Home]       [Events]    [Game Space*]  [Contact]   [Profile]|
+-------------------------------------------------------------+
```

### Game-End Summary Screen:
```
+-------------------------------------------------------------+
| GAME COMPLETED! 🏆                                         |
| Score: 850 pts  |  Time: 2m 14s  |  Result: VICTORY         |
|-------------------------------------------------------------|
| Topic Performance:                                          |
| Simple Past:    [=========> ]  9/10 (90%) - Mastered        |
| Phrasal Verbs:  [====>      ]  4/10 (40%) - Needs Practice  |
|-------------------------------------------------------------|
| 💡 Recommendation: Practice Phrasal Verbs Deck             |
| [ Play Again ]                    [ Return to Game Space ]  |
+-------------------------------------------------------------+
```

---

## 7. CONTACT / CHAT SCREEN (WhatsApp Style)

### Chat List:
```
+-------------------------------------------------------------+
| Messages                                         [Search 🔍] |
| [ Teachers (3) ]             [ Groups & Classes (4) ]       |
|-------------------------------------------------------------|
| [Avatar] Ms. Ayşe (Teacher)                         14:22   |
|          "Please review the attached PDF before class"  [2] |
|-------------------------------------------------------------|
| [Avatar] 10-A English Class Group                   11:05   |
|          Mr. Can: "📞 Lesson Call started"                  |
|-------------------------------------------------------------|
| [Avatar] Mr. David (Teacher)                        Yesterday|
|          "Great speaking performance yesterday!"            |
+-------------------------------------------------------------+
| [Home]       [Events]    [Game Space]   [Contact*]  [Profile]|
+-------------------------------------------------------------+
```

### Chat Detail (Student with Teacher):
```
+-------------------------------------------------------------+
| [<-] [Avatar] Ms. Ayşe (Teacher)                  [Online]  |
|-------------------------------------------------------------|
|                          Yesterday                          |
| [Teacher] Hello Fatih, here is your homework PDF:           |
| +---------------------------------------------------------+ |
| | 📄 Irregular_Verbs_Practice.pdf                         | |
| | 1.4 MB - 4 pages                        [ Open / View ] | |
| +---------------------------------------------------------+ |
|                                             16:45 ✓✓        |
|                                                             |
|                             [Student] Thank you teacher!    |
|                                       I am studying it now. |
|                                             17:02 ✓✓        |
|                                                             |
|                             Today                           |
| [Teacher]                                                   |
| +---------------------------------------------------------+ |
| | 📞 LESSON CALL: Travel Workshop Live                    | |
| | Teacher started live session.                           | |
| | [ 👉 CLICK TO JOIN EVENT NOW ]                          | |
| +---------------------------------------------------------+ |
|                                             14:20 ✓✓        |
|-------------------------------------------------------------|
| [Type a message... (Text only)]                     [Send >]|
+-------------------------------------------------------------+
```

---

## 8. FULL-SCREEN LESSON CALL RINGING SCREEN

```
+=============================================================+
|                                                             |
|                         🔔                                  |
|                                                             |
|               INCOMING LESSON CALL                          |
|                                                             |
|             Ms. Ayşe is calling you                         |
|            Event: Travel & Culture Live                     |
|                                                             |
|                   (( Vibration ))                           |
|                   (( Ring Tone ))                           |
|                                                             |
|                                                             |
|        +-------------------+     +-------------------+      |
|        |    [X DECLINE]    |     |    [✓ JOIN NOW]   |      |
|        +-------------------+     +-------------------+      |
|                                                             |
+=============================================================+
```

---

## 9. SUPERADMIN DESKTOP DASHBOARD (§11)

```
+----------------------------------------------------------------------------------------------------+
| LangRoom SuperAdmin  |  Users: 540  |  Online: 62  |  Active Clubs: 4  |  Audit Log: OK  | [Admin v]|
+----------------------------------------------------------------------------------------------------+
| SIDEBAR         | MAIN DASHBOARD VIEW                                                             |
|                 |                                                                                 |
| > Dashboard     | +---------------+ +---------------+ +---------------+ +---------------+         |
|   Users         | | Active CCU    | | Speaking Rooms| | Today's Quizzes| | Open Spam Rep |         |
|   Classes/Groups| | 62 Online     | | 4 Active Rooms| | 248 Completed | | 1 Pending Rev |         |
|   Events        | +---------------+ +---------------+ +---------------+ +---------------+         |
|   Speaking Rooms|                                                                                 |
|   Game Analytics| [ Hourly Activity Heatmap - ECharts ]       [ Daily Active Users (DAU) Trend ]   |
|   Reports (Spam)| |    00:00 - 06:00: Light                   |  Mon: 410                          |
|   Audit Logs    | |    12:00 - 18:00: Peak Activity           |  Tue: 485                          |
|   Permissions   | |    18:00 - 23:00: Heavy Speaking Club     |  Wed: 520 (Today)                  |
|   Content & CMS |                                                                                 |
|   Settings      | LIVE ACTIVITY FEED (WebSocket)                                                  |
|                 | 14:32 - Student Fatih Y. joined Speaking Club 'Travel & Culture'                |
|                 | 14:31 - Teacher Ms. Ayşe initiated Lesson Call for Class 10-A                   |
|                 | 14:29 - Student Can D. finished Simple Past quiz: 9/10 (90%)                    |
+----------------------------------------------------------------------------------------------------+
```
"""

with open(os.path.join(DOCS_DIR, "UI_WIREFRAMES.md"), "w", encoding="utf-8") as f:
    f.write(wireframes_content)
print("Created docs/UI_WIREFRAMES.md")
