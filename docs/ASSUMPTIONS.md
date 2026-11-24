# Varsayımlar (ASSUMPTIONS)

Bu doküman, spesifikasyondaki [KARAR GEREKLİ] (Bölüm 16) ve belirsiz bırakılmış konular için alınan mimari ve iş mantığı varsayımlarını kaydeder.

---

## V-001: Kayıt Modeli (Sign Up)
- **Spec Ref:** §4.1, §16.1
- **Karar/Varsayım:** Davet tabanlı kayıt modeli (Seçenek b) benimsenmiştir.
- **Detay:**
  - Öğrenciler: Öğretmen veya SuperAdmin tarafından üretilen davet linki/kodu ile kayıt olur. Link sınıf ile ilişkilidir, kayıt tamamlandığında öğrenci doğrudan ilgili sınıfa bağlanır.
  - Öğretmenler: Yalnızca SuperAdmin tarafından doğrudan veya özel öğretmen davet linki ile oluşturulur.
  - SuperAdmin: Sistem kurulumu sırasında ilk SuperAdmin tohumlanır (seed), sonrakiler mevcut SuperAdmin tarafından eklenir.

## V-002: Öğrenci Yaş Aralığı ve Reşit Olmayanlar
- **Spec Ref:** §4.1, §16.2
- **Karar/Varsayım:** Platform 13 yaş ve üzeri kullanıcılara yöneliktir. 13-18 yaş arası kullanıcılar için KVKK/GDPR-K kapsamında ebeveyn onay akışı (Parental Consent Verification) uygulanır. 13 yaş altı kullanıcı kaydı kabul edilmez.

## V-003: Ses Kaydı ve Spam İnceleme Politikası
- **Spec Ref:** §4.3, §8.3, §16.3
- **Karar/Varsayım:**
  - Speaking odalarında genel kayıt sürekli açık DEĞİLDİR.
  - Bir katılımcı için spam raporu oluşturulduğunda LiveKit Egress servisi tetiklenir ve sadece raporlanan zaman penceresinden itibaren kayıt başlatılır/işaretlenir.
  - Kayıtlar AES-256 ile şifrelenmiş depoda (Supabase Storage / S3) tutulur ve 30 gün sonra otomatik TTL ile silinir.
  - Odaya girişte açık rıza uyarısı gösterilir: "Bu odada moderasyon ve spam raporu durumunda ses kaydı alınabilir".
  - Hukuki danışmanlık tamamlanana kadar ses kayıtları yalnızca staging ortamında test edilir (`B-001` blocker referansı).

## V-004: Öğretmenin Sınıf Dışı Öğrenci Eklemesi
- **Spec Ref:** §6.2, §16.4
- **Karar/Varsayım:**
  - Öğretmen varsayılan olarak yalnızca kendi sınıfındaki ve gruplarındaki öğrencileri görür ve event'e davet edebilir.
  - Farklı sınıflardan öğrencilerin katıldığı karma event senaryoları için öğretmen izin profilinde `can_add_outside_students` bayrağı tanımlanmıştır. Bu bayrak açık olan öğretmenler arama yaparak sınıf dışı öğrenci ekleyebilir; bu öğrencilerin görünürlüğü yalnızca ilgili event süresiyle sınırlıdır.

## V-005: Hedef Kullanıcı Ölçeği
- **Spec Ref:** §16.5
- **Karar/Varsayım:**
  - MVP Hedefi: 500 kayıtlı kullanıcı, 50-100 anlık çevrimiçi kullanıcı (CCU), 5-10 eşzamanlı aktif sesli oda.
  - Bu ölçek için Yol A (Supabase Pro + LiveKit Cloud) fazlasıyla yeterli ve maliyet etkindir.
  - 1000+ CCU veya 100+ sesli oda aşamasında Yol B (NestJS + self-hosted Redis/Postgres/LiveKit) değerlendirilecektir.

## V-006: Ders Çağrısı Zili ve Mobil Uygulama
- **Spec Ref:** §13.4, §16.6
- **Karar/Varsayım:**
  - Aşama 1 (MVP): Mobil PWA olarak çalışılır. Uygulama açık/odaktayken tam ekran ringing UI, ses döngüsü ve titreşim tetiklenir. Uygulama kapalıyken Web Push (VAPID) ile yüksek öncelikli bildirim düşer.
  - Aşama 2: Capacitor ile native wrapper hazırlanıp CallKit (iOS) ve ConnectionService (Android) entegrasyonu P10 fazında hayata geçirilir.

## V-007: Barındırma ve Veri Yerleşimi
- **Spec Ref:** §16.7
- **Karar/Varsayım:** Veri tabanı ve backend Avrupa Birliği (Frankfurt, eu-central-1) bölgesinde barındırılacaktır. KVKK ve GDPR uyumluluğu için veri transfer sözleşmeleri ve yerel mevzuat gerekleri dikkate alınmıştır.

## V-008: Marka Adı ve Tasarım Dili
- **Spec Ref:** §16.8
- **Karar/Varsayım:**
  - Kodlama ve geliştirme adı: "LangRoom" (İngilizce Eğitim Platformu).
  - Renk Paleti: Primary `#4F46E5` (Indigo), Accent `#22C55E` (Emerald), Warning `#F59E0B`, Danger `#EF4444`, Neutral griler.
  - Tipografi: Inter & Plus Jakarta Sans.
  - Tema: Açık ve koyu tema destekli.

## V-009: Teknoloji Tercihi
- **Spec Ref:** §2.1
- **Karar/Varsayım:** Yol A (Hızlı Başlangıç): Next.js App Router (PWA) + Supabase (PostgreSQL, Auth, Realtime, Storage, RLS) + LiveKit Cloud + TanStack Query + Zustand + Tailwind CSS + Framer Motion. ADR-001 olarak kabul edilmiştir.
