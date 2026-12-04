export type GameTopicKey =
  | "ALL"
  | "Simple Past"
  | "Phrasal Verbs"
  | "Prepositions"
  | "Conditionals"
  | "Business English"
  | "IELTS Academic"
  | "Travel & Daily";

export type CefrFilter = "ALL" | "A1" | "A2" | "B1" | "B2" | "C1";

export interface ArcadeChallenge {
  id: string;
  topic: Exclude<GameTopicKey, "ALL">;
  cefr: Exclude<CefrFilter, "ALL">;
  prompt: string;
  shortClue: string;
  correct: string;
  distractors: [string, string, string];
  word: string;
  translation: string;
  example: string;
}

export const GAME_TOPICS: Array<{ key: GameTopicKey; label: string }> = [
  { key: "ALL", label: "Tüm Konular (Karma)" },
  { key: "Simple Past", label: "Simple Past & Irregular Verbs" },
  { key: "Phrasal Verbs", label: "Phrasal Verbs" },
  { key: "Prepositions", label: "Prepositions (in/on/at/by)" },
  { key: "Conditionals", label: "Conditionals & Modals" },
  { key: "Business English", label: "Business & Tech English" },
  { key: "IELTS Academic", label: "IELTS Academic Vocabulary" },
  { key: "Travel & Daily", label: "Travel & Daily Speaking" },
];

