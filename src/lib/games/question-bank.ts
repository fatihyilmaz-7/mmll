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
  // Expanded C1/B2 & Tricky Grammar Pool
  {
    id: "sp-9",
    topic: "Simple Past",
    cefr: "B1",
    prompt: "Nobody ___ how complex the migration would be.",
    shortClue: "V2 of KNOW (bilmek)",
    correct: "knew",
    distractors: ["knowed", "known", "knowing"],
    word: "know -> knew",
    translation: "bilmek (düzensiz fiil)",
    example: "Nobody knew the exact launch date.",
  },
  {
    id: "sp-10",
    topic: "Simple Past",
    cefr: "B2",
    prompt: "The keynote speaker ___ a compelling presentation on AI ethics.",
    shortClue: "V2 of GIVE (vermek / sunmak)",
    correct: "gave",
    distractors: ["gived", "given", "gives"],
    word: "give -> gave",
    translation: "sunum yapmak / vermek",
    example: "She gave an unforgettable talk.",
  },
  {
    id: "sp-11",
    topic: "Simple Past",
    cefr: "B2",
    prompt: "Prices ___ sharply after the new trade tariff took effect.",
    shortClue: "V2 of RISE (yükselmek)",
    correct: "rose",
    distractors: ["raised", "risen", "rised"],
    word: "rise -> rose",
    translation: "artmak, yükselmek (geçişsiz)",
    example: "Inflation rose unexpectedly last quarter.",
  },
  {
    id: "pv-8",
    topic: "Phrasal Verbs",
    cefr: "B2",
    prompt: "It took her months to ___ the cultural shock of moving abroad.",
    shortClue: "Atlatmak / Üstesinden gelmek",
    correct: "get over",
    distractors: ["get across", "get away", "get through"],
    word: "get over",
    translation: "atlatmak, üstesinden gelmek",
    example: "He quickly got over the initial nerves.",
  },
  {
    id: "pv-9",
    topic: "Phrasal Verbs",
    cefr: "C1",
    prompt: "We cannot ___ noisy interruptions during a live exam.",
    shortClue: "Katlanmak / Tahammül etmek",
    correct: "put up with",
    distractors: ["make up for", "look down on", "catch up with"],
    word: "put up with",
    translation: "katlanmak, tahammül etmek",
    example: "I refuse to put up with constant delays.",
  },
  {
    id: "pv-10",
    topic: "Phrasal Verbs",
    cefr: "B2",
    prompt: "The committee promised to ___ the missing budget records.",
    shortClue: "Araştırmak / İncelemek",
    correct: "look into",
    distractors: ["look after", "look up to", "look out"],
    word: "look into",
    translation: "detaylı araştırmak, incelemek",
    example: "Auditors will look into the discrepancy.",
  },
  {
    id: "pv-11",
    topic: "Phrasal Verbs",
    cefr: "C1",
    prompt: "The product launch was ___ by supply-chain disruptions.",
    shortClue: "Geciktirmek / Sekteye uğratmak",
    correct: "held up",
    distractors: ["carried out", "turned up", "broken into"],
    word: "hold up",
    translation: "geciktirmek, aksatmak",
    example: "Traffic held us up on the bridge.",
  },
  {
    id: "pr-6",
    topic: "Prepositions",
    cefr: "B2",
    prompt: "Candidates must comply ___ all academic integrity guidelines.",
    shortClue: "comply ___ (-e uymak)",
    correct: "with",
    distractors: ["to", "for", "against"],
    word: "comply with",
    translation: "kurallara uymak",
    example: "All submissions must comply with APA style.",
  },
  {
    id: "pr-7",
    topic: "Prepositions",
    cefr: "C1",
    prompt: "The new policy aims ___ reducing carbon emissions by 40%.",
    shortClue: "aim ___ (-i hedeflemek)",
    correct: "at",
    distractors: ["on", "into", "over"],
    word: "aim at",
    translation: "hedeflemek, amaçlamak",
    example: "The scholarship aims at supporting STEM students.",
  },
  {
    id: "pr-8",
    topic: "Prepositions",
    cefr: "B2",
    prompt: "Regardless ___ the rain, the outdoor festival continued.",
    shortClue: "regardless ___ (-e bakılmaksızın)",
    correct: "of",
    distractors: ["to", "from", "with"],
    word: "regardless of",
    translation: "-e bakılmaksızın, rağmen",
    example: "Regardless of age, anyone can participate.",
  },
  {
    id: "cd-4",
    topic: "Conditionals",
    cefr: "C1",
    prompt: "Had you informed us earlier, we ___ a larger venue.",
    shortClue: "Devrik Type 3: Had + S + V3, ___",
    correct: "could have booked",
    distractors: ["will book", "booked", "would book"],
    word: "Inversion: Had + S + V3",
    translation: "Type 3 Devrik koşul cümlesi",
    example: "Had I known, I would have arrived earlier.",
  },
  {
    id: "cd-5",
    topic: "Conditionals",
    cefr: "B2",
    prompt: "She ___ forgotten the deadline; I sent her three reminders!",
    shortClue: "İmkânsızlık çıkarımı: ___ have V3",
    correct: "can't have",
    distractors: ["must have", "should have", "needn't"],
    word: "can't have + V3",
    translation: "yapmış olamaz (güçlü olumsuz çıkarım)",
    example: "He can't have left without his laptop.",
  },
  {
    id: "cd-6",
    topic: "Conditionals",
    cefr: "C1",
    prompt: "I wish I ___ more fluent before moving to Edinburgh.",
    shortClue: "Geçmiş pişmanlık: wish + ___ V3",
    correct: "had become",
    distractors: ["become", "would become", "have become"],
    word: "wish + Past Perfect",
    translation: "keşke yapsaydım (geçmiş pişmanlık)",
    example: "I wish I had studied harder for IELTS.",
  },
  {
    id: "bz-5",
    topic: "Business English",
    cefr: "B2",
    prompt: "Automation helps teams ___ operational bottlenecks rapidly.",
    shortClue: "Ortadan kaldırmak / Elemine etmek",
    correct: "eliminate",
    distractors: ["exaggerate", "elaborate", "hesitate"],
    word: "eliminate",
    translation: "ortadan kaldırmak",
    example: "We aim to eliminate repetitive tasks.",
  },
  {
    id: "bz-6",
    topic: "Business English",
    cefr: "C1",
    prompt: "Quarterly ___ exceeded analysts' forecasts by 14 percent.",
    shortClue: "Gelir / Ciro",
    correct: "revenue",
    distractors: ["revenge", "avenue", "residue"],
    word: "revenue",
    translation: "hasılat, gelir",
    example: "Annual recurring revenue grew steadily.",
  },
  {
    id: "bz-7",
    topic: "Business English",
    cefr: "B2",
    prompt: "Before signing, please check the penalty ___ in section four.",
    shortClue: "Sözleşme maddesi",
    correct: "clause",
    distractors: ["cause", "applause", "pause"],
    word: "contract clause",
    translation: "sözleşme maddesi",
    example: "Review every clause with legal counsel.",
  },
  {
    id: "ia-5",
    topic: "IELTS Academic",
    cefr: "C1",
    prompt: "Empirical evidence clearly ___ the researcher's hypothesis.",
    shortClue: "Doğrulamak / Desteklemek",
    correct: "corroborates",
    distractors: ["contradicts", "fabricates", "deteriorates"],
    word: "corroborate",
    translation: "kanıtlara dayanarak doğrulamak",
    example: "The field study corroborated earlier findings.",
  },
  {
    id: "ia-6",
    topic: "IELTS Academic",
    cefr: "C1",
    prompt: "Urban sprawl has ___ pressure on regional water supplies.",
    shortClue: "Daha da kötüleştirmek",
    correct: "exacerbated",
    distractors: ["mitigated", "alleviated", "reconciled"],
    word: "exacerbate",
    translation: "sorunu ağırlaştırmak, körüklemek",
    example: "Drought exacerbated the harvest shortage.",
  },
  {
    id: "ia-7",
    topic: "IELTS Academic",
    cefr: "B2",
    prompt: "The two policies differ ___ in how they fund public transit.",
    shortClue: "Önemli ölçüde / Esasen",
    correct: "substantially",
    distractors: ["sparsely", "casually", "briefly"],
    word: "substantially",
    translation: "önemli ölçüde, büyük oranda",
    example: "Costs dropped substantially this year.",
  },
  {
    id: "tr-5",
    topic: "Travel & Daily",
    cefr: "B1",
    prompt: "Remember to ___ your hotel reservation 48 hours ahead.",
    shortClue: "Onaylamak / Teyit etmek",
    correct: "confirm",
    distractors: ["confuse", "confer", "conform"],
    word: "confirm",
    translation: "onaylamak, teyit etmek",
    example: "Please confirm your attendance by Friday.",
  },
  {
    id: "tr-6",
    topic: "Travel & Daily",
    cefr: "B2",
    prompt: "Travelers must declare any restricted items at ___.",
    shortClue: "Gümrük kontrolü",
    correct: "customs",
    distractors: ["costumes", "customers", "columns"],
    word: "customs",
    translation: "gümrük",
    example: "We walked smoothly through airport customs.",
  },
];

