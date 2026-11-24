# UI Wireframes & Layout Specification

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
