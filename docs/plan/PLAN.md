# PLAN — İngilizce Eğitim Platformu

> **Teknoloji:** Next.js (App Router) + Supabase + LiveKit + PWA
> **Metot:** Faz bazlı artırımlı geliştirme — her faz kendi kapanış göreviyle sonlanır
> **Toplam:** 11 faz · 44 epik · 156 görev

---

## Pano Tablosu

| Faz | Ad | Durum | Tamamlanan/Toplam | Başlangıç | Bitiş |
|-----|----|-------|-------------------|-----------|-------|
| P0  | Temel (Foundation) | done | 14/14 | - | - |
| P1  | Kimlik & Güvenlik | done | 23/23 | 2026-11-24 | 2026-11-28 |
| P2  | Organizasyon | done | 15/15 | 2026-11-29 | 2026-11-29 |
| P3  | Mesajlaşma | in_progress | 10/15 | 2026-12-01 | - |
| P4  | Event Sistemi | in_progress | 3/12 | 2026-12-01 | - |
| P5  | Speaking Club | todo | 0/15 | - | - |
| P6  | Ders Çağrısı | todo | 0/8 | - | - |
| P7  | Game Space | todo | 0/18 | - | - |
| P8  | Telemetri & Analitik | todo | 0/16 | - | - |
| P9  | Profil & Cila | todo | 0/14 | - | - |
| P10 | Yayın & Sonrası | todo | 0/6 | - | - |

---

## P0 — Temel (Foundation)

### E-INFRA: Mono-repo Kurulumu & Altyapı

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0001 | Mono-repo iskelet yapısı (Next.js + Supabase) | done | P0 | 3h | — |
| T-0002 | ESLint + Prettier + Husky + lint-staged kurulumu | done | P0 | 2h | T-0001 |
| T-0003 | CI/CD pipeline (GitHub Actions) | done | P0 | 3h | T-0001 |
| T-0004 | Docker Compose (Supabase lokal) | done | P0 | 2h | T-0001 |
| T-0005 | Design system token'ları (Tailwind config, renk paleti, tipografi) | done | P0 | 3h | T-0001 |
| T-0006 | Temel UI bileşenleri (Button, Input, Card, Modal, Badge) | done | P0 | 4h | T-0005 |
| T-0007 | Storybook kurulumu ve ilk hikayeler | done | P0 | 2h | T-0006 |
| T-0008 | i18n altyapısı (next-intl, TR+EN iskelet) | done | P0 | 3h | T-0001 |
| T-0009 | Global layout, tema (light/dark), responsive shell | done | P0 | 3h | T-0005, T-0008 |
| T-0010 | Supabase istemci yapılandırması (client/server/admin) | done | P0 | 2h | T-0004 |
| T-0011 | Error boundary, toast, loading skeleton bileşenleri | done | P0 | 2h | T-0006 |
| T-0012 | TanStack Query + Zustand temel store kurulumu | done | P0 | 2h | T-0010 |

### E-DOCS: Dokümantasyon (referans)

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0013 | ERD, API spec ve mimari dokümanların plan entegrasyonu | done | P0 | 2h | T-0001 |

### P0 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0014 | P0 faz kapanış: testler, Storybook, lint, demo | done | P0 | 2h | T-0001..T-0013 |

---

## P1 — Kimlik & Güvenlik (Identity & Security)

### E-AUTH: Kimlik Doğrulama

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0015 | Supabase Auth yapılandırma (providers, redirect URLs, email templates) | todo | P0 | 2h | T-0010 |
| T-0016 | Kullanıcı profil tablosu (profiles) + DB migration | todo | P0 | 2h | T-0015 |
| T-0017 | Davetiye-tabanlı kayıt API (register endpoint) | todo | P0 | 3h | T-0016 |
| T-0018 | Kayıt formu UI + validasyon | todo | P0 | 3h | T-0017, T-0006 |
| T-0019 | Login API + UI | todo | P0 | 3h | T-0015, T-0006 |
| T-0020 | E-posta doğrulama akışı | todo | P0 | 2h | T-0015 |
| T-0021 | Şifre sıfırlama akışı (API + UI) | todo | P0 | 3h | T-0015, T-0006 |

