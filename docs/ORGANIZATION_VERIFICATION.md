# P2 Organizasyon — Doğrulama ve Demo Notları (T-0053)

> Kapsam: E-CLASS, E-GROUP, E-PERM, E-ADMIN-USER (T-0038 .. T-0052)
> Not: `T-0042` (sınıf konuşma kanalı) B-006 kararıyla **P3 / E-CHAT** kapsamına taşındı.

## 1. Kalite Kapıları

| Kontrol | Komut | Sonuç |
|---|---|---|
| Plan bütünlüğü | `npm run plan:lint` | ✅ temiz |
| TypeScript | `npm run typecheck` | ✅ 0 hata |
| ESLint | `npm run lint` | ✅ 0 uyarı/hata |
| Production build | `npm run build` | ✅ derlendi |
| RLS / migration denetimi | `npm run verify:rls` | ✅ 50 kontrol, 0 hata |

`verify:rls` veritabanı gerektirmeden migration dosyalarını tarar: 16 tabloda RLS +
policy varlığı, 7 SECURITY DEFINER yardımcı, 3 izin şablonu, constraint/FK/trigger
tanımları.

## 2. Eklenen Migration'lar

| Dosya | İçerik |
|---|---|
| `20261129_012_classes_table.sql` | classes constraint/index/trigger/RLS + invitations FK |
| `20261129_013_class_relations.sql` | class_teachers/class_students RLS + is_class_owner |
| `20261129_014_groups_table.sql` | groups constraint/index/trigger/RLS + invitations FK |
| `20261129_015_group_scope_rls.sql` | group_members RLS + role_in_group |
| `20261129_016_permission_profiles.sql` | tam izin matrisi + Junior/Standard/Lead |

## 3. API Envanteri

| Alan | Uçlar |
|---|---|
| Sınıflar | `GET/POST /api/classes`, `GET/PATCH/DELETE /api/classes/[id]` |
| Sınıf üyeleri | `POST /api/classes/[id]/members`, `DELETE /api/classes/[id]/members/[userId]` |
| Gruplar | `GET/POST /api/groups`, `GET/PATCH/DELETE /api/groups/[id]` |
| Grup üyeleri | `POST /api/groups/[id]/members`, `DELETE /api/groups/[id]/members/[userId]` |
| İzin profilleri | `GET /api/admin/permission-profiles`, `GET/PATCH /api/admin/teachers/[id]/permissions`, `GET /api/me/permissions` |
| Kullanıcılar | `GET /api/admin/users`, `POST /api/admin/users/bulk` |

## 4. UI Envanteri

| Sayfa | Açıklama |
|---|---|
| `/teacher/classes` | Sınıf listesi, arama/filtre, oluşturma, arşivleme |
| `/teacher/classes/[id]` | Sınıf düzenleme, üye ekleme/çıkarma |
| `/teacher/groups` | Grup listesi, oluşturma |
| `/teacher/groups/[id]` | Grup düzenleme, üye yönetimi |
| `/admin/users` | Kullanıcı tablosu, toplu rol/durum işlemleri |
| `/admin/permissions` | Şablon atama + özel izin matrisi editörü |

## 5. Manuel Demo Akışı (yerel Supabase stack ile)

1. **Öğretmen** olarak giriş yap → `/teacher/classes` → "Yeni Sınıf" (B1).
2. Detayda öğrenci e-postası ekle → öğrenci listede görünür; `teacher_students` kapsamı genişler.
3. Öğrenciyi çıkar → `class_students.left_at` dolar; yeniden ekle → aktifleşir.
4. Sınıfı arşivle → listede "Arşiv" rozeti; geri yükle.
5. `/teacher/groups` → grup oluştur, üye ekle; 25 kişilik kota (`max_group_size`) aşıldığında hata mesajı.
6. **SuperAdmin** `/admin/permissions` → öğretmen seç → Junior şablonu ata → öğretmenle grup oluşturma/çağrı izinleri kısıtlanır.
7. `/admin/users` → kullanıcı seç → toplu "Askıya al" → durum rozeti güncellenir, audit kaydı oluşur.

## 6. Bilinen Sınırlar

- Bu ortamda Docker/Postgres çalışmadığı için RLS doğrulaması **statik** yapıldı;
  canlı politika testleri yerel stack ayağa kaldırıldığında tekrarlanmalı.
- Birim test altyapısı (Vitest/Jest) projede henüz yok; doğrulama typecheck/lint/build
  ve `verify:rls` üzerinden yürütüldü.
- `T-0042` mesajlaşma tablolarına (T-0054/T-0055) bağımlı olduğundan P3'te ele alınacak.
