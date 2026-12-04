export type RankAnimationTier = "static" | "shimmer" | "animated";

export interface RankTier {
  level: number;
  name: string;
  shortName: string;
  hex: string;
  isGradient?: boolean;
  bannerGradient: string;
  badgeBg: string;
  badgeText: string;
  ringStyle: string;
  minXp: number;
  themeLabel: string;
  perk: string;
  animationTier: RankAnimationTier;
  animationLabel: string;
  effectName: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    level: 1,
    name: "Bronz",
    shortName: "Bronz",
    hex: "#CD7F32",
    bannerGradient: "linear-gradient(135deg, #6E3F16 0%, #CD7F32 52%, #9C5A1E 100%)",
    badgeBg: "rgba(205, 127, 50, 0.22)",
    badgeText: "#FFE8CF",
    ringStyle: "linear-gradient(135deg, #8C511B, #CD7F32, #E6A463)",
    minXp: 0,
    themeLabel: "Mat bakır kalkan, taş doku",
    perk: "Profil rozeti ve ilk avatar çerçevesi açılır",
    animationTier: "static",
    animationLabel: "Statik",
    effectName: "Taş & Bakır Kıvılcımı",
  },
  {
    level: 2,
    name: "Gümüş",
    shortName: "Gümüş",
    hex: "#C0C0C0",
    bannerGradient: "linear-gradient(135deg, #525963 0%, #C0C0C0 55%, #848C96 100%)",
    badgeBg: "rgba(192, 192, 192, 0.24)",
    badgeText: "#F8FAFC",
    ringStyle: "linear-gradient(135deg, #7A828C, #C0C0C0, #F1F5F9)",
    minXp: 5_000,
    themeLabel: "Parlak metal, yıldızlı kalkan",
    perk: "Haftalık ilerleme istatistikleri paneli açılır",
    animationTier: "static",
    animationLabel: "Statik",
    effectName: "Gümüş Yıldız Parıltısı",
  },
  {
    level: 3,
    name: "Altın",
    shortName: "Altın",
    hex: "#FFD700",
    bannerGradient: "linear-gradient(135deg, #8B6508 0%, #DAA520 42%, #FFD700 100%)",
    badgeBg: "rgba(255, 215, 0, 0.24)",
    badgeText: "#FFF9D6",
    ringStyle: "linear-gradient(135deg, #B8860B, #FFD700, #FFF3A1)",
    minXp: 15_000,
    themeLabel: "Altın taç, parlayan kenarlar",
    perk: "Platformun tema ve renk seçenekleri açılır",
    animationTier: "static",
    animationLabel: "Statik + Kenar Işıltısı",
    effectName: "Altın Taç Işıması",
  },
  {
    level: 4,
    name: "Platin",
    shortName: "Platin",
    hex: "#5FD3C8",
    bannerGradient: "linear-gradient(135deg, #1E5458 0%, #5FD3C8 55%, #A6ECE5 100%)",
    badgeBg: "rgba(95, 211, 200, 0.24)",
    badgeText: "#E6FFFC",
    ringStyle: "linear-gradient(135deg, #32938B, #5FD3C8, #D9FFFB)",
    minXp: 35_000,
    themeLabel: "Soğuk turkuaz-gümüş, geometrik kanatlı rozet",
    perk: 'Ödevlerde 1 kez "ek süre jokeri" hakkı',
    animationTier: "shimmer",
    animationLabel: "Hafif Parıltı",
    effectName: "Turkuaz Kristal Pırıltısı",
  },
  {
    level: 5,
    name: "Zümrüt",
    shortName: "Zümrüt",
    hex: "#50C878",
    bannerGradient: "linear-gradient(135deg, #124C2B 0%, #2E8B57 45%, #50C878 100%)",
    badgeBg: "rgba(80, 200, 120, 0.24)",
    badgeText: "#E6FFF0",
    ringStyle: "linear-gradient(135deg, #1E6B40, #50C878, #A8F2C1)",
    minXp: 65_000,
    themeLabel: "Yeşil kristal, yaprak motifleri",
    perk: '"Seri kalkanı": günlük çalışma serisi 1 gün kaçırılsa bozulmaz',
    animationTier: "shimmer",
    animationLabel: "Hafif Parıltı",
    effectName: "Zümrüt Yaprak Parlaması",
  },
  {
    level: 6,
    name: "Safir",
    shortName: "Safir",
    hex: "#0F52BA",
    bannerGradient: "linear-gradient(135deg, #061D4A 0%, #0F52BA 52%, #3B82F6 100%)",
    badgeBg: "rgba(15, 82, 186, 0.35)",
    badgeText: "#DBEAFE",
    ringStyle: "linear-gradient(135deg, #082F70, #0F52BA, #7CB3FF)",
    minXp: 110_000,
    themeLabel: "Derin mavi, dalga ve su efekti",
    perk: "Arkadaşlarına meydan okuma (düello) modu açılır",
    animationTier: "shimmer",
    animationLabel: "Hafif Parıltı",
    effectName: "Safir Dalga Efekti",
  },
  {
    level: 7,
    name: "Yakut",
    shortName: "Yakut",
    hex: "#E0115F",
    bannerGradient: "linear-gradient(135deg, #540423 0%, #B80C4D 45%, #E0115F 100%)",
    badgeBg: "rgba(224, 17, 95, 0.3)",
    badgeText: "#FFE4EE",
    ringStyle: "linear-gradient(135deg, #7A0633, #E0115F, #FF85B3)",
    minXp: 175_000,
    themeLabel: "Kırmızı kristal, alev efekti",
    perk: "Hafta sonları çift XP kazanma etkinliği",
    animationTier: "shimmer",
    animationLabel: "Hafif Parıltı",
    effectName: "Yakut Kıvılcım Alevi",
  },
  {
    level: 8,
    name: "Elmas",
    shortName: "Elmas",
    hex: "#B9F2FF",
    bannerGradient: "linear-gradient(135deg, #1E6378 0%, #57C1DC 48%, #B9F2FF 100%)",
    badgeBg: "rgba(185, 242, 255, 0.25)",
    badgeText: "#F0FCFF",
    ringStyle: "linear-gradient(135deg, #3DA7C4, #B9F2FF, #FFFFFF)",
    minXp: 260_000,
    themeLabel: "Buz kristali, parıltı animasyonu",
    perk: "Animasyonlu avatar çerçevesi, liderlik tablosunda öne çıkma",
    animationTier: "animated",
    animationLabel: "Canlı Animasyon",
    effectName: "Buz Kırılması & Prizma",
  },
  {
    level: 9,
    name: "Ametist (Usta)",
    shortName: "Ametist",
    hex: "#9B30FF",
    bannerGradient: "linear-gradient(135deg, #270847 0%, #6A1B9A 48%, #9B30FF 100%)",
    badgeBg: "rgba(155, 48, 255, 0.3)",
    badgeText: "#F5E8FF",
    ringStyle: "linear-gradient(135deg, #4B0C80, #9B30FF, #E0B3FF)",
    minXp: 380_000,
    themeLabel: "Mor galaksi, yıldız tozu",
    perk: "Mentor yetkisi: diğer öğrencilerin sorularını cevaplayabilir, soru önerebilir",
    animationTier: "animated",
    animationLabel: "Canlı Animasyon",
    effectName: "Galaksi Yıldız Tozu",
  },
  {
    level: 10,
    name: "Efsane",
    shortName: "Efsane",
    hex: "#FFD700 → #FF2E93 → #00E5FF",
    isGradient: true,
    bannerGradient: "linear-gradient(125deg, #FFD700 0%, #FF2E93 50%, #00E5FF 100%)",
    badgeBg: "rgba(255, 46, 147, 0.28)",
    badgeText: "#FFFFFF",
    ringStyle: "conic-gradient(from 0deg, #FFD700, #FF2E93, #00E5FF, #FFD700)",
    minXp: 550_000,
    themeLabel: "Holografik, ışıldayan taç, yanıp sönen aura",
    perk: '"Şeref Duvarı"nda isim, özel unvan, başarı sertifikası',
    animationTier: "animated",
    animationLabel: "Holografik Aura",
    effectName: "Holografik Süpernova",
  },
];

/**
 * Teachers and SuperAdmins do not participate in student XP levels/ranks.
 */
export function isExemptFromStudentRank(roles: readonly string[] | undefined | null): boolean {
  if (!roles || roles.length === 0) return false;
  return roles.includes("SUPER_ADMIN") || roles.includes("TEACHER");
}

export function formatXp(xp: number | undefined | null): string {
  return Math.max(0, Math.floor(xp || 0)).toLocaleString("tr-TR");
}

export function getRankProgress(xpPoints: number): {
  current: RankTier;
  next: RankTier | null;
  progressPct: number;
  xpToNext: number;
} {
  const safeXp = Math.max(0, Math.floor(xpPoints || 0));
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (safeXp >= tier.minXp) {
      current = tier;
    }
  }
  const next = RANK_TIERS.find((t) => t.level === current.level + 1) || null;
  if (!next) {
    return { current, next: null, progressPct: 100, xpToNext: 0 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const gained = safeXp - current.minXp;
  const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  return {
    current,
    next,
    progressPct,
    xpToNext: Math.max(0, next.minXp - safeXp),
  };
}