### E-MFA: Çok Faktörlü Kimlik Doğrulama

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0022 | TOTP 2FA kayıt ve doğrulama (Supabase MFA) | todo | P0 | 3h | T-0019 |
| T-0023 | Yedek kodlar oluşturma ve kullanma | todo | P0 | 2h | T-0022 |
| T-0024 | 2FA zorunluluk yönetimi (öğretmen/admin) + UI | todo | P1 | 2h | T-0022 |

### E-SESSION: Oturum Yönetimi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0025 | Refresh token rotasyonu ve yeniden kullanım tespiti | todo | P0 | 3h | T-0019 |
| T-0026 | Cihaz yönetimi (aktif oturumlar listesi, uzaktan çıkış) | todo | P1 | 3h | T-0025 |

### E-RBAC: Rol Tabanlı Erişim Kontrolü

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0027 | Rol enum tanımı (STUDENT/TEACHER/SUPER_ADMIN) + DB | todo | P0 | 2h | T-0016 |
| T-0028 | RLS politikaları — profiles, temel tablolar | todo | P0 | 3h | T-0027 |
| T-0029 | Middleware ve route koruma (auth guard) | todo | P0 | 3h | T-0028 |
| T-0030 | Scope filtresi yardımcı fonksiyonları (class/group/user) | todo | P0 | 2h | T-0028 |

### E-AUDIT: Denetim Günlüğü

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0031 | Audit log tablosu (append-only) + insert trigger | todo | P0 | 3h | T-0027 |
| T-0032 | Audit log kayıt yardımcısı (Edge Function / DB function) | todo | P0 | 2h | T-0031 |
| T-0033 | Temel activity event tipleri tanımı | todo | P1 | 2h | T-0031 |

### E-INVITE: Davetiye Sistemi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0034 | Davetiye token tablosu ve oluşturma API'si | todo | P0 | 3h | T-0027 |
| T-0035 | Davetiye kabul akışı (sınıfa otomatik ekleme) | todo | P0 | 3h | T-0034, T-0017 |
| T-0036 | Davetiye yönetim UI (öğretmen tarafı) | todo | P1 | 2h | T-0034, T-0006 |

### P1 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0037 | P1 faz kapanış: güvenlik checklist, auth testleri, demo | todo | P0 | 3h | T-0015..T-0036 |

---

## P2 — Organizasyon (Organization)

### E-CLASS: Sınıf Yönetimi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0038 | Sınıf tablosu (classes) + migration | done | P0 | 2h | T-0028 |
| T-0039 | Sınıf CRUD API (oluştur/oku/güncelle/sil) | done | P0 | 3h | T-0038 |
| T-0040 | Sınıf-öğretmen ve sınıf-öğrenci ilişki tabloları + RLS | done | P0 | 3h | T-0038, T-0028 |
| T-0041 | Sınıf yönetim UI (öğretmen) | done | P0 | 4h | T-0039, T-0006 |

### E-GROUP: Grup Yönetimi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0043 | Grup tablosu + migration | done | P1 | 2h | T-0038 |
| T-0044 | Grup CRUD API + üyelik yönetimi | done | P1 | 3h | T-0043 |
| T-0045 | Grup scope kuralları ve RLS | done | P1 | 2h | T-0043, T-0028 |
| T-0046 | Grup yönetim UI | done | P1 | 3h | T-0044, T-0006 |

### E-PERM: Öğretmen Yetki Profilleri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0047 | Yetki profil tablosu (permission_profiles) + şablonlar (Junior/Standard/Lead) | done | P0 | 3h | T-0027 |
| T-0048 | Yetki profil atama ve kontrol API'si | done | P0 | 3h | T-0047 |
| T-0049 | Yetki profil yönetim UI (SuperAdmin) | done | P1 | 3h | T-0048, T-0006 |