// --- EXPANDED BANKS FOR CLASSIC & PRO SKILL GAMES ---

export interface WordMatchPair {
  id: string;
  en: string;
  tr: string;
  cefr: Exclude<CefrFilter, "ALL">;
}

export const WORD_MATCH_BANK: WordMatchPair[] = [
  { id: "wm-1", en: "Look forward to", tr: "Dört gözle beklemek", cefr: "B1" },
  { id: "wm-2", en: "Give up", tr: "Vazgeçmek / Pes etmek", cefr: "A2" },
  { id: "wm-3", en: "Figure out", tr: "Çözmek / Anlamak", cefr: "B1" },
  { id: "wm-4", en: "Carry on", tr: "Devam etmek", cefr: "B1" },
  { id: "wm-5", en: "Put off", tr: "Ertelemek", cefr: "B1" },
  { id: "wm-6", en: "Come up with", tr: "Fikir üretmek / Bulmak", cefr: "B2" },
  { id: "wm-7", en: "Run out of", tr: "Tükenmek / Bitirmek", cefr: "B1" },
  { id: "wm-8", en: "Call off", tr: "İptal etmek", cefr: "B2" },
  { id: "wm-9", en: "Turn down", tr: "Reddetmek / Kısmak", cefr: "B2" },
  { id: "wm-10", en: "Put up with", tr: "Katlanmak / Tahammül etmek", cefr: "C1" },
  { id: "wm-11", en: "Take into account", tr: "Hesaba katmak", cefr: "B2" },
  { id: "wm-12", en: "Make up one's mind", tr: "Karar vermek", cefr: "B1" },
  { id: "wm-13", en: "Get across", tr: "Derdi anlatmak / İletmek", cefr: "B2" },
  { id: "wm-14", en: "Break down", tr: "Bozulmak / Analiz etmek", cefr: "B1" },
  { id: "wm-15", en: "Keep up with", tr: "Ayak uydurmak", cefr: "B2" },
  { id: "wm-16", en: "Bring about", tr: "Sebep olmak / Yol açmak", cefr: "C1" },
];

