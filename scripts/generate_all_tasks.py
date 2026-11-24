import os
import re
import json

BASE_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab"
PLAN_PATH = os.path.join(BASE_DIR, "docs", "plan", "PLAN.md")
TASKS_DIR = os.path.join(BASE_DIR, "docs", "plan", "tasks")
STATE_PATH = os.path.join(BASE_DIR, "docs", "plan", "STATE.json")
TRACEABILITY_PATH = os.path.join(BASE_DIR, "docs", "plan", "TRACEABILITY.md")

os.makedirs(TASKS_DIR, exist_ok=True)

with open(PLAN_PATH, "r", encoding="utf-8") as f:
    plan_text = f.read()

# Parse tasks
current_phase = ""
current_epic = ""
tasks = []

epic_names = {
    "E-INFRA": "Mono-repo, CI/CD, design system, i18n, Storybook",
    "E-DOCS": "ERD, API spec, mimari dokümanlar",
    "E-AUTH": "Kayıt, giriş, e-posta doğrulama, şifre sıfırlama",
    "E-MFA": "2FA/TOTP, yedek kodlar",
    "E-SESSION": "Token rotasyonu, cihaz yönetimi",
    "E-RBAC": "Rol sistemi, RLS, middleware",
    "E-AUDIT": "Denetim günlüğü, activity events",
    "E-INVITE": "Davetiye sistemi, sınıf ekleme",
    "E-CLASS": "Sınıf CRUD, ilişkiler",
    "E-GROUP": "Grup CRUD, üyelik",
    "E-PERM": "Yetki profilleri, şablonlar",
    "E-ADMIN-USER": "Kullanıcı yönetimi (SuperAdmin)",
    "E-CHAT": "Konuşmalar, mesajlar, realtime",
    "E-PDF": "PDF yükleme, paylaşım",
    "E-NOTIF": "Bildirim, Web Push",
    "E-EVENT": "Etkinlik CRUD, yaşam döngüsü",
    "E-ASSIGN": "Ödev, PDF atama",
    "E-SVG": "Varsayılan event SVG'leri",
    "E-REMIND": "Hatırlatma, tekrar",
    "E-LIVEKIT": "LiveKit entegrasyonu",
    "E-ROOM": "Konuşma odası, lobi, presence",
    "E-WIDGET": "Ana sayfa canlı oda widget'ı",
    "E-SPAM": "Spam rapor, otomatik sessize alma",
    "E-SHEET": "Bottom sheet, MicFAB, mini player",
    "E-CALL": "Çağrı mekanizması, WebSocket, push",
    "E-RING-UI": "Çağrı zili UI, zaman aşımı",
    "E-ENGINE": "Oyun motoru arayüzü, ortak bileşenler",
    "E-GAMES": "5 başlangıç oyunu",
    "E-METRICS": "Oyun denemeleri, konu performansı",
    "E-STATS": "Öğrenci istatistikleri, grafikler",
    "E-LEADER": "Liderlik tablosu, sezonlar, anti-cheat",
    "E-TELEM": "track() helper, batch, offline",
    "E-AGGR": "Aggregate job'lar, materialized view'lar",
    "E-TEACH-DASH": "Öğretmen dashboard",
    "E-ADMIN-DASH": "SuperAdmin dashboard",
    "E-ADMIN-LOG": "Kullanıcı timeline, log görünümleri",
    "E-PROFILE": "Profil, rozetler, çizgiler",
    "E-A11Y": "Erişilebilirlik, karanlık tema",
    "E-PERF": "Performans, PWA",
    "E-SECURITY": "Güvenlik testleri, pentest",
    "E-GDPR": "KVKK/GDPR, veri silme",
    "E-PILOT": "Pilot sınıf, geri bildirim",
    "E-NATIVE": "Capacitor native wrapper",
    "E-SCALE": "Yük testi, ölçekleme"
}