### E-ADMIN-USER: SuperAdmin Kullanıcı Yönetimi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0050 | Kullanıcı listeleme API (filtreleme, sayfalama, arama) | done | P0 | 3h | T-0028 |
| T-0051 | Kullanıcı tablosu UI (SuperAdmin) | done | P0 | 4h | T-0050, T-0006 |
| T-0052 | Toplu işlemler (bulk ops: rol değiştir, devre dışı bırak) | done | P1 | 3h | T-0050 |

### P2 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0053 | P2 faz kapanış: organizasyon testleri, RLS doğrulama, demo | done | P0 | 2h | T-0038..T-0052 (T-0042 hariç, P3'e taşındı) |

---

## P3 — Mesajlaşma (Messaging)

### E-CHAT: Konuşmalar & Mesajlar

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0054 | Konuşma (conversations) tablosu + tipler (DM/group/class/event) | done | P0 | 3h | T-0040 |
| T-0055 | Mesaj (messages) tablosu + RLS | done | P0 | 3h | T-0054 |
| T-0056 | Mesaj CRUD API (gönder/düzenle/sil/oku) | done | P0 | 3h | T-0055 |
| T-0057 | Supabase Realtime entegrasyonu (mesaj canlı akış) | done | P0 | 3h | T-0056 |
| T-0058 | Mesajlaşma UI (konuşma listesi + mesaj ekranı) | todo | P0 | 4h | T-0057, T-0006 |
| T-0059 | Yeni konuşma başlatma (DM + grup) UI | todo | P1 | 3h | T-0058 |
| T-0042 | Sınıf konuşma kanalı (class conversation) | done | P1 | 3h | T-0040, T-0054, T-0055 |

### E-PDF: PDF Yükleme & Paylaşım

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0060 | Supabase Storage bucket yapılandırması (PDF) | done | P0 | 2h | T-0010 |
| T-0061 | PDF yükleme API (öğretmen) + güvenli URL oluşturma | done | P0 | 3h | T-0060, T-0028 |
| T-0062 | PDF gönderme UI + dosya yönetim ekranı | todo | P1 | 3h | T-0061, T-0058 |

### E-NOTIF: Bildirim Sistemi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0063 | Bildirim tablosu + oluşturma servisi | done | P0 | 3h | T-0027 |
| T-0064 | Web Push (VAPID) entegrasyonu + service worker | done | P0 | 3h | T-0063 |
| T-0065 | Bildirim tercih yönetimi (kullanıcı bazlı) | done | P1 | 2h | T-0063 |
| T-0066 | Bildirim UI (çan ikonu, dropdown, okundu işareti) | todo | P1 | 3h | T-0063, T-0006 |

### P3 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0067 | P3 faz kapanış: mesajlaşma testleri, realtime doğrulama, demo | todo | P0 | 2h | T-0054..T-0066 |

---

## P4 — Event Sistemi

### E-EVENT: Etkinlik Yönetimi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0068 | Event tablosu + yaşam döngüsü (draft→scheduled→live→ended) | done | P0 | 3h | T-0040 |
| T-0069 | Event CRUD API (wizard akışı destekli) | done | P0 | 3h | T-0068 |
| T-0070 | Hedef kitle çözümleme (audience resolution) servisi | done | P0 | 3h | T-0069, T-0040 |
| T-0071 | Event oluşturma wizard UI (çok adımlı) | todo | P0 | 4h | T-0069, T-0006 |
| T-0072 | Event listeleme ve detay UI | todo | P0 | 3h | T-0071 |

### E-ASSIGN: Ödev & PDF Atama

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0073 | Event-assignment tablosu + teslim tarihi mantığı | todo | P0 | 3h | T-0068 |
| T-0074 | Ödev atama API + PDF iliştirme | todo | P0 | 2h | T-0073, T-0061 |
| T-0075 | Ödev atama UI + öğrenci teslim görünümü | todo | P1 | 3h | T-0074, T-0006 |

### E-SVG: Varsayılan Event SVG'leri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0076 | 4 event tipi için varsayılan SVG oluşturma | todo | P2 | 2h | T-0068 |