export interface SentenceBuilderItem {
  id: string;
  prompt: string;
  words: string[];
  cefr: Exclude<CefrFilter, "ALL">;
}

export const SENTENCE_BUILDER_BANK: SentenceBuilderItem[] = [
  { id: "sb-1", cefr: "B1", prompt: "B1 — Present Perfect Deneyimi", words: ["I", "have", "never", "visited", "London", "before."] },
  { id: "sb-2", cefr: "B1", prompt: "B1 — Conditional Type 1", words: ["If", "it", "rains", "tomorrow,", "we", "will", "stay", "home."] },
  { id: "sb-3", cefr: "B2", prompt: "B2 — Passive Voice", words: ["The", "meeting", "was", "postponed", "until", "Monday."] },
  { id: "sb-4", cefr: "B1", prompt: "B1 — Modals Tavsiye", words: ["You", "should", "practice", "speaking", "every", "day."] },
  { id: "sb-5", cefr: "B2", prompt: "B2 — Relative Clause", words: ["The", "software", "that", "she", "built", "won", "an", "award."] },
  { id: "sb-6", cefr: "B2", prompt: "B2 — Contrast Linker", words: ["Although", "the", "exam", "was", "difficult,", "everyone", "passed."] },
  { id: "sb-7", cefr: "C1", prompt: "C1 — Negative Inversion", words: ["Not", "only", "did", "he", "apologize,", "he", "fixed", "everything."] },
  { id: "sb-8", cefr: "B2", prompt: "B2 — Reported Speech", words: ["She", "asked", "whether", "the", "report", "was", "ready."] },
  { id: "sb-9", cefr: "C1", prompt: "C1 — Type 3 Inversion", words: ["Had", "we", "known", "earlier,", "we", "would", "have", "helped."] },
  { id: "sb-10", cefr: "B1", prompt: "B1 — Comparison Structure", words: ["This", "course", "is", "much", "more", "practical", "than", "expected."] },
];

