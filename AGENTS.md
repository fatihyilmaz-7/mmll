# AGENTS.md — BURADAN BAŞLA

Bu repo, İngilizce eğitim platformudur. Tam spesifikasyon: `ENGLISH_PLATFORM_MASTER_PROMPT.md`
Proje hafızası `docs/plan/` içindedir. Sohbet geçmişine GÜVENME.

## OTURUM BAŞLANGIÇ PROTOKOLÜ (her zaman, sırayla)

1. `docs/plan/HANDOFF.md` oku.
2. `docs/plan/STATE.json` oku (`active_task`, `phase`, `blockers`).
3. `docs/plan/CURRENT.md` oku.
4. Aktif görev dosyasını oku: `docs/plan/tasks/<active_task>.md`
5. `docs/plan/BLOCKERS.md` ve `DECISIONS.md`'nin son 5 kaydına bak.
6. `git status` ve `git log -10` çalıştır; `STATE.json` ile uyumunu doğrula. Uyumsuzluk varsa **DUR**, kullanıcıya bildir.
7. `npm run plan:lint` çalıştır; hata varsa önce planı onar.
8. Kullanıcıya 5 satırlık özet ver: faz, aktif görev, son yapılan, sıradaki adım, engeller. Sonra çalışmaya başla.

## ÇALIŞMA KURALLARI

- Aynı anda yalnızca **1 görev** `in_progress` olabilir.
- Görev dosyasındaki "Kabul Kriterleri" geçmeden görev `done` olamaz.
- Planda olmayan iş çıkarsa: önce görev olarak plana ekle, sonra yap.
- Her anlamlı adımdan sonra `CURRENT.md`'yi güncelle (bağlam dolabilir).
- Mimari karar → `DECISIONS.md`'ye ADR yaz.
- Spesifikasyonla çelişki fark edersen **DUR** ve `BLOCKERS.md`'ye yaz.

## OTURUM BİTİŞ PROTOKOLÜ (kesilmeden önce / kullanıcı "dur" dediğinde)

1. Çalışan kodu commit et (anlamlı durumdaysa) veya WIP commit at: `wip(T-XXXX): ...`
2. Görev dosyasının "İlerleme Günlüğü" bölümünü güncelle.
3. `STATE.json`'ı güncelle (durum, zaman damgası, sayaçlar).
4. `CURRENT.md`'yi güncelle.
5. `HANDOFF.md`'yi ez-yaz (devir notu şablonuna göre).
6. `SESSION_LOG.md`'ye giriş ekle.
7. `npm run plan:lint` çalıştır.
8. Kullanıcıya kısa devir özeti ver.

> Bağlam dolmaya yaklaşıyorsan (tahmini %80) **beklemeden** Oturum Bitiş Protokolü'nü çalıştır.

## TEKNOLOJİ YIĞINI (Yol A — Hızlı Başlangıç)

- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS + Framer Motion (PWA)
- **Backend/DB/Auth:** Supabase (PostgreSQL + Auth + Realtime + Storage + RLS + Edge Functions)
- **Sesli Odalar:** LiveKit Cloud
- **Grafikler:** Recharts (öğrenci/öğretmen), Apache ECharts (SuperAdmin)
- **State:** TanStack Query + Zustand
- **i18n:** TR + EN (tüm metinler çeviri dosyalarından)