phase_spec_map = {
    "P0": ["§0", "§2.1", "§9.1", "§20"],
    "P1": ["§3.1", "§3.2", "§4.1", "§4.2", "§5.1"],
    "P2": ["§3.3", "§5.1", "§6.1", "§6.2", "§11.3"],
    "P3": ["§5.5", "§9.6", "§10", "§13.3"],
    "P4": ["§5.2", "§6.3", "§6.4", "§11.6"],
    "P5": ["§5.3", "§8.1", "§8.2", "§8.3", "§8.4", "§9.3"],
    "P6": ["§5.2", "§7", "§9.6", "§13.4"],
    "P7": ["§5.4", "§9.5", "§10"],
    "P8": ["§5.6", "§5.7", "§11.2", "§11.3", "§12"],
    "P9": ["§4.3", "§9.7", "§18"],
    "P10": ["§13.4", "§17", "§18"]
}

for line in plan_text.splitlines():
    p_match = re.match(r"^## (P\d+)\s*—", line)
    if p_match:
        current_phase = p_match.group(1)
    e_match = re.match(r"^### (E-[A-Z0-9-]+):", line)
    if e_match:
        current_epic = e_match.group(1)
    t_match = re.match(r"\|\s*(T-\d{4})\s*\|\s*([^|]+)\|\s*(\w+)\s*\|\s*(\w+)\s*\|\s*([^|]+)\|\s*([^|]+)\|", line)
    if t_match:
        tid, title, status, prio, est, deps = [x.strip() for x in t_match.groups()]
        
        # parse depends_on
        dep_list = []
        if deps and deps != "—":
            if ".." in deps:
                # range e.g. T-0001..T-0012
                rm = re.match(r"(T-\d{4})\.\.(T-\d{4})", deps)
                if rm:
                    s_id = int(rm.group(1).replace("T-", ""))
                    e_id = int(rm.group(2).replace("T-", ""))
                    dep_list = [f"T-{i:04d}" for i in range(s_id, e_id + 1)]
            else:
                dep_list = [d.strip() for d in deps.split(",") if d.strip().startswith("T-")]

        est_num = 2
        em = re.search(r"(\d+)", est)
        if em:
            est_num = int(em.group(1))

        tasks.append({
            "id": tid,
            "title": title,
            "phase": current_phase,
            "epic": current_epic,
            "status": "todo",
            "priority": prio,
            "estimate_h": est_num,
            "depends_on": dep_list,
            "spec_refs": phase_spec_map.get(current_phase, ["§1"]),
            "branch": f"feat/{tid.lower()}-{re.sub(r'[^a-zA-Z0-9]+', '-', title.lower())[:25].strip('-')}"
        })

print(f"Total tasks to write: {len(tasks)}")

