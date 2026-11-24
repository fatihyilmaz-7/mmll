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
