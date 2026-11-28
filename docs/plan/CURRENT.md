# CURRENT — Aktif Çalışma Notu

**Oturum:** S-0002
**Tarih:** 2026-11-28
**Aktif Faz:** P2 (Organizasyon & Sınıf Yönetimi / Organization & Classes)
**Tamamlanan Fazlar:**
- P0: Temel (14/14 görev) — `phase-P0-done`
- P1: Kimlik & Güvenlik (23/23 görev) — `phase-P1-done`
**Tamamlanan Görev Sayısı:** 37 / 156
**Sıradaki Görev:** T-0038 (Sınıf tablosu / classes + migration)

---

## 1. P1 (Kimlik & Güvenlik) Kapanış Özeti
- `T-0015`: Supabase Auth yapılandırması, e-posta şablonları, callback yönlendiricisi
- `T-0016`: Kullanıcı profil tablosu (`profiles`, `users`, `student_profiles`, `teacher_profiles`)
- `T-0017`: Davetiye-tabanlı kayıt API'si (`POST /api/auth/register`)
- `T-0018`: Kayıt formu UI + Zod validasyonu (`/register`)
- `T-0019`: Login API + UI (`/login`)
- `T-0020`: E-posta doğrulama akışı (`/auth/verify-email`)
- `T-0021`: Şifre sıfırlama akışı (`/auth/forgot-password`, `/auth/reset-password`)
- `T-0022`: TOTP 2FA kayıt ve doğrulama API'leri ve MFA UI (`/auth/mfa`)
- `T-0023`: 2FA yedek kurtarma kodları üretme, indirme, doğrulama API ve UI
- `T-0024`: 2FA zorunluluk yönetimi (öğretmen/admin politikası ve zorunlu kurulum ekranı)
- `T-0025`: Refresh token rotasyonu ve token yeniden kullanım (reuse) tespiti
- `T-0026`: Cihaz yönetimi, aktif oturumlar listesi ve uzaktan oturum kapatma (`/settings/sessions`)
- `T-0027`: Rol enum tanımı, DB PostgreSQL RLS yardımcı fonksiyonları ve RBAC API'leri
- `T-0028`: PostgreSQL RLS politikaları (users, profiles, user_roles, auth_sessions, invitations, system_settings)
- `T-0029`: Next.js middleware route guard (auth, RBAC ve MFA erişim kontrolleri)
- `T-0030`: Scope filtresi (`teacher_students` görünümü, erişim kontrolleri)
- `T-0031`: Audit log tablosu (append-only), silinemezlik trigger'ı ve RLS politikaları
- `T-0032`: Audit log kayıt servisi, stored procedure ve SuperAdmin denetim API'si
- `T-0033`: Activity event tipleri, telemetri kayıt tablosu, servisi ve API route'u
- `T-0034`: Davetiye token tablosu ve güvenli oluşturma / listeleme API'si
- `T-0035`: Davetiye doğrulama, kabul akışı ve sınıfa/gruba otomatik kayıt
- `T-0036`: Öğretmen davetiye yönetim UI sayfası (`/teacher/invitations`)
- `T-0037`: P1 faz kapanış: tam prod build, ESLint, TypeScript ve plan lint temiz!

Kullanıcı talimatı doğrultusunda tamamlanan görev plan dosyaları (`T-0015.md` .. `T-0037.md`) silindi.

## 2. Sıradaki Adım (P2: Organizasyon)
- `T-0038`: Sınıf tablosu (`classes`) + migration