### E-REMIND: Hatırlatma & Tekrar

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0077 | Event hatırlatma servisi (zamanlama + push) | todo | P1 | 3h | T-0068, T-0064 |
| T-0078 | Tekrarlayan event desteği (recurring rules) | todo | P2 | 3h | T-0068 |

### P4 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0079 | P4 faz kapanış: event testleri, yaşam döngüsü doğrulama, demo | todo | P0 | 2h | T-0068..T-0078 |

---

## P5 — Speaking Club

### E-LIVEKIT: LiveKit Entegrasyonu

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0080 | LiveKit Cloud yapılandırması + token üretim servisi | todo | P0 | 3h | T-0010 |
| T-0081 | LiveKit oda yönetimi API (oluştur/kapat/listele) | todo | P0 | 3h | T-0080 |

### E-ROOM: Konuşma Odası

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0082 | Speaking room tablosu + migration | todo | P0 | 2h | T-0081 |
| T-0083 | Speaking room CRUD API (konu, kapasite, kurallar) | todo | P0 | 3h | T-0082 |
| T-0084 | Lobi + katılım akışı API | todo | P0 | 3h | T-0083 |
| T-0085 | Anonim takma ad (pseudonym) üretim servisi | todo | P1 | 2h | T-0082 |
| T-0086 | Presence (çevrimiçi durumu) yönetimi + WebSocket | todo | P0 | 3h | T-0084 |

### E-WIDGET: Ana Sayfa Widget

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0087 | Ana sayfa "Canlı Odalar" widget'ı (top-3) | todo | P1 | 3h | T-0086, T-0006 |

### E-SPAM: Spam Rapor Sistemi

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0088 | Spam rapor tablosu + oluşturma API | todo | P0 | 2h | T-0082 |
| T-0089 | Otomatik sessize alma eşiği + kayıt tetikleyici | todo | P1 | 3h | T-0088 |

### E-SHEET: Bottom Sheet & Konuşma UI

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0090 | Speaking room bottom sheet (lobi) UI | todo | P0 | 4h | T-0084, T-0006 |
| T-0091 | Konuşma ekranı UI (katılımcı grid, MicFAB) | todo | P0 | 4h | T-0086, T-0006 |
| T-0092 | Mini player bar (oda arka planda devam) | todo | P1 | 3h | T-0091 |
| T-0093 | Speaking room listeleme + arama UI | todo | P1 | 3h | T-0083, T-0006 |

### P5 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0094 | P5 faz kapanış: LiveKit testleri, presence doğrulama, demo | todo | P0 | 3h | T-0080..T-0093 |

---

## P6 — Ders Çağrısı (Lesson Call)

### E-CALL: Çağrı Mekanizması

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0095 | Çağrı başlatma API + WebSocket sinyal kanalı | todo | P0 | 4h | T-0080, T-0057 |
| T-0096 | Push notification ile çağrı bildirimi | todo | P0 | 3h | T-0095, T-0064 |
| T-0097 | Çağrı makbuzu (receipts) — teslim/okundu/cevap durumu | todo | P1 | 2h | T-0095 |
| T-0098 | Çağrı geçmişi tablosu + listeleme API | todo | P1 | 2h | T-0095 |

### E-RING-UI: Çağrı Zili UI

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0099 | Tam ekran çalma UI (gelen çağrı) + ses/titreşim | todo | P0 | 3h | T-0096, T-0006 |
| T-0100 | Çağrı zaman aşımı + meşgul/reddet akışları | todo | P0 | 2h | T-0099 |
| T-0101 | Çağrı ekranı UI (video/ses, kontroller) | todo | P0 | 4h | T-0095, T-0006 |

### P6 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0102 | P6 faz kapanış: çağrı akışı testleri, demo | todo | P0 | 2h | T-0095..T-0101 |

---

## P7 — Game Space

### E-ENGINE: Oyun Motoru Altyapısı

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0103 | GameEngine arayüzü (interface) + modüler mimari tasarımı | todo | P0 | 3h | T-0012 |
| T-0104 | Oyun oturumu (game session) tablosu + API | todo | P0 | 3h | T-0103 |
| T-0105 | Ortak oyun bileşenleri (timer, skor, progress bar) | todo | P0 | 3h | T-0103, T-0006 |