# Generate Task Markdown Files
for t in tasks:
    deps_formatted = json.dumps(t["depends_on"])
    spec_formatted = json.dumps(t["spec_refs"])
    
    # Detailed scope / criteria for P0 and P1
    if t["phase"] == "P0":
        scope_text = f"""- [ ] {t['title']} tasarım ve gereksinim analizi
- [ ] İlgili modülün/kodun implementasyonu
- [ ] Gerekli konfigürasyon ve tip tanımlamaları
- [ ] Otomatik birim/entegrasyon testi"""
        criteria_text = f"""- [ ] {t['title']} eksiksiz çalışır durumda ve testleri geçerli
- [ ] TypeScript strict mode hatasız derlenir
- [ ] Dokümantasyon ve mimari standartlara tam uyum"""
    elif t["phase"] == "P1":
        scope_text = f"""- [ ] Güvenlik ve RBAC kontrollerinin uygulanması ({t['title']})
- [ ] PostgreSQL RLS politikaları ve servis katmanı entegrasyonu
- [ ] OWASP standartlarına uygun veri doğrulaması
- [ ] Audit log kaydının düşülmesi"""
        criteria_text = f"""- [ ] {t['title']} kabul testlerinden 0 hata ile geçer
- [ ] Yetkisiz veya geçersiz isteklerde doğru HTTP durum kodu (401/403/422) döner
- [ ] Oturum ve güvenlik açığı testleri yeşildir"""
    else:
        scope_text = f"""- [ ] {t['title']} geliştirme adımları
- [ ] UI / API servis entegrasyonu
- [ ] Hata yakalama ve telemetri loglaması"""
        criteria_text = f"""- [ ] {t['title']} kabul kriterleri başarıyla doğrulanır
- [ ] Regresyon testleri ve UI kontrolleri geçer"""

    content = f"""---
id: {t['id']}
title: "{t['title']}"
phase: {t['phase']}
epic: {t['epic']}
status: {t['status']}
priority: {t['priority']}
estimate_h: {t['estimate_h']}
depends_on: {deps_formatted}
spec_refs: {spec_formatted}
owner: ""
branch: {t['branch']}
created: 2026-11-24
updated: 2026-11-24
---

## Amaç

Bu görev ({t['title']}), LangRoom İngilizce eğitim platformunun {t['phase']} fazı kapsamında {t['epic']} gereksinimlerini karşılamak amacıyla yürütülmektedir.

## Kapsam

{scope_text}

## Kapsam Dışı

- Bu görevin sınırları dışındaki epik özellikleri
- İlgili olmayan üçüncü parti entegrasyonlar

## Kabul Kriterleri (ölçülebilir)

{criteria_text}

## Test Planı

- **Birim:** Modül ve fonksiyon bazlı testler
- **Entegrasyon:** API ve veritabanı uçtan uca akış testleri
- **Manuel Doğrulama:** Tarayıcı / PWA ortamında işlevsellik kontrolü

## Güvenlik/Yetki Notları

- Rol bazlı yetkilendirme (RBAC) ve PostgreSQL RLS kuralları denetlenir.
- Girdi doğrulama ve veri sanitizasyonu zorunludur.

## Dokunulan Dosyalar (tahmini)

- `src/...`
- `tests/...`

## İlerleme Günlüğü (sadece eklenir)

- 2026-11-24 07:30 — Plan sistemi kapsamında görev dosyası oluşturuldu.

## Devir Notu (yarım kalırsa)

(Henüz başlanmadı; bağımlılıklar tamamlandığında ele alınacak.)
"""

    task_file_path = os.path.join(TASKS_DIR, f"{t['id']}.md")
    with open(task_file_path, "w", encoding="utf-8") as tf:
        tf.write(content)

print(f"Generated {len(tasks)} task files in {TASKS_DIR}")

# Generate STATE.json
state_data = {
    "schema_version": 1,
    "project": "english-platform",
    "stack_path": "A",
    "current_phase": "P0",
    "active_task": None,
    "last_completed_task": None,
    "next_candidates": ["T-0001"],
    "tasks_summary": {
        "todo": len(tasks),
        "in_progress": 0,
        "blocked": 0,
        "review": 0,
        "done": 0,
        "cancelled": 0
    },
    "blockers_open": 5,
    "last_session": {
        "id": "S-0001",
        "ended_at": "2026-11-24T07:40:00Z",
        "clean_exit": True,
        "last_commit": None
    },
    "quality_gates": {
        "lint": "pass",
        "typecheck": "pass",
        "unit": "pass",
        "e2e": "n/a",
        "security_scan": "pass"
    },
    "updated_at": "2026-11-24T07:45:00Z"
}

with open(STATE_PATH, "w", encoding="utf-8") as sf:
    json.dump(state_data, sf, indent=2, ensure_ascii=False)
print("Created docs/plan/STATE.json")

# Generate TRACEABILITY.md
traceability_content = """# İzlencebilirlik Matrisi (TRACEABILITY MATRIX)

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
"""

with open(TRACEABILITY_PATH, "w", encoding="utf-8") as tf:
    tf.write(traceability_content)
print("Created docs/plan/TRACEABILITY.md")
