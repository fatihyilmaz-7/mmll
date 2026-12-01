# LangRoom Ölçekleme Stratejisi (Scaling Playbook)

> **Task:** T-0155 | **Stack:** Next.js 14 (Vercel) + Supabase PostgreSQL 16 + LiveKit Cloud

## 1. Büyüme Aşamaları ve Mimari Eşik Değerleri

| Aşama | Aktif Kullanıcı | Eşzamanlı Sesli Oda | Altyapı Konfigürasyonu |
|---|---|---|---|
| **Pilot (Faz 1)** | 50 – 500 | 5 – 20 kişi | Vercel Pro + Supabase Pro (EU-Central-1) + LiveKit Cloud Starter |
| **Büyüme (Faz 2)** | 500 – 5.000 | 50 – 300 kişi | Supabase Compute XL + PgBouncer Transaction Pooling + `mv_topic_performance_daily` 15 dk cron |
| **Kurumsal (Faz 3)** | 5.000 – 50.000+ | 300 – 3.000 kişi | Supabase Read Replicas (analitik sorgular replica'ya), LiveKit Multi-Region Mesh/Cluster, Redis Rate Limit |

## 2. Veri Tabanı Optimizasyonu
- **Partitioning:** `activity_events` ve `audit_logs` tabloları 10M satırı geçtiğinde aylık `RANGE (created_at)` partition'a geçirilir.
- **Materialized Views:** Öğretmen ve SuperAdmin panelleri canlı ham tablolara değil `topic_performance_daily` ve `platform_daily_stats` özet tablolarına sorgu atar (`POST /api/admin/analytics/aggregate`).
- **RLS Performansı:** Tüm `SECURITY DEFINER` yardımcı fonksiyonları (`is_super_admin`, `can_teacher_access_student`, `can_view_event`) `STABLE` işaretli ve indeksli kolonlarla çalışır.

## 3. Yol B (NestJS + Self-Host LiveKit) Geçiş Tetikleyicileri
Veri şeması tamamen standart PostgreSQL 16 olduğundan aşağıdaki eşiklerden biri aşıldığında sıfır veri kaybı ile Yol B'ye geçilebilir:
1. LiveKit Cloud aylık dakika maliyeti self-hosted Kubernetes cluster maliyetinin 2.5 katını aştığında.
2. Özel kurumsal on-premise / tek kiracılı (dedicated VPC) müşteri talebi doğduğunda.
