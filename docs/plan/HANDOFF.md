# HANDOFF — S-0002 → S-0003

**Tarih:** 2026-11-24
**Faz:** P1 (Kimlik & Güvenlik / Identity & Security) — devam ediyor (3/22)
**Aktif Görev:** Bekliyor (Sıradaki: T-0018)

---

## 1. Son Durum (Özet)

1. P0 fazı (Temel) 14/14 tamamlandı, tag `phase-P0-done` oluşturuldu.
2. P1 fazına geçildi: T-0015, T-0016, T-0017 tamamlandı ve commitlendi (P1 = 3/22).
3. Kod tabanı: Next.js 14 App Router, TypeScript, Tailwind CSS, Supabase SSR/admin/middleware, i18n (TR/EN), TanStack Query, Zustand, UI bileşen seti ve Storybook vitrini hazırlandı.
4. `npm run plan:lint` temiz, `npm run typecheck` temiz.
5. `supabase/config.toml`: `enable_signup = false` (kayıt yalnızca davet ile), `enable_confirmations = true`, invite şablonu mevcut.

## 2. Bu Oturumda Bitenler

- `T-0015`: Supabase Auth yapılandırması (zaten commitlenmişti 732673a), görev dosyası `docs/plan/tasks/T-0015.md` temizlendi.
- `T-0016`: Kullanıcı profil tablosu (profiles) + DB migration — commitlendi (`f331fc8`).
  - `supabase/migrations/20261124_001_identity_profiles.sql`: users, profiles view, user_roles (STUDENT/TEACHER/SUPER_ADMIN), student_profiles, teacher_permission_profiles + Junior/Standard/Lead seed, teacher_profiles, updated_at trigger, on_auth_user_created auth trigger.
  - `src/lib/db/profiles.ts`: getUserProfile, updateUserProfile, updateLastSeen, softDeleteUser.
  - `src/types/database.types.ts`: veritabani tipleri güncellendi.
- `T-0017`: Davetiye-tabanlı kayıt API — commitlendi (`1d3b188`).
  - `supabase/migrations/20261124_002_invitations.sql`: invitations tablosu (token_hash, role, class_id, group_id, created_by, expires_at, used_at).
  - `src/lib/auth/token.ts`: SHA-256 token hash/üretim/dogrulama yardımcıları.
  - `src/app/api/auth/register/route.ts`: POST /api/auth/register (token doğrulama, admin.createUser, users/user_roles/student_profiles/teacher_profiles insert, davetiye kullanım işareti, 201/400/403/422 yanıtları).
  - `src/types/database.types.ts`: invitations tablosu tipi eklendi.
  - `src/lib/db/profiles.ts`: createAdminSupabaseClient → createAdminClient düzeltmesi.

## 3. Yarım Kalan İş

- `T-0018`: Kayıt formu UI + validasyon (henüz başlanmadı, depends_on: T-0017).
- `T-0019`: Login API + UI.
- Test runner henüz kurulmadı (P1 kapanış `T-0037` kapsamında yapılacak).

## 4. Sıradaki 3 Adım (Sırayla)

1. `T-0018` görevini `in_progress` yap (`STATE.json` ve `tasks/T-0018.md`).
2. Kayıt formu UI + validasyon yaz (`/register?token=` sayfası, zod validasyonu).
3. `T-0019` (Login API + UI)ye geç.

## 5. Dikkat / Tuzaklar

- `enable_signup = false` olduğunda kayıt yalnızca geçerli bir davetiye token'ı ile mümkün.
- B-003 kayıt modeli (davet tabanlı) ADR-002 ile kabul edilmiş; açık kayıt yok.
- `supabase/migrations/*.sql` dosyaları lokal Supabase'de (`supabase start`) henüz çalıştırılmamış olabilir; migration testi gerekebilir.

## 6. Açık Sorular / Engeller

- `B-001`..`B-005` (BLOCKERS.md) açık; kullanıcı kararını bekliyor (KVKK/GDPR, marka, kayıt modeli, minör kullanıcı, native bütçe). Kodlamayı engellemiyor.

## 7. Çalıştırılacak Komutlar

```bash
npm run plan:lint
npm run typecheck
python3 scripts/plan-lint.py --next
```

## 8. Kalite Kapıları Son Durumu

- `lint`: pass (plan lint)
- `typecheck`: pass
- `unit`: n/a (test runner yok)
- `e2e`: n/a
- `security_scan`: pass
