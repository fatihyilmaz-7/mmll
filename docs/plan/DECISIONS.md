# Mimari Karar Kayıtları (ADR)

> Her önemli mimari karar burada ADR formatında belgelenir.
> Format: Bağlam → Karar → Gerekçe → Sonuçlar

---

## ADR-001: Teknoloji Yığını — Yol A (Hızlı Başlangıç)

| Alan       | Değer                            |
| ---------- | -------------------------------- |
| **Durum**  | ✅ Kabul Edildi                   |
| **Tarih**  | 2026-11-24                       |
| **Karar veren** | Proje başlangıcı         |

### Bağlam
Spesifikasyon iki yol sunuyor:
- **Yol A (Hızlı Başlangıç):** Next.js + Supabase (Auth, DB, Realtime, Storage, RLS) + LiveKit Cloud + Vercel
- **Yol B (Özel Backend):** Next.js + NestJS + PostgreSQL + custom auth + self-hosted LiveKit

### Karar
**Yol A** seçildi — Next.js (App Router) + Supabase + LiveKit Cloud + Vercel.

### Gerekçe
- MVP'ye daha hızlı ulaşma (~6-8 ay vs 10-14 ay)
- Yönetilen servisler: Auth, Realtime, Storage altyapı yükünü azaltır
- Standart PostgreSQL — gelecekte gerekirse özel backend'e geçiş mümkün
- Supabase RLS ile satır düzeyinde güvenlik doğrudan DB katmanında
- Edge Functions ile serverless API endpoint'leri

### Sonuçlar
- Supabase limitleri (eşzamanlı bağlantı, storage) izlenecek
- Vendor lock-in riski kabul edildi; PostgreSQL standardı korunarak minimize edildi
- LiveKit Cloud maliyeti ölçekle artacak (R-003)

---

## ADR-002: Kayıt Modeli — Davet Tabanlı

| Alan       | Değer                            |
| ---------- | -------------------------------- |
| **Durum**  | ✅ Kabul Edildi                   |
| **Tarih**  | 2026-11-24                       |
| **Karar veren** | Spesifikasyon önerisi     |

### Bağlam
Spesifikasyon §4.1 üç kayıt modeli sunuyor:
1. Açık kayıt (herkes kaydolabilir)
2. Davet tabanlı (sadece davetliler)
3. Hibrit (açık + onay)

### Karar
**Davet tabanlı kayıt** (spesifikasyon önerisi) seçildi:
- Öğrenci: Öğretmen veya admin davet bağlantısı ile (otomatik sınıf ataması)
- Öğretmen: Yalnızca SuperAdmin tarafından oluşturulabilir

### Gerekçe
- Kontrollü büyüme — platform kalitesi korunur
- Spam/kötüye kullanım riski minimize
- Sınıf atama otomatik — öğrenci deneyimi basitleşir
- KVKK/GDPR uyumu daha kolay (veri minimizasyonu)

### Sonuçlar
- Davet bağlantısı sistemi geliştirilecek (tek kullanımlık, süreli)
- Öğretmen onboarding akışı SuperAdmin panelinden yapılacak
- Self-registration yok → pazarlama/büyüme stratejisi buna göre planlanacak

---

## ADR-003: Oturum Yönetimi — JWT + Rotating Refresh Token

| Alan       | Değer                            |
| ---------- | -------------------------------- |
| **Durum**  | ✅ Kabul Edildi                   |
| **Tarih**  | 2026-11-24                       |
| **Karar veren** | Güvenlik gereksinimleri    |

### Bağlam
- Supabase Auth JWT tabanlıdır (GoTrue)
- Spesifikasyon token rotasyonu ve yeniden kullanım tespiti gerektiriyor
- Çoklu cihaz desteği ve oturum yönetimi gerekli

### Karar
Supabase GoTrue kullanılacak. Ek olarak `auth_sessions` tablosu ile:
- Cihaz bazlı oturum takibi
- Refresh token rotasyonu
- Token yeniden kullanım tespiti (reuse detection)
- Eşzamanlı oturum limiti (varsayılan: 3 cihaz)

### Gerekçe
- Supabase Auth zaten JWT + refresh token yönetimi sağlıyor
- `auth_sessions` tablosu ile cihaz yönetimi ve güvenlik katmanı ekleniyor
- Token rotasyonu — çalınmış token'ın ömrü kısaltılır
- Reuse detection — token çalınmışsa tüm oturumlar sonlandırılır

### Sonuçlar
- `auth_sessions` tablosu ve RLS politikaları oluşturulacak
- Supabase Auth webhook'ları ile oturum olayları dinlenecek
- Oturum yönetimi UI'ı (aktif cihazlar listesi) geliştirilecek

---

## ADR-004: Sesli Odalar — LiveKit Cloud

| Alan       | Değer                            |
| ---------- | -------------------------------- |
| **Durum**  | ✅ Kabul Edildi                   |
| **Tarih**  | 2026-11-24                       |
| **Karar veren** | Spesifikasyon gereksinimi  |

### Bağlam
- Spesifikasyon SFU (Selective Forwarding Unit) mimarisi gerektiriyor
- Mesh WebRTC açıkça reddediliyor (ölçeklenebilirlik sorunları)
- Seçenekler: LiveKit (Cloud/Self-hosted), MediaSoup, Janus, Daily.co

### Karar
**LiveKit Cloud** (yönetilen servis) seçildi:
- Token üretimi: Next.js API route'larında
- Oda yönetimi: LiveKit Server SDK ile
- İstemci: `@livekit/components-react`

### Gerekçe
- Yönetilen SFU — altyapı karmaşıklığı yok
- Açık kaynak protokol — gerekirse self-hosted'a geçiş mümkün
- React bileşenleri mevcut — hızlı UI geliştirme
- Kayıt (recording) desteği yerleşik
- Düşük gecikme, yüksek kalite codec desteği (Opus)

### Sonuçlar
- LiveKit Cloud maliyeti izlenecek (R-003)
- Token üretimi güvenli şekilde sunucu tarafında yapılacak
- Oda yaşam döngüsü (oluşturma, sonlandırma, temizlik) yönetilecek
- iOS PWA'da arka plan sesi kısıtlaması var (R-001)

---

## ADR-005: ORM — Prisma

| Alan       | Değer                            |
| ---------- | -------------------------------- |
| **Durum**  | ✅ Kabul Edildi                   |
| **Tarih**  | 2026-11-24                       |
| **Karar veren** | Geliştirme verimliliği     |

### Bağlam
- TypeScript ile güvenli veritabanı erişimi gerekiyor
- Migration desteği şart (şema evrimi)
- Supabase RLS ile uyumlu çalışması gerekiyor
- Alternatifler: Drizzle ORM, Kysely, TypeORM, doğrudan Supabase JS client

### Karar
**Prisma** ORM seçildi:
- Tip güvenliği (generated types)
- Migration yönetimi (Prisma Migrate)
- Supabase RLS ile yan yana çalışma

### Gerekçe
- Otomatik tip üretimi — runtime hataları azalır
- Migration dosyaları ile şema versiyonlama
- Prisma Studio ile görsel DB yönetimi (geliştirme sırasında)
- Geniş ekosistem ve topluluk desteği
- Supabase client RLS için, Prisma admin/server işlemleri için kullanılacak

### Sonuçlar
- Prisma `DATABASE_URL` doğrudan Supabase PostgreSQL'e bağlanacak
- RLS gerektiren sorgular → Supabase JS client
- Admin/server işlemleri → Prisma (service role)
- İki erişim yolu yönetilecek (karmaşıklık trade-off'u)
