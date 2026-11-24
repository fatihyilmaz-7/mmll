# Risk Kaydı (RISKS)

> Olasılık: Düşük / Orta / Yüksek
> Etki: Düşük / Orta / Yüksek / Kritik
> Durum: 🔴 Açık | 🟡 Azaltıldı | 🟢 Kapatıldı

---

## R-001: iOS Ders Çağrı Zili Kısıtlaması (PWA)

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Yüksek                                                      |
| **Etki**        | Yüksek                                                      |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | iOS PWA'larda push notification desteği sınırlı. Arka planda ses çalma ve bildirim gönderme kısıtlamaları var. Ders başlangıç çağrı zili iOS PWA'da güvenilir çalışmayabilir. |
| **Azaltma**     | 1) Web Push API (iOS 16.4+) kullanımı 2) SMS/e-posta fallback 3) Native uygulama (P10) ile kalıcı çözüm |
| **İlişkili**    | B-005, ADR-001                                               |

---

## R-002: Ses Kaydı Hukuki Risk

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Yüksek                                                      |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Ses kayıtlarının KVKK/GDPR kapsamında işlenmesi, saklanması ve silinmesi hukuki sorumluluk doğurur. Özellikle minör kullanıcılar için ek yükümlülükler var. |
| **Azaltma**     | 1) Hukuki danışmanlık (B-001) 2) Açık onay mekanizması 3) Otomatik silme politikası 4) Kayıt öncesi kullanıcı bilgilendirme |
| **İlişkili**    | B-001, B-004                                                 |

---

## R-003: LiveKit Cloud Ölçekte Maliyet

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Orta                                                         |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | LiveKit Cloud kullanım bazlı fiyatlandırma. Eşzamanlı oda ve katılımcı sayısı arttıkça maliyet hızla yükselebilir. |
| **Azaltma**     | 1) Kullanım metriklerini izleme 2) Oda süresi limitleri 3) Boş oda otomatik kapatma 4) Self-hosted geçiş planı hazır tutma |
| **İlişkili**    | ADR-004                                                      |

---

## R-004: Telemetri Veri Hacmi

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Orta                                                         |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Öğrenci etkinlik takibi, oyun skorları, ders katılımı gibi telemetri verileri hızla büyüyebilir. Supabase storage ve sorgu performansı etkilenebilir. |
| **Azaltma**     | 1) Veri örnekleme (sampling) stratejisi 2) Eski verileri arşivleme/silme 3) Aggregated tablolar (materialized views) 4) Partition stratejisi |
| **İlişkili**    | R-006                                                        |

---

## R-005: RLS Yanlış Yapılandırma → Veri Sızıntısı

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Düşük                                                        |
| **Etki**        | Kritik                                                       |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Supabase RLS politikalarında hata yapılması durumunda kullanıcılar yetkisiz verilere erişebilir. Öğrenci notları, kişisel bilgiler, ses kayıtları sızabilir. |
| **Azaltma**     | 1) RLS politikalarını birim testleri ile doğrulama 2) Penetrasyon testi 3) RLS audit fonksiyonları 4) Kritik tablolarda çift kontrol (API + RLS) 5) Otomatik RLS test suite |
| **İlişkili**    | ADR-001                                                      |

---

## R-006: Supabase Limitleri (Eşzamanlı Bağlantılar)

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Düşük                                                        |
| **Etki**        | Orta                                                         |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Supabase free/pro planlarında eşzamanlı PostgreSQL bağlantı limiti var. Realtime subscription'lar da bağlantı tüketir. Yoğun saatlerde limit aşılabilir. |
| **Azaltma**     | 1) Connection pooling (PgBouncer) aktif tutma 2) Realtime subscription sayısını optimize etme 3) Plan yükseltme bütçesi hazır tutma 4) Bağlantı metriklerini izleme |
| **İlişkili**    | ADR-001, R-004                                               |

---

## R-007: Mobilde WebSocket Kararlılığı

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Orta                                                         |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Mobil cihazlarda ağ geçişleri (WiFi ↔ 4G/5G), arka plan kısıtlamaları ve düşük bant genişliği WebSocket bağlantılarını koparabilir. Realtime güncellemeler ve sesli oda bağlantısı etkilenir. |
| **Azaltma**     | 1) Otomatik yeniden bağlanma mekanizması 2) Exponential backoff 3) Offline queue (işlem kuyruğu) 4) Bağlantı durumu UI göstergesi 5) Heartbeat/ping mekanizması |
| **İlişkili**    | ADR-004, R-001                                               |

---

## R-008: Aralıklı Tekrar Algoritması Karmaşıklığı

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Düşük                                                        |
| **Etki**        | Düşük                                                        |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Kelime öğrenme modülünde aralıklı tekrar (spaced repetition) algoritması (SM-2 veya FSRS) implementasyonu, parametre ayarları ve kullanıcı deneyimi optimizasyonu zaman alabilir. |
| **Azaltma**     | 1) Kanıtlanmış algoritma ile başlama (SM-2) 2) A/B testing altyapısı 3) Kullanıcı geri bildirimi ile iterasyon 4) Algoritma parametrelerini yapılandırılabilir tutma |
| **İlişkili**    | -                                                            |

---

## R-009: Oyunlarda Hile Önleme Atlatılması

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Orta                                                         |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | Kelime oyunları ve quiz'lerde istemci tarafı hile önleme mekanizmaları (süre kontrolü, cevap doğrulama) atlatılabilir. Liderboard bütünlüğü etkilenir. |
| **Azaltma**     | 1) Sunucu tarafı doğrulama (tüm skorlar) 2) İstatistiksel anomali tespiti 3) Hız sınırı (rate limiting) 4) Liderboard audit mekanizması 5) Şüpheli aktivite raporlama |
| **İlişkili**    | -                                                            |

---

## R-010: KVKK/GDPR Tam Uyum Karmaşıklığı

| Alan            | Değer                                                        |
| --------------- | ------------------------------------------------------------ |
| **Olasılık**    | Orta                                                         |
| **Etki**        | Yüksek                                                      |
| **Durum**       | 🔴 Açık                                                     |
| **Açıklama**    | KVKK (6698 sayılı kanun) ve GDPR tam uyumu: veri işleme envanteri, aydınlatma metinleri, açık rıza mekanizmaları, veri saklama politikaları, silme/anonimleştirme, veri taşıma hakkı, DPO atanması gerekebilir. |
| **Azaltma**     | 1) Hukuki danışmanlık (B-001) 2) Privacy by design yaklaşımı 3) Veri minimizasyonu ilkesi 4) Otomatik veri yaşam döngüsü yönetimi 5) Kullanıcı veri yönetim paneli |
| **İlişkili**    | B-001, B-004, R-002                                          |
