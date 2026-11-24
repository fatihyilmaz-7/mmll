import os

DOCS_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab/docs"
ASSETS_DIR = "/Users/fatihyilmaz/Desktop/MyMultiLangLab/assets/event-defaults"

# 1. ASSUMPTIONS.md
assumptions_content = """# Varsayımlar (ASSUMPTIONS)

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
"""

with open(os.path.join(DOCS_DIR, "ASSUMPTIONS.md"), "w", encoding="utf-8") as f:
    f.write(assumptions_content)
print("Created docs/ASSUMPTIONS.md")

# 2. SVGs in assets/event-defaults/
svgs = {
    "game.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="100%" height="100%">
  <defs>
    <linearGradient id="bgGame" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4F46E5" />
      <stop offset="100%" stop-color="#1E1B4B" />
    </linearGradient>
    <filter id="glowGame" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
  <rect width="800" height="450" rx="16" fill="url(#bgGame)"/>
  <title>Game Event Default Cover</title>
  <desc>Video game controller with score stars and trophy in indigo theme</desc>
  <g transform="translate(250, 110)" filter="url(#glowGame)">
    <!-- Gamepad Body -->
    <rect x="30" y="50" width="240" height="130" rx="60" fill="#6366F1" />
    <path d="M 50 180 C 40 230, 90 240, 110 200 L 130 180 Z" fill="#4338CA" />
    <path d="M 250 180 C 260 230, 210 240, 190 200 L 170 180 Z" fill="#4338CA" />
    <!-- D-Pad -->
    <rect x="75" y="95" width="40" height="14" rx="4" fill="#C7D2FE" />
    <rect x="88" y="82" width="14" height="40" rx="4" fill="#C7D2FE" />
    <!-- Action Buttons -->
    <circle cx="205" cy="90" r="10" fill="#34D399" />
    <circle cx="225" cy="110" r="10" fill="#F87171" />
    <circle cx="185" cy="110" r="10" fill="#60A5FA" />
    <circle cx="205" cy="130" r="10" fill="#FBBF24" />
    <!-- Center screen / logo -->
    <rect x="135" y="100" width="30" height="20" rx="6" fill="#1E1B4B" />
  </g>
  <!-- Stars -->
  <polygon points="170,80 175,95 190,95 178,105 182,120 170,110 158,120 162,105 150,95 165,95" fill="#FDE047" opacity="0.9"/>
  <polygon points="630,90 634,102 646,102 636,110 640,122 630,114 620,122 624,110 614,102 626,102" fill="#FDE047" opacity="0.8"/>
  <polygon points="610,320 614,332 626,332 616,340 620,352 610,344 600,352 604,340 594,332 606,332" fill="#FDE047" opacity="0.85"/>
  <text x="400" y="380" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF" text-anchor="middle" letter-spacing="1">ENGLISH GAME EVENT</text>
  <text x="400" y="410" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="16" font-weight="500" fill="#A5B4FC" text-anchor="middle">Challenge, Practice and Compete</text>
</svg>""",

    "film.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="100%" height="100%">
  <defs>
    <linearGradient id="bgFilm" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4338CA" />
      <stop offset="100%" stop-color="#0F172A" />
    </linearGradient>
    <filter id="glowFilm" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
  <rect width="800" height="450" rx="16" fill="url(#bgFilm)"/>
  <title>Film Event Default Cover</title>
  <desc>Film clapperboard with popcorn and movie strip in purple theme</desc>
  <g transform="translate(270, 90)" filter="url(#glowFilm)">
    <!-- Clapperboard Base -->
    <rect x="20" y="80" width="220" height="150" rx="12" fill="#1E293B" stroke="#6366F1" stroke-width="4"/>
    <!-- Clapper Lines -->
    <line x1="20" y1="130" x2="240" y2="130" stroke="#475569" stroke-width="2"/>
    <line x1="20" y1="180" x2="240" y2="180" stroke="#475569" stroke-width="2"/>
    <text x="40" y="112" font-family="monospace" font-size="16" fill="#94A3B8" font-weight="bold">SCENE: 01</text>
    <text x="140" y="112" font-family="monospace" font-size="16" fill="#94A3B8" font-weight="bold">TAKE: 04</text>
    <text x="40" y="162" font-family="sans-serif" font-size="18" fill="#F8FAFC" font-weight="bold">MOVIE NIGHT</text>
    <!-- Top Angled Clapper Stick -->
    <g transform="rotate(-14, 20, 80)">
      <rect x="20" y="45" width="220" height="32" rx="6" fill="#1E293B" stroke="#6366F1" stroke-width="3"/>
      <polygon points="35,45 60,45 45,77 20,77" fill="#F8FAFC"/>
      <polygon points="85,45 110,45 95,77 70,77" fill="#F8FAFC"/>
      <polygon points="135,45 160,45 145,77 120,77" fill="#F8FAFC"/>
      <polygon points="185,45 210,45 195,77 170,77" fill="#F8FAFC"/>
    </g>
  </g>
  <!-- Film Strip Accent -->
  <g transform="translate(560, 200) rotate(15)" opacity="0.6">
    <rect x="0" y="0" width="160" height="50" rx="6" fill="#0F172A" stroke="#818CF8" stroke-width="2"/>
    <rect x="10" y="10" width="20" height="14" fill="#E2E8F0"/>
    <rect x="40" y="10" width="20" height="14" fill="#E2E8F0"/>
    <rect x="70" y="10" width="20" height="14" fill="#E2E8F0"/>
    <rect x="100" y="10" width="20" height="14" fill="#E2E8F0"/>
    <rect x="130" y="10" width="20" height="14" fill="#E2E8F0"/>
  </g>
  <text x="400" y="380" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF" text-anchor="middle" letter-spacing="1">CINEMA &amp; DISCUSSION</text>
  <text x="400" y="410" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="16" font-weight="500" fill="#C7D2FE" text-anchor="middle">Watch, Listen and Analyze</text>
</svg>""",

    "speaking.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="100%" height="100%">
  <defs>
    <linearGradient id="bgSpeaking" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3730A3" />
      <stop offset="100%" stop-color="#064E3B" />
    </linearGradient>
    <filter id="glowSpeaking" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
  <rect width="800" height="450" rx="16" fill="url(#bgSpeaking)"/>
  <title>Speaking Club Event Default Cover</title>
  <desc>Microphone with audio sound waves and conversation speech bubbles in emerald indigo theme</desc>
  <g transform="translate(340, 90)" filter="url(#glowSpeaking)">
    <!-- Speech Bubbles Background -->
    <path d="M -80 30 C -80 -10, -20 -10, -20 30 C -20 60, -60 60, -70 75 L -65 60 C -80 60, -80 45, -80 30 Z" fill="#10B981" opacity="0.8"/>
    <path d="M 120 40 C 120 0, 180 0, 180 40 C 180 70, 140 70, 130 85 L 135 70 C 120 70, 120 55, 120 40 Z" fill="#6366F1" opacity="0.85"/>
    <!-- Microphone Stand -->
    <line x1="60" y1="170" x2="60" y2="230" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/>
    <path d="M 20 230 L 100 230" stroke="#E2E8F0" stroke-width="10" stroke-linecap="round"/>
    <!-- U-Shape Holder -->
    <path d="M 25 110 C 25 180, 95 180, 95 110" fill="none" stroke="#E2E8F0" stroke-width="8" stroke-linecap="round"/>
    <!-- Microphone Body -->
    <rect x="40" y="40" width="40" height="90" rx="20" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="4"/>
    <line x1="40" y1="75" x2="80" y2="75" stroke="#94A3B8" stroke-width="3"/>
    <line x1="40" y1="90" x2="80" y2="90" stroke="#94A3B8" stroke-width="3"/>
    <circle cx="60" cy="58" r="5" fill="#34D399"/>
  </g>
  <!-- Sound Waves Left & Right -->
  <path d="M 270 150 A 50 50 0 0 0 270 210" fill="none" stroke="#6EE7B7" stroke-width="6" stroke-linecap="round" opacity="0.9"/>
  <path d="M 240 130 A 80 80 0 0 0 240 230" fill="none" stroke="#6EE7B7" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
  <path d="M 530 150 A 50 50 0 0 1 530 210" fill="none" stroke="#6EE7B7" stroke-width="6" stroke-linecap="round" opacity="0.9"/>
  <path d="M 560 130 A 80 80 0 0 1 560 230" fill="none" stroke="#6EE7B7" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
  <text x="400" y="380" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF" text-anchor="middle" letter-spacing="1">SPEAKING CLUB</text>
  <text x="400" y="410" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="16" font-weight="500" fill="#A7F3D0" text-anchor="middle">Live Voice Conversation &amp; Fluency Practice</text>
</svg>""",

    "lesson.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="100%" height="100%">
  <defs>
    <linearGradient id="bgLesson" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E1B4B" />
      <stop offset="100%" stop-color="#312E81" />
    </linearGradient>
    <filter id="glowLesson" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
  <rect width="800" height="450" rx="16" fill="url(#bgLesson)"/>
  <title>Lesson Event Default Cover</title>
  <desc>Open book, lightbulb idea and pencil in indigo academic theme</desc>
  <g transform="translate(280, 100)" filter="url(#glowLesson)">
    <!-- Open Book -->
    <path d="M 120 180 C 70 170, 20 175, 10 185 L 10 90 C 20 80, 70 75, 120 85 Z" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="3"/>
    <path d="M 120 180 C 170 170, 220 175, 230 185 L 230 90 C 220 80, 170 75, 120 85 Z" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="3"/>
    <!-- Book Spine -->
    <line x1="120" y1="85" x2="120" y2="185" stroke="#6366F1" stroke-width="5"/>
    <!-- Page text lines -->
    <line x1="30" y1="110" x2="95" y2="110" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="30" y1="130" x2="95" y2="130" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="30" y1="150" x2="80" y2="150" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="145" y1="110" x2="210" y2="110" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="145" y1="130" x2="210" y2="130" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="145" y1="150" x2="195" y2="150" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <!-- Floating Lightbulb Above Book -->
    <g transform="translate(100, -10)">
      <path d="M 20 50 C 5 40, 5 20, 20 10 C 35 20, 35 40, 20 50 Z" fill="#FBBF24"/>
      <rect x="15" y="52" width="10" height="6" rx="2" fill="#E2E8F0"/>
      <!-- Rays -->
      <line x1="20" y1="0" x2="20" y2="-8" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
      <line x1="36" y1="6" x2="42" y2="1" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
      <line x1="4" y1="6" x2="-2" y2="1" stroke="#FDE047" stroke-width="3" stroke-linecap="round"/>
    </g>
  </g>
  <!-- Diagonal Pencil -->
  <g transform="translate(560, 210) rotate(-35)">
    <rect x="0" y="0" width="12" height="70" fill="#F59E0B" rx="2"/>
    <polygon points="0,0 12,0 6,-15" fill="#FCD34D"/>
    <polygon points="4,-10 8,-10 6,-15" fill="#1E293B"/>
    <rect x="0" y="65" width="12" height="15" fill="#F43F5E" rx="2"/>
    <rect x="0" y="62" width="12" height="6" fill="#CBD5E1"/>
  </g>
  <text x="400" y="380" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="28" font-weight="700" fill="#FFFFFF" text-anchor="middle" letter-spacing="1">LIVE LESSON &amp; WORKSHOP</text>
  <text x="400" y="410" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="16" font-weight="500" fill="#C7D2FE" text-anchor="middle">Grammar, Structure and Guided Learning</text>
</svg>"""
}

for name, content in svgs.items():
    with open(os.path.join(ASSETS_DIR, name), "w", encoding="utf-8") as f:
        f.write(content)
print(f"Created 4 default SVG assets in {ASSETS_DIR}")