export const ARCADE_CHALLENGES: ArcadeChallenge[] = [
  // Simple Past & Irregular Verbs
  {
    id: "sp-1",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "Yesterday we ___ the early flight to London.",
    shortClue: "V2 of CATCH (yakalamak)",
    correct: "caught",
    distractors: ["catched", "catching", "catches"],
    word: "catch -> caught",
    translation: "yakalamak (düzensiz fiil)",
    example: "We caught the early flight to London.",
  },
  {
    id: "sp-2",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "Ms. Claire ___ us phrasal verbs last week.",
    shortClue: "V2 of TEACH (öğretmek)",
    correct: "taught",
    distractors: ["teached", "teach", "teaching"],
    word: "teach -> taught",
    translation: "öğretmek (düzensiz fiil)",
    example: "Ms. Claire taught us phrasal verbs.",
  },
  {
    id: "sp-3",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "She ___ a brand-new dictionary for school.",
    shortClue: "V2 of BUY (satın almak)",
    correct: "bought",
    distractors: ["buyed", "brought", "buying"],
    word: "buy -> bought",
    translation: "satın almak (düzensiz fiil)",
    example: "She bought a brand-new dictionary.",
  },
  {
    id: "sp-4",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "Did you ___ the email from our instructor?",
    shortClue: "Did + V1 (görmek)",
    correct: "see",
    distractors: ["saw", "seen", "seeing"],
    word: "Did + V1 (see)",
    translation: "Soru cümlesinde Did sonrası yalın fiil",
    example: "Did you see the email from our instructor?",
  },
  {
    id: "sp-5",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "He ___ three academic essays last month.",
    shortClue: "V2 of WRITE (yazmak)",
    correct: "wrote",
    distractors: ["writed", "written", "writes"],
    word: "write -> wrote",
    translation: "yazmak (düzensiz fiil)",
    example: "He wrote three academic essays.",
  },
  {
    id: "sp-6",
    topic: "Simple Past",
    cefr: "B1",
    prompt: "The startup ___ into a global company in five years.",
    shortClue: "V2 of GROW (büyümek)",
    correct: "grew",
    distractors: ["growed", "grown", "grows"],
    word: "grow -> grew",
    translation: "büyümek / gelişmek",
    example: "The startup grew into a global company.",
  },
  {
    id: "sp-7",
    topic: "Simple Past",
    cefr: "B1",
    prompt: "I ___ my passport in the hotel safe.",
    shortClue: "V2 of KEEP (saklamak/tutmak)",
    correct: "kept",
    distractors: ["keeped", "keeping", "keeps"],
    word: "keep -> kept",
    translation: "tutmak / saklamak",
    example: "I kept my passport in the hotel safe.",
  },
  {
    id: "sp-8",
    topic: "Simple Past",
    cefr: "A2",
    prompt: "They ___ fluent English throughout the workshop.",
    shortClue: "V2 of SPEAK (konuşmak)",
    correct: "spoke",
    distractors: ["speaked", "spoken", "speaks"],
    word: "speak -> spoke",
    translation: "konuşmak (düzensiz fiil)",
    example: "They spoke fluent English.",
  },

  // Phrasal Verbs
  {
    id: "pv-1",
    topic: "Phrasal Verbs",
    cefr: "B1",
    prompt: "Never ___ your dreams even when it gets tough.",
    shortClue: "Vazgeçmek / Pes etmek",
    correct: "give up",
    distractors: ["give in", "put off", "take off"],
    word: "give up",
    translation: "vazgeçmek, bırakmak",
    example: "Never give up on your goals.",
  },
  {
    id: "pv-2",
    topic: "Phrasal Verbs",
    cefr: "B1",
    prompt: "We need to ___ how to fix this server error.",
    shortClue: "Çözmek / Anlamak",
    correct: "figure out",
    distractors: ["turn down", "look after", "run into"],
    word: "figure out",
    translation: "çözmek, anlamak",
    example: "Let's figure out the solution together.",
  },
  {
    id: "pv-3",
    topic: "Phrasal Verbs",
    cefr: "B1",
    prompt: "Don't ___ today's homework until Sunday night!",
    shortClue: "Ertelemek",
    correct: "put off",
    distractors: ["call off", "put on", "take up"],
    word: "put off",
    translation: "ertelemek",
    example: "Do not put off important tasks.",
  },
  {
    id: "pv-4",
    topic: "Phrasal Verbs",
    cefr: "B1",
    prompt: "I really ___ meeting everyone at the conference.",
    shortClue: "Dört gözle beklemek",
    correct: "look forward to",
    distractors: ["look up to", "look into", "watch out"],
    word: "look forward to",
    translation: "dört gözle beklemek",
    example: "I look forward to hearing from you.",
  },
  {
    id: "pv-5",
    topic: "Phrasal Verbs",
    cefr: "B2",
    prompt: "They had to ___ the match because of heavy snow.",
    shortClue: "İptal etmek",
    correct: "call off",
    distractors: ["bring up", "carry on", "set up"],
    word: "call off",
    translation: "iptal etmek",
    example: "They called off the outdoor match.",
  },
  {
    id: "pv-6",
    topic: "Phrasal Verbs",
    cefr: "B1",
    prompt: "Our car ___ fuel five miles before the station.",
    shortClue: "Tükenmek / Kalmamak",
    correct: "ran out of",
    distractors: ["ran into", "got over", "came across"],
    word: "run out of",
    translation: "tükenmek, bitmek",
    example: "We ran out of milk this morning.",
  },
  {
    id: "pv-7",
    topic: "Phrasal Verbs",
    cefr: "B2",
    prompt: "She ___ a brilliant idea during the brainstorming.",
    shortClue: "Fikir bulmak / Üretmek",
    correct: "came up with",
    distractors: ["put up with", "got away with", "kept up"],
    word: "come up with",
    translation: "bir fikir/çözüm bulmak",
    example: "She came up with a smart design.",
  },

  // Prepositions
  {
    id: "pr-1",
    topic: "Prepositions",
    cefr: "A1",
    prompt: "Our live Speaking Club starts ___ 8:00 PM sharp.",
    shortClue: "Saatlerden önce: ___ 8:00 PM",
    correct: "at",
    distractors: ["on", "in", "by"],
    word: "at (clock times)",
    translation: "belirli saatlerden önce 'at'",
    example: "The class starts at 8:00 PM.",
  },
  {
    id: "pr-2",
    topic: "Prepositions",
    cefr: "A1",
    prompt: "We have an IELTS workshop ___ Wednesday.",
    shortClue: "Günlerden önce: ___ Wednesday",
    correct: "on",
    distractors: ["in", "at", "to"],
    word: "on (days & dates)",
    translation: "gün ve tarihlerden önce 'on'",
    example: "See you on Wednesday!",
  },
  {
    id: "pr-3",
    topic: "Prepositions",
    cefr: "B1",
    prompt: "She is responsible ___ managing international clients.",
    shortClue: "responsible ___ (-den sorumlu)",
    correct: "for",
    distractors: ["of", "to", "with"],
    word: "responsible for",
    translation: "bir şeyden sorumlu olmak",
    example: "She is responsible for the team.",
  },
  {
    id: "pr-4",
    topic: "Prepositions",
    cefr: "B1",
    prompt: "Success depends ___ consistent daily practice.",
    shortClue: "depend ___ (-e bağlı olmak)",
    correct: "on",
    distractors: ["in", "at", "from"],
    word: "depend on",
    translation: "-e bağlı olmak / güvenmek",
    example: "Fluency depends on daily speaking.",
  },
  {
    id: "pr-5",
    topic: "Prepositions",
    cefr: "B1",
    prompt: "Are you interested ___ joining the Film Club?",
    shortClue: "interested ___ (-e ilgili)",
    correct: "in",
    distractors: ["on", "about", "for"],
    word: "interested in",
    translation: "ilgi duymak",
    example: "I am interested in British cinema.",
  },

  // Conditionals & Modals
  {
    id: "cd-1",
    topic: "Conditionals",
    cefr: "B1",
    prompt: "If it rains tomorrow, we ___ the session online.",
    shortClue: "Type 1: If + Present, ___",
    correct: "will hold",
    distractors: ["would hold", "held", "had held"],
    word: "Type 1 Conditional",
    translation: "Gerçek olasılık: If + V1, will + V1",
    example: "If it rains, we will hold it online.",
  },
  {
    id: "cd-2",
    topic: "Conditionals",
    cefr: "B2",
    prompt: "If I ___ you, I would practice speaking every evening.",
    shortClue: "Type 2 tavsiye: If I ___ you",
    correct: "were",
    distractors: ["am", "will be", "have been"],
    word: "If I were you",
    translation: "Senin yerinde olsam (Type 2)",
    example: "If I were you, I would accept the offer.",
  },
  {
    id: "cd-3",
    topic: "Conditionals",
    cefr: "B2",
    prompt: "If they had left earlier, they ___ the flight.",
    shortClue: "Type 3: If + had V3, ___",
    correct: "wouldn't have missed",
    distractors: ["won't miss", "didn't miss", "wouldn't miss"],
    word: "Type 3 Conditional",
    translation: "Geçmişin tersi: would have V3",
    example: "They wouldn't have missed the flight.",
  },

  // Business English
  {
    id: "bz-1",
    topic: "Business English",
    cefr: "B2",
    prompt: "Let's schedule a call to align on the project ___.",
    shortClue: "Teslim tarihi / Son tarih",
    correct: "deadline",
    distractors: ["headline", "sideline", "airline"],
    word: "deadline",
    translation: "son teslim tarihi",
    example: "Friday is our final project deadline.",
  },
  {
    id: "bz-2",
    topic: "Business English",
    cefr: "B2",
    prompt: "Could you share the meeting ___ ahead of time?",
    shortClue: "Toplantı gündemi",
    correct: "agenda",
    distractors: ["agency", "recipe", "receipt"],
    word: "agenda",
    translation: "toplantı gündemi",
    example: "Here is Monday's meeting agenda.",
  },
  {
    id: "bz-3",
    topic: "Business English",
    cefr: "B2",
    prompt: "Both companies signed a mutually beneficial ___.",
    shortClue: "Anlaşma / Sözleşme",
    correct: "agreement",
    distractors: ["argument", "equipment", "amusement"],
    word: "agreement",
    translation: "anlaşma, mutabakat",
    example: "They reached a trade agreement.",
  },
  {
    id: "bz-4",
    topic: "Business English",
    cefr: "C1",
    prompt: "We need key ___ approval before launching v2.0.",
    shortClue: "Paydaş / İlgili taraf",
    correct: "stakeholder",
    distractors: ["placeholder", "bystander", "passenger"],
    word: "stakeholder",
    translation: "paydaş",
    example: "Every stakeholder approved the roadmap.",
  },

  // IELTS Academic
  {
    id: "ia-1",
    topic: "IELTS Academic",
    cefr: "B2",
    prompt: "Solar energy is a ___ alternative to fossil fuels.",
    shortClue: "Sürdürülebilir",
    correct: "sustainable",
    distractors: ["temporary", "fragile", "accidental"],
    word: "sustainable",
    translation: "sürdürülebilir",
    example: "We need sustainable urban transport.",
  },
  {
    id: "ia-2",
    topic: "IELTS Academic",
    cefr: "C1",
    prompt: "Regular reading has a ___ impact on vocabulary.",
    shortClue: "Önemli / Kayda değer",
    correct: "significant",
    distractors: ["reluctant", "trivial", "obscure"],
    word: "significant",
    translation: "önemli, belirgin",
    example: "There was a significant rise in scores.",
  },
  {
    id: "ia-3",
    topic: "IELTS Academic",
    cefr: "C1",
    prompt: "Despite fierce adversity, the team remained ___.",
    shortClue: "Dirençli / Dayanıklı",
    correct: "resilient",
    distractors: ["redundant", "hesitant", "negligent"],
    word: "resilient",
    translation: "dayanıklı, çabuk toparlanan",
    example: "Children are remarkably resilient learners.",
  },
  {
    id: "ia-4",
    topic: "IELTS Academic",
    cefr: "C1",
    prompt: "Smartphones have become ___ in modern society.",
    shortClue: "Her yerde bulunan / Yaygın",
    correct: "ubiquitous",
    distractors: ["ambiguous", "scarce", "obsolete"],
    word: "ubiquitous",
    translation: "her yerde bulunan, çok yaygın",
    example: "Mobile devices are ubiquitous today.",
  },

  // Travel & Daily
  {
    id: "tr-1",
    topic: "Travel & Daily",
    cefr: "A1",
    prompt: "Excuse me, where is the ___ gate for flight TK198?",
    shortClue: "Uçağa biniş kapısı",
    correct: "boarding",
    distractors: ["cooking", "folding", "parking"],
    word: "boarding gate",
    translation: "uçağa biniş kapısı",
    example: "Proceed to boarding gate B12.",
  },
  {
    id: "tr-2",
    topic: "Travel & Daily",
    cefr: "A2",
    prompt: "I'd like a window ___, please.",
    shortClue: "Pencere kenarı koltuk",
    correct: "seat",
    distractors: ["sheet", "street", "seed"],
    word: "window seat",
    translation: "pencere kenarı koltuk",
    example: "Do you prefer an aisle or window seat?",
  },
  {
    id: "tr-3",
    topic: "Travel & Daily",
    cefr: "A2",
    prompt: "Could we have the ___, please? We're ready to pay.",
    shortClue: "Restoranda hesap",
    correct: "bill",
    distractors: ["pill", "bell", "wheel"],
    word: "bill",
    translation: "hesap / fatura",
    example: "Could we have the bill, please?",
  },
  {
    id: "tr-4",
    topic: "Travel & Daily",
    cefr: "B1",
    prompt: "Our flight was ___ by two hours due to fog.",
    shortClue: "Rötarlı / Gecikmiş",
    correct: "delayed",
    distractors: ["deleted", "delivered", "declared"],
    word: "delayed",
    translation: "gecikmiş, rötarlı",
    example: "The train was delayed by twenty minutes.",
  },
];

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getFilteredChallenges(
  topic: GameTopicKey,
  cefr: CefrFilter,
  count = 10
): ArcadeChallenge[] {
  let pool = ARCADE_CHALLENGES.filter((c) => {
    const matchTopic = topic === "ALL" || c.topic === topic;
    const matchCefr = cefr === "ALL" || c.cefr === cefr;
    return matchTopic && matchCefr;
  });
  if (pool.length < 4) {
    pool =
      topic !== "ALL"
        ? ARCADE_CHALLENGES.filter((c) => c.topic === topic)
        : [...ARCADE_CHALLENGES];
  }
  if (pool.length === 0) pool = [...ARCADE_CHALLENGES];
  return shuffleArray(pool).slice(0, count);
}