export interface ListeningChallengeItem {
  id: string;
  sentence: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export const LISTENING_BANK: ListeningChallengeItem[] = [
  {
    id: "ls-1",
    sentence: "Could you please send me the quarterly report before Friday afternoon?",
    question: "Konuşmacı raporu ne zamana kadar istiyor?",
    options: ["Pazartesi sabahı", "Cuma öğleden önce", "Salı akşamı", "Hafta sonu"],
    correctIndex: 1,
  },
  {
    id: "ls-2",
    sentence: "The train to Edinburgh departs from platform nine at quarter past eight.",
    question: "Edinburgh treni saat kaçta ve hangi perondan kalkıyor?",
    options: ["08:15 — 9. Peron", "08:45 — 6. Peron", "07:45 — 9. Peron", "09:15 — 8. Peron"],
    correctIndex: 0,
  },
  {
    id: "ls-3",
    sentence: "Although the weather was freezing, we decided to walk along the river.",
    question: "Soğuk havaya rağmen ne yapmaya karar verdiler?",
    options: ["Müze gezmek", "Evde kalmak", "Nehir kenarında yürümek", "Taksi çağırmak"],
    correctIndex: 2,
  },
  {
    id: "ls-4",
    sentence: "Remember to double-check your passport before leaving for the airport.",
    question: "Havaalanına çıkmadan önce neyi kontrol etmeleri hatırlatılıyor?",
    options: ["Bavul ağırlığı", "Pasaport", "Otel rezervasyonu", "Uçuş kapısı"],
    correctIndex: 1,
  },
  {
    id: "ls-5",
    sentence: "Please note that our weekly Speaking Club has moved from Tuesday to Thursday at seven.",
    question: "Haftalık Speaking Club hangi güne ve saate taşındı?",
    options: ["Salı 19:00", "Perşembe 19:00", "Çarşamba 18:00", "Cuma 20:00"],
    correctIndex: 1,
  },
  {
    id: "ls-6",
    sentence: "Despite a twenty percent cut in budget, the engineering team delivered the prototype ahead of schedule.",
    question: "Bütçe kesintisine rağmen mühendislik ekibi ne başardı?",
    options: ["Projeyi iptal etti", "Prototipi vaktinden önce teslim etti", "Yeni ekip aldı", "Tarihi erteledi"],
    correctIndex: 1,
  },
  {
    id: "ls-7",
    sentence: "I'd strongly recommend reviewing the phrasal verbs chapter twice before Saturday's mock exam.",
    question: "Konuşmacı Cumartesi deneme sınavı öncesi ne öneriyor?",
    options: ["Sadece dinleme çözmeyi", "Phrasal verbs bölümünü iki kez gözden geçirmeyi", "Denemeyi ertelemeyi", "Kitabı değiştirmeyi"],
    correctIndex: 1,
  },
  {
    id: "ls-8",
    sentence: "Guests checking in after midnight should collect their room key from the security desk.",
    question: "Gece yarısından sonra giriş yapacak misafirler anahtarı nereden almalı?",
    options: ["Restorandan", "Güvenlik masasından", "Asansörden", "Havaalanından"],
    correctIndex: 1,
  },
];

export interface SpellingChallengeItem {
  word: string;
  hint: string;
  cefr: Exclude<CefrFilter, "ALL">;
}

export const SPELLING_BANK: SpellingChallengeItem[] = [
  { word: "environment", hint: "Çevre, doğal ortam (11 harf)", cefr: "B1" },
  { word: "necessary", hint: "Gerekli, zorunlu (9 harf)", cefr: "B1" },
  { word: "pronunciation", hint: "Telaffuz, sesletim (13 harf)", cefr: "B2" },
  { word: "accommodation", hint: "Konaklama (13 harf)", cefr: "B2" },
  { word: "entrepreneur", hint: "Girişimci (12 harf)", cefr: "C1" },
  { word: "recommendation", hint: "Tavsiye, öneri (14 harf)", cefr: "B2" },
  { word: "independent", hint: "Bağımsız, özgür (11 harf)", cefr: "B1" },
  { word: "consequently", hint: "Sonuç olarak, bundan dolayı (12 harf)", cefr: "C1" },
  { word: "questionnaire", hint: "Anket, soru formu (13 harf)", cefr: "B2" },
  { word: "responsibility", hint: "Sorumluluk (14 harf)", cefr: "B2" },
  { word: "collaboration", hint: "İş birliği (13 harf)", cefr: "B2" },
  { word: "maintenance", hint: "Bakım, onarım (11 harf)", cefr: "C1" },
  { word: "architecture", hint: "Mimari, yapı (12 harf)", cefr: "B2" },
  { word: "enthusiastic", hint: "Hevesli, coşkulu (12 harf)", cefr: "B2" },
];

// --- PRO SKILL GAMES BANKS ---

export interface ErrorSpottingItem {
  id: string;
  cefr: Exclude<CefrFilter, "ALL">;
  segments: [string, string, string, string];
  errorIndex: number;
  correction: string;
  explanation: string;
}

export const ERROR_DETECTIVE_BANK: ErrorSpottingItem[] = [
  {
    id: "ed-1",
    cefr: "B1",
    segments: ["She didn't", "went to the", "Speaking Club", "yesterday evening."],
    errorIndex: 1,
    correction: "go to the",
    explanation: "'didn't' yardımcı fiilinden sonra fiil her zaman yalın halde (V1: go) kullanılır.",
  },
  {
    id: "ed-2",
    cefr: "B2",
    segments: ["Despite of", "the heavy rain,", "the outdoor concert", "started on time."],
    errorIndex: 0,
    correction: "Despite",
    explanation: "'Despite' sonrasında 'of' kullanılmaz (ya 'Despite the rain' ya da 'In spite of the rain').",
  },
  {
    id: "ed-3",
    cefr: "B1",
    segments: ["Each of the students", "in this academy", "have submitted", "their homework."],
    errorIndex: 2,
    correction: "has submitted",
    explanation: "'Each of...' öznesi tekildir; bu nedenle 'have' yerine 'has' kullanılmalıdır.",
  },
  {
    id: "ed-4",
    cefr: "B2",
    segments: ["I am really", "looking forward to", "meet you", "at the airport."],
    errorIndex: 2,
    correction: "meeting you",
    explanation: "'look forward to' kalıbındaki 'to' edattır ve sonrasında V-ing (meeting) gelir.",
  },
  {
    id: "ed-5",
    cefr: "B2",
    segments: ["He suggested", "me to apply", "for the international", "scholarship."],
    errorIndex: 1,
    correction: "that I apply / applying",
    explanation: "'suggest + someone + to V1' yapısı İngilizcede yanlıştır; 'suggest applying' veya 'suggest that I apply' kullanılır.",
  },
  {
    id: "ed-6",
    cefr: "C1",
    segments: ["Scarcely", "he had arrived", "at the station", "when the train departed."],
    errorIndex: 1,
    correction: "had he arrived",
    explanation: "Cümle 'Scarcely / Hardly' ile başlarsa devrik yapı gerekir: 'Scarcely had he arrived'.",
  },
  {
    id: "ed-7",
    cefr: "B1",
    segments: ["We have been", "living in Manchester", "since", "five years."],
    errorIndex: 2,
    correction: "for",
    explanation: "Süreç bildiren 'five years' ile başlangıç belirten 'since' değil 'for' kullanılır.",
  },
  {
    id: "ed-8",
    cefr: "B2",
    segments: ["The manager", "discussed about", "the Q4 marketing strategy", "with the analysts."],
    errorIndex: 1,
    correction: "discussed",
    explanation: "'discuss' fiili doğrudan nesne alır; yanında 'about' edatı kullanılmaz.",
  },
  {
    id: "ed-9",
    cefr: "C1",
    segments: ["Neither the coach", "nor the players", "was prepared for", "the sudden storm."],
    errorIndex: 2,
    correction: "were prepared for",
    explanation: "'Neither A nor B' yapısında yüklem en yakın özneye ('the players' -> çoğul 'were') uyar.",
  },
  {
    id: "ed-10",
    cefr: "B1",
    segments: ["Can you tell me", "where is", "the nearest", "subway entrance?"],
    errorIndex: 1,
    correction: "the nearest subway entrance is",
    explanation: "Dolaylı sorularda ('Can you tell me where...') devrik değil düz cümle dizilimi kullanılır.",
  },
  {
    id: "ed-11",
    cefr: "B2",
    segments: ["She made", "a lot of progresses", "in academic writing", "over the summer."],
    errorIndex: 1,
    correction: "a lot of progress",
    explanation: "'progress' sayılamayan isimdir (uncountable); '-es' çoğul eki almaz.",
  },
  {
    id: "ed-12",
    cefr: "C1",
    segments: ["By the time", "the CEO arrives,", "the team will finish", "the quarterly audit."],
    errorIndex: 2,
    correction: "will have finished",
    explanation: "'By the time + Present Simple' gelecek zaman diliminde 'will have V3' (Future Perfect) gerektirir.",
  },
];

export interface IdiomCollocationItem {
  id: string;
  cefr: Exclude<CefrFilter, "ALL">;
  prompt: string;
  correct: string;
  distractors: [string, string, string];
  meaning: string;
}

export const IDIOM_COLLOCATION_BANK: IdiomCollocationItem[] = [
  {
    id: "id-1",
    cefr: "B2",
    prompt: "I'm exhausted after working 12 hours — let's ___ for today.",
    correct: "call it a day",
    distractors: ["break a leg", "spill the beans", "bite the bullet"],
    meaning: "Bugünlük işi bitirip paydos etmek",
  },
  {
    id: "id-2",
    cefr: "B2",
    prompt: "Her concise answer really ___ during the Q&A session.",
    correct: "hit the nail on the head",
    distractors: ["cost an arm and a leg", "missed the boat", "beat around the bush"],
    meaning: "Tam on ikiden vurmak, tam isabet saptamak",
  },
  {
    id: "id-3",
    cefr: "C1",
    prompt: "Stop ___ and tell us the actual reason the launch slipped.",
    correct: "beating around the bush",
    distractors: ["calling the shots", "sitting on the fence", "cutting corners"],
    meaning: "Lafı dolandırmak",
  },
  {
    id: "id-4",
    cefr: "B2",
    prompt: "When we cut safety checks to save time, we are dangerously ___.",
    correct: "cutting corners",
    distractors: ["turning the page", "taking it with a grain of salt", "seeing eye to eye"],
    meaning: "İşi baştan savmak, kaliteden ödün verip kestirmeden gitmek",
  },
  {
    id: "id-5",
    cefr: "C1",
    prompt: "Both founders finally ___ on the pricing model after two hours of debate.",
    correct: "saw eye to eye",
    distractors: ["went cold turkey", "burned bridges", "pulled their leg"],
    meaning: "Aynı fikirde birleşmek, hemfikir olmak",
  },
  {
    id: "id-6",
    cefr: "B2",
    prompt: "Our new cloud database handles traffic effortlessly — we never ___.",
    correct: "miss a beat",
    distractors: ["spill the tea", "kick the bucket", "bark up the wrong tree"],
    meaning: "Hiç aksamadan, temposunu bozmadan devam etmek",
  },
  {
    id: "id-7",
    cefr: "C1",
    prompt: "Because both proposals have flaws, the committee is still ___.",
    correct: "sitting on the fence",
    distractors: ["breaking the ice", "getting out of hand", "calling it a night"],
    meaning: "Kararsız kalmak, iki taraf arasında beklemek",
  },
  {
    id: "id-8",
    cefr: "B2",
    prompt: "That unexpected flight cancellation turned out to be a ___ — I met my co-founder in the lounge.",
    correct: "blessing in disguise",
    distractors: ["piece of cake", "storm in a teacup", "wild goose chase"],
    meaning: "İlk başta kötü görünüp sonradan hayırlı çıkan durum",
  },
  {
    id: "id-9",
    cefr: "C1",
    prompt: "Good managers always ___ to help newcomers feel welcome on day one.",
    correct: "go the extra mile",
    distractors: ["lose their touch", "face the music", "jump the gun"],
    meaning: "Beklenenden fazla çaba göstermek",
  },
  {
    id: "id-10",
    cefr: "B2",
    prompt: "The keynote speaker opened with a light joke to ___.",
    correct: "break the ice",
    distractors: ["throw in the towel", "add fuel to the fire", "rock the boat"],
    meaning: "Ortamdaki gerginliği/resmiyeti kırmak",
  },
];

export interface SynonymAntonymItem {
  id: string;
  mode: "SYNONYM" | "ANTONYM";
  targetWord: string;
  hintTr: string;
  correct: string;
  distractors: [string, string, string];
}

export const SYNONYM_ANTONYM_BANK: SynonymAntonymItem[] = [
  { id: "sa-1", mode: "SYNONYM", targetWord: "Abundant", hintTr: "Bol, bereketli", correct: "Plentiful", distractors: ["Scarce", "Fragile", "Hostile"] },
  { id: "sa-2", mode: "ANTONYM", targetWord: "Generous", hintTr: "Cömert", correct: "Stingy", distractors: ["Helpful", "Creative", "Wealthy"] },
  { id: "sa-3", mode: "SYNONYM", targetWord: "Accurate", hintTr: "Doğru, hatasız", correct: "Precise", distractors: ["Vague", "Stubborn", "Temporary"] },
  { id: "sa-4", mode: "ANTONYM", targetWord: "Temporary", hintTr: "Geçici", correct: "Permanent", distractors: ["Brief", "Fragile", "Annual"] },
  { id: "sa-5", mode: "SYNONYM", targetWord: "Ambitious", hintTr: "Azimli, iddialı", correct: "Determined", distractors: ["Careless", "Reluctant", "Timid"] },
  { id: "sa-6", mode: "ANTONYM", targetWord: "Artificial", hintTr: "Yapay, suni", correct: "Authentic", distractors: ["Synthetic", "Complex", "Abstract"] },
  { id: "sa-7", mode: "SYNONYM", targetWord: "Crucial", hintTr: "Kritik, çok önemli", correct: "Vital", distractors: ["Trivial", "Optional", "Random"] },
  { id: "sa-8", mode: "ANTONYM", targetWord: "Expand", hintTr: "Genişletmek, büyümek", correct: "Shrink", distractors: ["Enlarge", "Extend", "Develop"] },
  { id: "sa-9", mode: "SYNONYM", targetWord: "Reluctant", hintTr: "İsteksiz, tereddütlü", correct: "Hesitant", distractors: ["Eager", "Diligent", "Vibrant"] },
  { id: "sa-10", mode: "ANTONYM", targetWord: "Scarce", hintTr: "Kıt, nadir", correct: "Abundant", distractors: ["Rare", "Empty", "Minor"] },
  { id: "sa-11", mode: "SYNONYM", targetWord: "Inevitable", hintTr: "Kaçınılmaz", correct: "Unavoidable", distractors: ["Doubtful", "Flexible", "Reversible"] },
  { id: "sa-12", mode: "ANTONYM", targetWord: "Transparent", hintTr: "Şeffaf, açık", correct: "Opaque", distractors: ["Clear", "Honest", "Polished"] },
];

export interface DictationItem {
  id: string;
  cefr: Exclude<CefrFilter, "ALL">;
  beforeBlank: string;
  missingWord: string;
  afterBlank: string;
  hintTr: string;
}

export const DICTATION_PRO_BANK: DictationItem[] = [
  { id: "dc-1", cefr: "B1", beforeBlank: "Consistent practice is the", missingWord: "foundation", afterBlank: "of fluent speaking.", hintTr: "temel, yapı taşı" },
  { id: "dc-2", cefr: "B2", beforeBlank: "Our team reached a", missingWord: "consensus", afterBlank: "before closing the meeting.", hintTr: "uzlaşma, fikir birliği" },
  { id: "dc-3", cefr: "C1", beforeBlank: "Remote work offers", missingWord: "unprecedented", afterBlank: "flexibility to engineers.", hintTr: "benzeri görülmemiş" },
  { id: "dc-4", cefr: "B2", beforeBlank: "The keynote speaker", missingWord: "emphasized", afterBlank: "the value of curiosity.", hintTr: "vurguladı" },
  { id: "dc-5", cefr: "B1", beforeBlank: "Please attach the signed", missingWord: "certificate", afterBlank: "to your application.", hintTr: "sertifika, belge" },
  { id: "dc-6", cefr: "C1", beforeBlank: "Careful planning helps", missingWord: "mitigate", afterBlank: "unexpected project risks.", hintTr: "hafifletmek, azaltmak" },
  { id: "dc-7", cefr: "B2", beforeBlank: "This bilingual dictionary is an", missingWord: "indispensable", afterBlank: "study companion.", hintTr: "vazgeçilmez" },
  { id: "dc-8", cefr: "B1", beforeBlank: "Good pronunciation builds", missingWord: "confidence", afterBlank: "during interviews.", hintTr: "özgüven" },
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
