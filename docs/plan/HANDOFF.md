# HANDOFF — P3 Mesajlaşma: Backend Tamam, UI Sırası

**Tarih:** 2026-11-30
**Tamamlanan Fazlar:** P0, P1, P2
**Aktif Faz:** P3 (Mesajlaşma) — 7/15 görev
**Toplam:** 59/156 görev tamamlandı
**Sıradaki Görevler:** T-0058 (mesajlaşma UI), T-0062 (PDF UI), T-0063 (bildirim tablosu)

---

## 1. Son Durum
1. P2 tamamen kapandı (15/15). P3'te mesajlaşma **backend'i uçtan uca hazır**: şema, RLS, CRUD API, realtime, PDF depolama ve imzalı URL.
2. Kalite kapıları yeşil: `plan:lint`, `typecheck`, `lint`, `build`, `verify:rls` (59/59).
3. `T-0042` (sınıf konuşma kanalı) P3'e taşınarak tamamlandı; P2 kapanışı bundan bağımsız.

## 2. P3 Migration'ları
| Dosya | İçerik |
|---|---|
| `20261130_017_conversations.sql` | conversations + conversation_members + RLS |
| `20261130_018_messages.sql` | messages + soft delete + RLS |
| `20261130_019_realtime_messaging.sql` | realtime publication (messages, conversation_members) |
| `20261130_020_storage_pdf.sql` | documents bucket + files + messages.file_id FK |

## 3. Hazır Modüller
- `src/lib/db/{conversations,messages,files}.ts`
- `src/lib/conversations/{constants,types,validation}.ts`, `src/lib/messages/types.ts`
- `src/lib/realtime/use-conversation-messages.ts` — mesajlaşma ekranının hook'u
- `src/lib/files/*` — PDF sabitleri ve DTO'lar

## 4. Sıradaki İşler
1. **T-0058 (UI):** `/messages` liste + `/messages/[id]` ekranı; hook ve uçlar hazır. Sınıf detayına "Sınıf Kanalı" butonu (`/api/classes/[id]/conversation` → `/messages/[id]`).
2. **T-0062 (UI):** PDF yükleme/gönderme + dosya listesi (`/api/files` hazır).
3. **T-0063 (backend):** bildirim tablosu + oluşturma servisi — hemen alınabilir.

## 5. Dikkat / Blokaj Notları
- **Paralel UI değişiklikleri:** `page.tsx`, `layout/*`, `i18n.ts`, `messages/*.json`, `components/chat/` bu oturumda başka bir çalışma tarafından değiştirildi. UI görevlerine başlamadan önce sahibiyle hizalan.
- **`MMLL-2-BASIC/`** ayrı bir git reposu; commit'lere katma, hedefli `git add` kullan.
- Docker/Postgres yok → migration'lar statik doğrulandı; yerel stack'te canlı RLS testleri tekrarlanmalı.
- Birim test altyapısı (Vitest/Jest) hâlâ yok.

## 6. Kalite Komutları
```bash
npm run plan:lint && npm run typecheck && npm run lint && npm run verify:rls && npm run build
```
