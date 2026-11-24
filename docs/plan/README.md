# Plan Sistemi — Kullanım Kılavuzu

## Amaç

Bu klasör projenin **tek doğruluk kaynağıdır (Single Source of Truth)**. Hangi AI modeli veya geliştirici gelirse gelsin, buradaki dosyaları okuyarak projenin durumunu, kararlarını ve sıradaki işi öğrenir.

## Dosya Rehberi

| Dosya | Açıklama | Kim günceller |
|-------|----------|----------------|
| `PLAN.md` | Ana plan: fazlar, epikler, görev tablosu | Her görev tamamlandığında |
| `STATE.json` | Makine-okunur durum, aktif görev, sayaçlar | Her oturum sonu + görev geçişi |
| `CURRENT.md` | "Şu an ne yapıyorum" — canlı çalışma notu | Her anlamlı adımda |
| `HANDOFF.md` | Son oturumun devir notu (her seferinde ezilir) | Oturum sonu |
| `SESSION_LOG.md` | Kronolojik oturum kaydı (sadece eklenir) | Oturum sonu |
| `DECISIONS.md` | ADR kayıtları (mimari kararlar + gerekçe) | Karar alındığında |
| `BLOCKERS.md` | Engeller, açık sorular | Engel çıktığında |
| `RISKS.md` | Risk kaydı | Risk tespit edildiğinde |
| `TRACEABILITY.md` | Spec bölümü → görev ID eşlemesi | Plan güncellendiğinde |
| `tasks/T-XXXX.md` | Her görev için detay dosyası | Görev üzerinde çalışılırken |

## Görev Durumları

`todo` → `in_progress` → `review` → `done`

Alternatif: `blocked`, `cancelled`

**Kural:** Aynı anda en fazla **1 görev** `in_progress` olabilir.

## Komutlar

```bash
npm run plan:lint    # Plan tutarlılık denetimi
npm run plan:next    # Sıradaki görev önerisi
npm run plan:status  # Pano tablosu
```
