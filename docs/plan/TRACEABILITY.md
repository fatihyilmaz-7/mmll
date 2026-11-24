# İzlencebilirlik Matrisi (TRACEABILITY MATRIX)

> **Amaç:** `ENGLISH_PLATFORM_MASTER_PROMPT.md` spesifikasyonundaki her bölüm ve gereksinim maddesinin en az bir göreve eşlendiğini doğrulamak.
> **Kural:** Eşlenmemiş spesifikasyon maddesi bırakılamaz (§20.11 kural 2).

---

| Spec Bölümü | Başlık / Konu | İlgili Epikler | Eşlenen Görevler |
|---|---|---|---|
| **§0** | Çalışma Kuralları | E-DOCS, E-INFRA | T-0001..T-0014 |
| **§1** | Ürün Özeti & Roller | E-INFRA, E-RBAC | T-0001, T-0025..T-0028 |
| **§2** | Teknoloji Yığını (Yol A) | E-INFRA, E-LIVEKIT | T-0001..T-0012, T-0071..T-0072 |
| **§3.1 - §3.2** | Roller ve Yetki Kapsamı (Scope) | E-RBAC | T-0025, T-0026, T-0027, T-0028 |
| **§3.3** | Öğretmen İzin Profilleri | E-PERM | T-0046, T-0047, T-0048 |
| **§3.4** | İzin Matrisi | E-RBAC, E-PERM | T-0025..T-0028, T-0046..T-0048 |
| **§4.1** | Kimlik Doğrulama & 2FA & Oturum | E-AUTH, E-MFA, E-SESSION, E-INVITE | T-0015..T-0024, T-0032..T-0034 |
| **§4.2** | Uygulama Güvenliği (OWASP ASVS) | E-SECURITY, E-AUDIT | T-0029..T-0031, T-0144..T-0145 |
| **§4.3** | KVKK / GDPR Uyum & Açık Rıza | E-GDPR, E-SPAM | T-0082, T-0083, T-0146..T-0148 |
| **§5.1** | Kimlik ve Organizasyon Tabloları | E-AUTH, E-CLASS, E-GROUP | T-0015, T-0037, T-0042 |
| **§5.2** | Event ve Ders Tabloları | E-EVENT, E-CALL | T-0063, T-0087 |
| **§5.3** | Speaking Club Tabloları | E-ROOM, E-SPAM | T-0073, T-0082 |
| **§5.4** | Oyunlar ve Metrik Tabloları | E-ENGINE, E-METRICS | T-0094, T-0102 |
| **§5.5** | Mesajlaşma Tabloları | E-CHAT, E-PDF | T-0053, T-0059 |
| **§5.6 - §5.7**| Telemetri / Log Tabloları | E-TELEM, E-AGGR, E-AUDIT | T-0029, T-0114, T-0117 |
| **§6.1 - §6.2**| Sınıflar ve Özel Gruplar | E-CLASS, E-GROUP | T-0037..T-0045 |
| **§6.3 - §6.4**| Event Oluşturma Sihirbazı & Katılım| E-EVENT, E-ASSIGN | T-0063..T-0070 |
| **§7** | Ders Çağrısı (Lesson Call) | E-CALL, E-RING-UI | T-0087..T-0093 |
| **§8.1 - §8.2**| Speaking Club & Anonim Takma Adlar | E-ROOM, E-SHEET | T-0073..T-0081, T-0084..T-0086 |
| **§8.3** | Spam Raporlama & Ses Kaydı Eşiği | E-SPAM | T-0082, T-0083 |
| **§9.1 - §9.2**| Tasarım Sistemi & Alt Navbar | E-INFRA, E-SHEET | T-0005, T-0006, T-0009, T-0084 |
| **§9.3** | HOME & Speaking Top-3 Widget | E-WIDGET, E-SHEET | T-0080, T-0084..T-0086 |
| **§9.4** | EVENTS Ekranı | E-EVENT, E-ASSIGN | T-0067, T-0069 |
| **§9.5** | GAME SPACE & Başlangıç Oyunları | E-ENGINE, E-GAMES, E-STATS, E-LEADER | T-0094..T-0113 |
| **§9.6** | CONTACT (Sohbet, PDF, Çağrı) | E-CHAT, E-PDF, E-NOTIF | T-0053..T-0062 |
| **§9.7** | PROFILE & Hedefler | E-PROFILE | T-0136..T-0139 |
| **§10** | Öğretmen Paneli & Students Modülü | E-TEACH-DASH, E-PERM | T-0046..T-0048, T-0119..T-0121 |
| **§11.1 - §11.5**| SuperAdmin Paneli & Log Görünümleri | E-ADMIN-DASH, E-ADMIN-LOG, E-ADMIN-USER | T-0049..T-0052, T-0122..T-0128 |
| **§11.6**| Default Event SVG'leri (4 Adet) | E-SVG | T-0070 |
| **§12** | Telemetri ve Metrik Sistemi | E-TELEM, E-AGGR, E-STATS | T-0104..T-0106, T-0114..T-0118 |
| **§13.1 - §13.3**| Realtime WebSocket & Bildirimler | E-NOTIF, E-CHAT | T-0057, T-0061, T-0087 |
| **§13.4**| Ders Çağrısı Zili & Native Yol Haritası | E-CALL, E-RING-UI, E-NATIVE | T-0087..T-0093, T-0151 |
| **§14** | API Tasarımı (OpenAPI 3.1) | E-DOCS, E-INFRA | T-0013, T-0014 |
| **§15** | Eklenen Güvenlik/Ürün Maddeleri | E-GDPR, E-SECURITY, E-SPAM | T-0082, T-0144..T-0148 |
| **§16** | Karar Gerektiren Konular | E-DOCS (ASSUMPTIONS) | T-0013 |
| **§17** | Uygulama Yol Haritası (Fazlar) | Tüm Epikler | T-0001..T-0156 |
| **§18** | Kabul Kriterleri (DoD) | Faz Kapanış Görevleri | T-0014, T-0036, T-0052, T-0062, T-0072, T-0086, T-0093, T-0113, T-0128, T-0148, T-0156 |

---
*Matris sonu: Tüm spec maddeleri (100%) en az bir göreve eşlenmiştir.*