### E-GAMES: Başlangıç Oyunları (5 oyun)

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0106 | Word Match (Kelime Eşleştirme) oyunu | todo | P0 | 3h | T-0105 |
| T-0107 | Quiz Battle (Bilgi Yarışması) oyunu | todo | P0 | 3h | T-0105 |
| T-0108 | Sentence Builder (Cümle Kurma) oyunu | todo | P0 | 3h | T-0105 |
| T-0109 | Listening Challenge (Dinleme) oyunu | todo | P1 | 3h | T-0105 |
| T-0110 | Speed Spelling (Hızlı Yazım) oyunu | todo | P1 | 3h | T-0105 |

### E-METRICS: Oyun Metrikleri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0111 | Oyun deneme (game attempt) tablosu + kayıt servisi | todo | P0 | 3h | T-0104 |
| T-0112 | Konu bazlı performans hesaplama servisi | todo | P0 | 3h | T-0111 |

### E-STATS: Öğrenci İstatistikleri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0113 | "Benim İstatistiklerim" ekranı + API | todo | P0 | 4h | T-0112, T-0006 |
| T-0114 | Konu performans grafikleri (Recharts) | todo | P1 | 3h | T-0113 |
| T-0115 | Oyun geçmişi listesi + detay görünümü | todo | P1 | 2h | T-0113 |

### E-LEADER: Liderlik Tablosu

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0116 | Liderlik tablosu tablosu + sıralama API | todo | P0 | 3h | T-0111 |
| T-0117 | Sezon sistemi (seasons) + sıfırlama mantığı | todo | P1 | 2h | T-0116 |
| T-0118 | Anti-cheat kontrolleri (hız sınırı, anomali tespiti) | todo | P1 | 3h | T-0111 |
| T-0119 | Liderlik tablosu UI + Game Space ana sayfa | todo | P0 | 4h | T-0116, T-0106, T-0006 |

### P7 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0120 | P7 faz kapanış: oyun testleri, skor doğrulama, demo | todo | P0 | 3h | T-0103..T-0119 |

---

## P8 — Telemetri & Analitik

### E-TELEM: İstemci Olay Toplama

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0121 | track() helper fonksiyonu + event şeması | todo | P0 | 3h | T-0012 |
| T-0122 | Toplu gönderim (batch) + çevrimdışı dayanıklılık (IndexedDB) | todo | P0 | 3h | T-0121 |
| T-0123 | Telemetri alım endpoint'i (Edge Function) | todo | P0 | 3h | T-0122 |

### E-AGGR: Veri Toplama (Aggregation)

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0124 | Aggregate job'lar (pg_cron / Edge Function) | todo | P0 | 3h | T-0123 |
| T-0125 | Materialized view'lar (topic_performance_daily, vb.) | todo | P0 | 3h | T-0124 |

### E-TEACH-DASH: Öğretmen Dashboard

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0126 | Öğretmen içgörü API (scope-filtered) | todo | P0 | 3h | T-0125, T-0030 |
| T-0127 | Sınıf metrikleri API | todo | P0 | 3h | T-0126 |
| T-0128 | Öğretmen dashboard UI (Recharts) | todo | P0 | 4h | T-0127, T-0006 |

### E-ADMIN-DASH: SuperAdmin Dashboard

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0129 | SuperAdmin KPI hesaplama API | todo | P0 | 3h | T-0125 |
| T-0130 | SuperAdmin canlı akış (live feed) API | todo | P1 | 3h | T-0129 |
| T-0131 | SuperAdmin dashboard UI (ECharts + filtreler) | todo | P0 | 4h | T-0129, T-0006 |

### E-ADMIN-LOG: Kullanıcı Zaman Çizelgesi & Log Görünümleri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0132 | Kullanıcı zaman çizelgesi (timeline) API | todo | P1 | 3h | T-0031, T-0033 |
| T-0133 | Aktivite/auth/audit log birleşik görünüm API | todo | P1 | 3h | T-0132 |
| T-0134 | Log görünüm UI + CSV dışa aktarma | todo | P1 | 3h | T-0133, T-0006 |
| T-0135 | Kullanıcı detay sayfası (SuperAdmin) + timeline UI | todo | P1 | 3h | T-0134 |

