# CURRENT — Aktif Çalışma Notu

**Oturum:** S-0003
**Tarih:** 2026-11-29
**Aktif Faz:** P3 (Mesajlaşma / Messaging)
**Tamamlanan Fazlar:**
- P0: Temel (14/14 görev)
- P1: Kimlik & Güvenlik (23/23 görev)
- P2: Organizasyon (15/15 görev)
**Tamamlanan Görev Sayısı:** 52 / 156
**Sıradaki Görev:** T-0054 (Konuşma `conversations` tablosu + tipler)

---

## 1. P2 (Organizasyon) Kapanış Özeti

### E-CLASS
- `T-0038`: `classes` tablosu hardening — CEFR/durum/isim kısıtları, indeksler, `updated_at` trigger'ı, recursion-safe RLS, `invitations.class_id` FK (`20261129_012`)
- `T-0039`: Sınıf CRUD API — kapsam duyarlı liste/detay/oluştur/güncelle/sil, Zod, audit (`CLASS_*`)
- `T-0040`: `class_teachers` / `class_students` RLS + üyelik API'si (öğrenci soft leave, öğretmen atama yalnızca SUPER_ADMIN)
- `T-0041`: Öğretmen sınıf UI — `/teacher/classes`, `/teacher/classes/[id]`

### E-GROUP
- `T-0043`: `groups` tablosu hardening + RLS + `invitations.group_id` FK (`20261129_014`)
- `T-0044`: Grup CRUD + üyelik API'si (soft leave)
- `T-0045`: `group_members` RLS + `role_in_group`, `docs/PERMISSIONS.md` §6 scope matrisi
- `T-0046`: Grup UI — `/teacher/groups`, `/teacher/groups/[id]`

### E-PERM
- `T-0047`: 15 anahtarlı tam izin matrisi + Junior/Standard/Lead şablonları (`20261129_016`), `src/lib/permissions/types.ts`
- `T-0048`: Atama/kontrol API'si (`/api/admin/permission-profiles`, `/api/admin/teachers/[id]/permissions`, `/api/me/permissions`), gruplarda `can_create_groups` + `max_group_size` zorunluluğu
- `T-0049`: İzin profili UI — `/admin/permissions` (şablon atama + özel matris editörü)

### E-ADMIN-USER
- `T-0050`: `GET /api/admin/users` (rol/durum/arama/sayfalama)
- `T-0051`: `/admin/users` tablo UI'sı (çoklu seçim + toplu işlemler)
- `T-0052`: `POST /api/admin/users/bulk` (rol ata/kaldır, askıya al/aktifleştir)

### Kapanış
- `T-0053`: `scripts/verify-rls.mjs` (50 kontrol, 0 hata) + `npm run verify:rls`, `docs/ORGANIZATION_VERIFICATION.md`, tam build/lint/typecheck/plan-lint

## 2. Plan Onarımları
- **B-006 (🟢):** `T-0042` (sınıf konuşma kanalı) mesajlaşma tablolarına bağımlı olduğu için **P3 / E-CHAT** kapsamına taşındı; bağımlılıkları `T-0040, T-0054, T-0055`.
- PLAN panosu P1/P2 sayaçları gerçek durumla hizalandı.

## 3. Kalite Durumu
- `npm run plan:lint`: ✅ temiz
- `npm run typecheck`: ✅ 0 hata
- `npm run lint`: ✅ 0 uyarı
- `npm run build`: ✅ production build (yeni route'lar dahil)
- `npm run verify:rls`: ✅ 50/50 kontrol

## 4. Sıradaki Adım (P3: Mesajlaşma)
1. `T-0054`: `conversations` + `conversation_members` tabloları, tipler (DIRECT/GROUP/CLASS/EVENT)
2. `T-0055`: `messages` tablosu + RLS
3. `T-0056`: Mesaj CRUD API
4. Ardından `T-0042` (sınıf konuşma kanalı) bu temel üzerinde ele alınabilir.

## 5. Açık Engeller
- B-001 (ses kaydı hukuki), B-002 (marka/logo), B-003 (kayıt modeli onayı), B-004 (minör politikası), B-005 (native bütçe) — kullanıcı kararı bekliyor.
