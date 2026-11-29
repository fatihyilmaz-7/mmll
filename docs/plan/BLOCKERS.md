# Engeller (BLOCKERS)

> Geliştirmeyi durduran veya geciktiren konular.
> Durum: 🔴 Açık | 🟡 İnceleniyor | 🟢 Çözüldü

---

## B-001: Ses Kaydı Hukuki Danışmanlık (KVKK/GDPR)

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🔴 Açık                                         |
| **Tarih**      | 2026-11-24                                      |
| **Etkileyen**  | P5 — Sesli Odalar                               |
| **Açıklama**   | Ses kayıtlarının saklanması ve işlenmesi KVKK/GDPR kapsamında hukuki danışmanlık gerektiriyor. Özellikle minör kullanıcılar (18 yaş altı) için ek onay mekanizmaları gerekebilir. |
| **Çözüm için** | Hukuki danışmanlık alınması                     |
| **Sahibi**     | Proje sahibi (kullanıcı)                        |

---

## B-002: Marka Adı ve Logo

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🔴 Açık                                         |
| **Tarih**      | 2026-11-24                                      |
| **Etkileyen**  | Tüm UI — Header, favicon, PWA manifest, splash  |
| **Açıklama**   | Platform için resmi marka adı ve logo belirlenmedi. UI geliştirme geçici isim/logo ile başlayabilir ancak lansmantan önce kesinleşmeli. |
| **Çözüm için** | Kullanıcı kararı                                |
| **Sahibi**     | Proje sahibi (kullanıcı)                        |

---

## B-003: Kayıt Modeli Kullanıcı Onayı

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🔴 Açık                                         |
| **Tarih**      | 2026-11-24                                      |
| **Etkileyen**  | P1 — Auth ve Kullanıcı Yönetimi                 |
| **Açıklama**   | ADR-002'de davet tabanlı kayıt önerildi. Kullanıcının bu modeli onaylaması gerekiyor. Alternatif: açık kayıt veya hibrit model. Bu karar auth akışlarının tamamını etkiler. |
| **Çözüm için** | Kullanıcı onayı                                 |
| **Sahibi**     | Proje sahibi (kullanıcı)                        |

---

## B-004: Minör Kullanıcı Politikası Onayı

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🔴 Açık                                         |
| **Tarih**      | 2026-11-24                                      |
| **Etkileyen**  | P1 — Auth ve Kullanıcı Yönetimi                 |
| **Açıklama**   | 18 yaş altı kullanıcılar platformu kullanabilecek mi? Evetse: veli onayı mekanizması, KVKK/COPPA uyumu, veri işleme kısıtlamaları gerekiyor. Bu karar kayıt akışını ve veri modelini etkiler. |
| **Çözüm için** | Kullanıcı kararı + hukuki danışmanlık           |
| **Sahibi**     | Proje sahibi (kullanıcı)                        |

---

## B-005: Native Uygulama Bütçe/Zaman Çizelgesi

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🔴 Açık                                         |
| **Tarih**      | 2026-11-24                                      |
| **Etkileyen**  | P10 — Native Mobil Uygulama                     |
| **Açıklama**   | PWA ile başlanacak (ADR-001) ancak native uygulama (React Native / Flutter / Capacitor) için bütçe ve zaman çizelgesi belirlenmedi. iOS PWA kısıtlamaları (R-001) nedeniyle native geçiş zamanlaması kritik. |
| **Çözüm için** | Bütçe planlaması ve kullanıcı kararı            |
| **Sahibi**     | Proje sahibi (kullanıcı)                        |

---

## B-006: T-0042 (Sınıf Konuşma Kanalı) Plan Sıralaması

| Alan           | Değer                                           |
| -------------- | ----------------------------------------------- |
| **Durum**      | 🟢 Çözüldü                                      |
| **Tarih**      | 2026-11-29                                      |
| **Etkileyen**  | P2 — T-0042, P3 — T-0054/T-0055                 |
| **Açıklama**   | T-0042 "sınıf konuşma kanalı", P3'te oluşturulacak `conversations` / `messages` tablolarına dayanıyor ancak planda T-0042, T-0054/T-0055'ten önce sıralanmıştı. Bu sırayla uygulanırsa mesajlaşma şeması P2'de erken ve çift tanımlanma riski taşır. |
| **Çözüm**      | T-0042'nin bağımlılıkları `T-0040, T-0054, T-0055` olarak düzeltildi; T-0042 P3 mesajlaşma temeli tamamlandıktan sonra ele alınacak. P2'de E-GROUP (T-0043..T-0046) ile devam edildi. |
| **Sahibi**     | Geliştirici (plan onarımı)                      |