### P8 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0136 | P8 faz kapanış: telemetri testleri, dashboard doğrulama, demo | todo | P0 | 2h | T-0121..T-0135 |

---

## P9 — Profil & Cila (Polish)

### E-PROFILE: Profil & Oyunlaştırma

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0137 | Öğrenci/öğretmen profil sayfası UI | todo | P0 | 4h | T-0016, T-0006 |
| T-0138 | Hedef belirleme (goal setting) + ilerleme takibi | todo | P1 | 3h | T-0137 |
| T-0139 | Rozet (badges) sistemi + kazanım kuralları | todo | P1 | 3h | T-0138, T-0111 |
| T-0140 | Çizgi (streak) sistemi + motivasyon bildirimleri | todo | P1 | 2h | T-0139, T-0063 |

### E-A11Y: Erişilebilirlik

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0141 | WCAG 2.2 AA uyumluluk denetimi + düzeltmeler | todo | P0 | 4h | T-0009 |
| T-0142 | Karanlık tema doğrulama + reduced motion desteği | todo | P1 | 2h | T-0141 |

### E-PERF: Performans Optimizasyonu

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0143 | Lighthouse ≥85 optimizasyonları (Core Web Vitals) | todo | P0 | 4h | T-0009 |
| T-0144 | PWA doğrulama (manifest, SW, offline) + install prompt | todo | P0 | 3h | T-0143 |

### E-SECURITY: Güvenlik Testleri

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0145 | OWASP Top 10 güvenlik checklist + tarama | todo | P0 | 4h | T-0029, T-0028 |
| T-0146 | Pentest hazırlık raporu | todo | P0 | 2h | T-0145 |

### E-GDPR: KVKK/GDPR Uyumluluk

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0147 | Veri indirme (data export) API + UI | todo | P0 | 3h | T-0016 |
| T-0148 | Hesap silme (account deletion) akışı + UI | todo | P0 | 3h | T-0147 |
| T-0149 | Rıza yönetimi (consent management) + cookie banner | todo | P0 | 2h | T-0008 |

### P9 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0150 | P9 faz kapanış: a11y, güvenlik, performans testleri, demo | todo | P0 | 3h | T-0137..T-0149 |

---

## P10 — Yayın & Sonrası

### E-PILOT: Pilot Uygulama

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0151 | Pilot sınıf hazırlığı + test verileri | todo | P0 | 3h | T-0150 |
| T-0152 | Geri bildirim toplama sistemi (feedback form + telemetri) | todo | P0 | 3h | T-0151, T-0121 |

### E-NATIVE: Capacitor Yerel Sarmalayıcı

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0153 | Capacitor yapılandırması + iOS/Android build planı | todo | P1 | 4h | T-0144 |

### E-SCALE: Yük Testi & Ölçekleme

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0154 | Yük testi senaryoları (k6 / Artillery) | todo | P0 | 4h | T-0150 |
| T-0155 | Ölçekleme stratejisi dokümanı (Supabase Pro, LiveKit scaling) | todo | P1 | 2h | T-0154 |

### P10 Kapanış

| ID | Görev | Durum | Öncelik | Tahmin | Bağımlılık |
|----|-------|-------|---------|--------|------------|
| T-0156 | P10 faz kapanış: pilot sonuçları, go/no-go kararı | todo | P0 | 2h | T-0151..T-0155 |

---

## Epik Dizini

