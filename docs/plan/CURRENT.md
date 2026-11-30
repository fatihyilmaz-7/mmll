# CURRENT — Aktif Çalışma Notu

**Oturum:** S-0004
**Tarih:** 2026-11-30
**Aktif Faz:** P3 (Mesajlaşma / Messaging) — 7/15 görev
**Tamamlanan Fazlar:** P0 (14/14), P1 (23/23), P2 (15/15)
**Tamamlanan Görev Sayısı:** 59 / 156
**Sıradaki Görev Adayları:** T-0058 (mesajlaşma UI), T-0062 (PDF UI), T-0063 (bildirim tablosu)

---

## 1. P3'te Bu Oturumda Tamamlananlar

| Görev | İçerik |
|---|---|
| T-0054 | `conversations` + `conversation_members`, tekil `(type, ref_id)` kanal, RLS (`20261130_017`) |
| T-0055 | `messages` tablosu, soft delete, üye bazlı RLS, `last_read_message_id` FK (`20261130_018`) |
| T-0056 | Mesaj CRUD API + konuşma servisleri (DM/kanal, imleçli listeleme, okuma imi) |
| T-0042 | Sınıf konuşma kanalı API (`/api/classes/[id]/conversation`, idempotent + üye senkronu) |
| T-0057 | Realtime publication + `useConversationMessages` hook'u, `MESSAGE_SENT`/`CONVERSATION_OPENED` telemetrisi |
| T-0060 | Private `documents` bucket + `files` tablosu + `messages.file_id` FK |
| T-0061 | PDF yükleme API + 60 sn imzalı indirme URL'si (yetki + av_scan kontrolü) |

## 2. Kullanılabilir Yeni Uçlar
- `GET/POST /api/conversations`, `GET /api/conversations/[id]`
- `GET/POST /api/conversations/[id]/messages`, `POST /api/conversations/[id]/read`
- `PATCH/DELETE /api/messages/[id]`
- `GET/POST /api/classes/[id]/conversation`
- `GET/POST /api/files`, `GET /api/files/[id]/url`

## 3. Kalite Durumu
- `plan:lint` ✅ · `typecheck` ✅ · `lint` ✅ · `build` ✅ · `verify:rls` ✅ (59/59)

## 4. Önemli Notlar
- **Paralel UI çalışması:** Bu oturum sırasında dizinde benden bağımsız değişiklikler oluştu
  (`src/app/page.tsx`, `src/components/layout/*`, `src/lib/i18n.ts`, `src/messages/*.json`,
  `src/components/chat/incoming-call-modal.tsx`, `package.json`). Çakışmamak için bu
  dosyalara **dokunulmadı**; P3'te yalnızca backend + yeni modüller geliştirildi.
  T-0058/T-0062/T-0066 gibi UI görevlerine başlamadan önce bu çalışmanın sahibiyle hizalanmak gerekir.
- **`MMLL-2-BASIC/`**: Kök dizine eklenmiş ayrı bir git reposu (bu oturumda oluşturulmadı).
  Commit'lere dahil edilmiyor; `git add -A` yerine hedefli stage kullanılıyor.
- RLS/migration doğrulaması Docker/Postgres olmadığı için statik (`verify:rls`).

## 5. Sıradaki Adım
1. UI hizalanması sonrası `T-0058` (mesajlaşma ekranı; `useConversationMessages` hook'u hazır)
2. `T-0062` (PDF gönderme UI + dosya yönetimi; `/api/files` hazır)
3. `T-0063` (bildirim tablosu + oluşturma servisi) — backend, hemen alınabilir
4. Sınıf detayına "Sınıf Kanalı" butonu (`/api/classes/[id]/conversation` hazır)