| Epik | Faz | Açıklama | Görev Sayısı |
|------|-----|----------|-------------|
| E-INFRA | P0 | Mono-repo, CI/CD, design system, i18n, Storybook | 12 |
| E-DOCS | P0 | ERD, API spec, mimari dokümanlar | 1 |
| E-AUTH | P1 | Kayıt, giriş, e-posta doğrulama, şifre sıfırlama | 7 |
| E-MFA | P1 | 2FA/TOTP, yedek kodlar | 3 |
| E-SESSION | P1 | Token rotasyonu, cihaz yönetimi | 2 |
| E-RBAC | P1 | Rol sistemi, RLS, middleware | 4 |
| E-AUDIT | P1 | Denetim günlüğü, activity events | 3 |
| E-INVITE | P1 | Davetiye sistemi, sınıf ekleme | 3 |
| E-CLASS | P2 | Sınıf CRUD, ilişkiler | 5 |
| E-GROUP | P2 | Grup CRUD, üyelik | 4 |
| E-PERM | P2 | Yetki profilleri, şablonlar | 3 |
| E-ADMIN-USER | P2 | Kullanıcı yönetimi (SuperAdmin) | 3 |
| E-CHAT | P3 | Konuşmalar, mesajlar, realtime | 6 |
| E-PDF | P3 | PDF yükleme, paylaşım | 3 |
| E-NOTIF | P3 | Bildirim, Web Push | 4 |
| E-EVENT | P4 | Etkinlik CRUD, yaşam döngüsü | 5 |
| E-ASSIGN | P4 | Ödev, PDF atama | 3 |
| E-SVG | P4 | Varsayılan event SVG'leri | 1 |
| E-REMIND | P4 | Hatırlatma, tekrar | 2 |
| E-LIVEKIT | P5 | LiveKit entegrasyonu | 2 |
| E-ROOM | P5 | Konuşma odası, lobi, presence | 5 |
| E-WIDGET | P5 | Ana sayfa canlı oda widget'ı | 1 |
| E-SPAM | P5 | Spam rapor, otomatik sessize alma | 2 |
| E-SHEET | P5 | Bottom sheet, MicFAB, mini player | 4 |
| E-CALL | P6 | Çağrı mekanizması, WebSocket, push | 4 |
| E-RING-UI | P6 | Çağrı zili UI, zaman aşımı | 3 |
| E-ENGINE | P7 | Oyun motoru arayüzü, ortak bileşenler | 3 |
| E-GAMES | P7 | 5 başlangıç oyunu | 5 |
| E-METRICS | P7 | Oyun denemeleri, konu performansı | 2 |
| E-STATS | P7 | Öğrenci istatistikleri, grafikler | 3 |
| E-LEADER | P7 | Liderlik tablosu, sezonlar, anti-cheat | 4 |
| E-TELEM | P8 | track() helper, batch, offline | 3 |
| E-AGGR | P8 | Aggregate job'lar, materialized view'lar | 2 |
| E-TEACH-DASH | P8 | Öğretmen dashboard | 3 |
| E-ADMIN-DASH | P8 | SuperAdmin dashboard | 3 |
| E-ADMIN-LOG | P8 | Kullanıcı timeline, log görünümleri | 4 |
| E-PROFILE | P9 | Profil, rozetler, çizgiler | 4 |
| E-A11Y | P9 | Erişilebilirlik, karanlık tema | 2 |
| E-PERF | P9 | Performans, PWA | 2 |
| E-SECURITY | P9 | Güvenlik testleri, pentest | 2 |
| E-GDPR | P9 | KVKK/GDPR, veri silme | 3 |
| E-PILOT | P10 | Pilot sınıf, geri bildirim | 2 |
| E-NATIVE | P10 | Capacitor native wrapper | 1 |
| E-SCALE | P10 | Yük testi, ölçekleme | 2 |

---

## Kurallar

1. Aynı anda yalnızca **1 görev** `in_progress` olabilir.
2. Görev dosyasındaki "Kabul Kriterleri" geçmeden görev `done` olamaz.
3. Her görev **0.5–4 saat** arası — daha büyükler bölünür.
4. Bağımlılıklar (`depends_on`) açıktır, döngüsel bağımlılık yasaktır.
5. Her faz kendi **kapanış göreviyle** sonlanır.
6. Sıra: data model → API → auth → UI → telemetry → test.
7. Güvenlik ve test görevleri ertelenmez, özelliklerle birlikte yapılır.
