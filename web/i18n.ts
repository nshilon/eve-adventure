import type { RoomId } from "./scene/rooms.js";

export type AppLanguage = "en" | "he";

export interface LocalizedStrings {
  dir: "ltr" | "rtl";
  appTitle: string;
  appSubtitle: string;
  speechOff: string;
  speechBrowser: string;
  speechOllama: string;
  settings: string;
  newAdventure: string;
  stop: string;
  speak: string;
  synthesizing: string;
  cancel: string;
  act: string;
  done: string;
  close: string;
  resetDefaults: string;
  testVoice: string;
  configure: string;
  dungeonMaster: string;
  hermit: string;
  speechDisabled: string;
  welcomeEyebrow: string;
  welcomeTitle: string;
  welcomeBody: string;
  lookAroundBtn: string;
  speakHermitBtn: string;
  commandPlaceholder: string;
  dmThinking: string;
  hitlGate: string;
  offersLabel: string;
  hintLabel: string;
  worldMapTitle: string;
  locationLabel: string;
  exitsLabel: string;
  presentLabel: string;
  inventoryLabel: string;
  none: string;
  noOne: string;
  empty: string;
  voiceStudioTitle: string;
  engineLabel: string;
  autoSpeakLabel: string;
  on: string;
  off: string;
  disabled: string;
  enabled: string;
  modelsTitle: string;
  connectingConfig: string;
  lastRoutedPrefix: string;
  resetView: string;
  expand3d: string;
  compact3d: string;
  stageHint: string;
  starting3d: string;
  warmthAura: string;
  staticBadge: string;
  settingsTitle: string;
  settingsSubtitle: string;
  tabSpeech: string;
  tabScene: string;
  tabModels: string;
  languageLabel: string;
  languageNote: string;
  speechEngineLabel: string;
  ollamaPhonon: string;
  webSpeechApi: string;
  autoSpeakSettingTitle: string;
  autoSpeakSettingDesc: string;
  fallbackSettingTitle: string;
  fallbackSettingDesc: string;
  hebrewPhononHint: string;
  serverSpeechDisabledNote: string;
  speechDisabledBody: string;
  autoBrowserVoice: string;
  rateLabel: string;
  pitchLabel: string;
  render3dTitle: string;
  render3dDesc: string;
  animationsTitle: string;
  animationsDesc: string;
  toolChipsTitle: string;
  toolChipsDesc: string;
  graphicsBackendLabel: string;
  backendAuto: string;
  backendWebGL2: string;
  backendNote: string;
  modelsEnvNote: string;
  defaultProviderLabel: string;
  ollamaHostLabel: string;
  system1Label: string;
  fastActionLabel: string;
  storyChatLabel: string;
  characterLabel: string;
  speechModelLabel: string;
  dmSampleLine: string;
  hermitSampleLine: string;
  rooms: Record<RoomId, { name: string; short: string; badge: string }>;
  directions: Record<string, string>;
  items: Record<string, string>;
  npcs: Record<string, string>;
  quickActions: Array<{ label: string; command: string }>;
  interactives: Record<
    string,
    { label: string; subtitle: string; command: string }
  >;
}

const EN: LocalizedStrings = {
  dir: "ltr",
  appTitle: "Eve Adventure",
  appSubtitle:
    "Interactive WebGPU 3D Dungeon · eve 1.5 + System 1 + Phonon / Web Speech",
  speechOff: "Speech: OFF",
  speechBrowser: "Speech: Web API",
  speechOllama: "Speech: Phonon",
  settings: "Settings",
  newAdventure: "New Adventure",
  stop: "Stop",
  speak: "Speak",
  synthesizing: "Synthesizing...",
  cancel: "Cancel",
  act: "Act",
  done: "Done",
  close: "Close",
  resetDefaults: "Reset to Defaults",
  testVoice: "Test Voice",
  configure: "Configure",
  dungeonMaster: "Dungeon Master",
  hermit: "The Hermit",
  speechDisabled: "Speech disabled",
  welcomeEyebrow: "A Mossy Clearing",
  welcomeTitle: "Explore the World Above & Below",
  welcomeBody:
    "Click characters, doors, potions, or treasure directly in the 3D WebGPU scene above — or type your own commands below.",
  lookAroundBtn: "Look Around",
  speakHermitBtn: "Speak to the Hermit",
  commandPlaceholder:
    "What do you do? (or click objects directly in the 3D scene)",
  dmThinking: "The Dungeon Master weighs your action...",
  hitlGate: "Human-in-the-Loop Gate",
  offersLabel: "Offers",
  hintLabel: "Hint",
  worldMapTitle: "World Map",
  locationLabel: "Location",
  exitsLabel: "Exits",
  presentLabel: "Present",
  inventoryLabel: "Inventory",
  none: "none",
  noOne: "no one",
  empty: "empty",
  voiceStudioTitle: "Voice Studio",
  engineLabel: "Engine",
  autoSpeakLabel: "Auto-Speak",
  on: "ON",
  off: "OFF",
  disabled: "Disabled",
  enabled: "enabled",
  modelsTitle: "Model Routing (.env)",
  connectingConfig: "Connecting to /eve/v1/adventure/config...",
  lastRoutedPrefix: "Last turn routed to",
  resetView: "Reset View",
  expand3d: "Expand 3D",
  compact3d: "Compact",
  stageHint: "Drag to orbit · Scroll to zoom · Click objects to act",
  starting3d: "Starting 3D...",
  warmthAura: "Warmth Aura",
  staticBadge: "Static",
  settingsTitle: "Adventure Settings",
  settingsSubtitle:
    "Manage language, speech engines, character voices, and WebGPU 3D visuals",
  tabSpeech: "Language & Speech",
  tabScene: "3D Scene & UI",
  tabModels: "Models (.env)",
  languageLabel: "Interface & Adventure Language",
  languageNote:
    "Controls the UI direction (LTR/RTL), 3D tooltips, speech language, and the Dungeon Master & Hermit narration language.",
  speechEngineLabel: "Speech Engine",
  ollamaPhonon: "Ollama Phonon",
  webSpeechApi: "Web Speech API",
  autoSpeakSettingTitle: "Auto-Speak new turns",
  autoSpeakSettingDesc:
    "Automatically play character lines and Dungeon Master narration.",
  fallbackSettingTitle: "Fallback to Web Speech API",
  fallbackSettingDesc: "Use browser voices if Ollama Phonon is unreachable.",
  hebrewPhononHint:
    "Tip: Ollama Phonon's default checkpoint is English-trained. For natural Hebrew speech, switch to Web Speech API (he-IL).",
  serverSpeechDisabledNote:
    "Server has SPEECH_ENABLED=false. Enable fallback or switch to Web Speech API.",
  speechDisabledBody:
    "Speech is disabled. All narration and character dialogue will display as text only.",
  autoBrowserVoice: "Auto (Matching Language)",
  rateLabel: "Rate",
  pitchLabel: "Pitch",
  render3dTitle: "Render Interactive 3D Scene",
  render3dDesc: "Display the Three.js WebGPU diorama above the Chronicle.",
  animationsTitle: "Character & Environment Animations",
  animationsDesc:
    "Animate the Hermit, Spirit Wisp, swaying birches, fireflies, potion orbs, and torch flames.",
  toolChipsTitle: "Show Deterministic Tool Chips",
  toolChipsDesc:
    "Display collapsible world-engine tool results (look, move, take) in the Chronicle.",
  graphicsBackendLabel: "3D Graphics Backend",
  backendAuto: "Auto (WebGPU -> WebGL2)",
  backendWebGL2: "Force WebGL2",
  backendNote:
    "Changing the graphics backend re-initializes the Three.js renderer cleanly in place.",
  modelsEnvNote:
    "Model providers and tiers are configured server-side in .env (see .env.example). Restart the dev server after editing .env.",
  defaultProviderLabel: "Default Provider",
  ollamaHostLabel: "Ollama Host",
  system1Label: "System 1 Decider",
  fastActionLabel: "Fast Action",
  storyChatLabel: "Story Chat",
  characterLabel: "Character (Hermit)",
  speechModelLabel: "Ollama Speech Model",
  dmSampleLine:
    "Birch trees lean over damp stones. A quiet cottage waits to the east.",
  hermitSampleLine:
    "Forty years by these stones, and travelers still ask the wrong questions.",
  rooms: {
    clearing: { name: "A Mossy Clearing", short: "Clearing", badge: "Hermit" },
    cottage: {
      name: "The Abandoned Cottage",
      short: "Cottage",
      badge: "Potion",
    },
    cellar: { name: "The Cellar", short: "Cellar", badge: "Hoard" },
  },
  directions: {
    north: "north",
    south: "south",
    east: "east",
    west: "west",
    up: "up",
    down: "down",
  },
  items: {
    potion: "unlabeled potion",
    hoard: "small hoard of coins",
    rusty_key: "rusty key",
  },
  npcs: {
    hermit: "the hermit",
  },
  quickActions: [
    { label: "Look around", command: "look around" },
    {
      label: "Talk to the hermit",
      command: "talk to the hermit about the cottage",
    },
    { label: "Inventory", command: "check my inventory" },
    { label: "Go east", command: "go east" },
    { label: "Go west", command: "go west" },
    { label: "Go down", command: "go down" },
    { label: "Go up", command: "go up" },
  ],
  interactives: {
    hermit: {
      label: "The Hermit",
      subtitle: "Click to ask about the cottage & cellar",
      command: "talk to the hermit about the cottage and cellar",
    },
    exit_east: {
      label: "Abandoned Cottage (East)",
      subtitle: "Click to go east into the cottage",
      command: "go east",
    },
    potion: {
      label: "Unlabeled Potion",
      subtitle: "Click to pick up the glowing flask",
      command: "take the unlabeled potion",
    },
    trapdoor_locked: {
      label: "Trapdoor (Locked)",
      subtitle: "Click to unlock with the rusty key",
      command: "unlock trapdoor",
    },
    trapdoor_open: {
      label: "Open Trapdoor (Down)",
      subtitle: "Click to descend into the cellar",
      command: "go down",
    },
    exit_west: {
      label: "Cottage Door (West)",
      subtitle: "Click to step back into the mossy clearing",
      command: "go west",
    },
    exit_up: {
      label: "Cellar Ladder (Up)",
      subtitle: "Click to climb back up to the cottage",
      command: "go up",
    },
    hoard: {
      label: "Small Hoard of Coins",
      subtitle: "Click to take the old gold coins",
      command: "take the small hoard of coins",
    },
  },
};

const HE: LocalizedStrings = {
  dir: "rtl",
  appTitle: "הרפתקת Eve",
  appSubtitle:
    "מבוך תלת-ממדי ב-WebGPU · eve 1.5 + System 1 + דיבור Phonon / Web Speech",
  speechOff: "דיבור: כבוי",
  speechBrowser: "דיבור: Web API",
  speechOllama: "דיבור: Phonon",
  settings: "הגדרות",
  newAdventure: "הרפתקה חדשה",
  stop: "עצור",
  speak: "השמע",
  synthesizing: "מסנתז קול...",
  cancel: "ביטול",
  act: "בצע",
  done: "סיום",
  close: "סגור",
  resetDefaults: "איפוס לברירת מחדל",
  testVoice: "בדיקת קול",
  configure: "הגדרות",
  dungeonMaster: "שליט המבוך",
  hermit: "הנזיר",
  speechDisabled: "הדיבור מושתק",
  welcomeEyebrow: "קרחת יער טחובה",
  welcomeTitle: "חקור את העולם מעל ומתחת",
  welcomeBody:
    "לחץ ישירות על דמויות, דלתות, שיקויים או אוצרות בסצנת ה-WebGPU למעלה — או הקלד פקודות משלך למטה.",
  lookAroundBtn: "להביט סביב",
  speakHermitBtn: "לדבר עם הנזיר",
  commandPlaceholder:
    "מה תרצה לעשות? (או לחץ ישירות על עצמים בסצנה התלת-ממדית)",
  dmThinking: "שליט המבוך שוקל את צעדך...",
  hitlGate: "אישור פעולה נדרש",
  offersLabel: "מציע",
  hintLabel: "רמז",
  worldMapTitle: "מפת העולם",
  locationLabel: "מיקום",
  exitsLabel: "יציאות",
  presentLabel: "נוכחים",
  inventoryLabel: "מלאי",
  none: "אין",
  noOne: "אף אחד",
  empty: "ריק",
  voiceStudioTitle: "אולפן קולות",
  engineLabel: "מנוע דיבור",
  autoSpeakLabel: "השמעה אוטומטית",
  on: "פעיל",
  off: "כבוי",
  disabled: "כבוי",
  enabled: "פעיל",
  modelsTitle: "ניתוב מודלים (.env)",
  connectingConfig: "מתחבר ל-/eve/v1/adventure/config...",
  lastRoutedPrefix: "התור האחרון נותב אל",
  resetView: "איפוס מצלמה",
  expand3d: "הרחבת 3D",
  compact3d: "תצוגה קומפקטית",
  stageHint: "גרור לסיבוב · גלול לזום · לחץ על עצמים לפעולה",
  starting3d: "טוען תלת-ממד...",
  warmthAura: "הילת חמימות",
  staticBadge: "ללא אנימציה",
  settingsTitle: "הגדרות הרפתקה",
  settingsSubtitle:
    "ניהול שפה, מנועי דיבור, קולות דמויות וגרפיקת WebGPU תלת-ממדית",
  tabSpeech: "שפה ודיבור",
  tabScene: "סצנת 3D וממשק",
  tabModels: "מודלים (.env)",
  languageLabel: "שפת ממשק והרפתקה",
  languageNote:
    "שולטת בכיוון הממשק (RTL/LTR), תוויות תלת-ממד, שפת הדיבור ושפת הסיפור של שליט המבוך והנזיר.",
  speechEngineLabel: "מנוע דיבור",
  ollamaPhonon: "Ollama Phonon",
  webSpeechApi: "Web Speech API",
  autoSpeakSettingTitle: "השמעה אוטומטית בכל תור",
  autoSpeakSettingDesc: "השמע אוטומטית את דברי הדמויות ואת קריינות שליט המבוך.",
  fallbackSettingTitle: "גיבוי ל-Web Speech API",
  fallbackSettingDesc: "עבור לקולות הדפדפן אם Ollama Phonon אינו זמין.",
  hebrewPhononHint:
    "טיפ: מודל Phonon המקומי של Ollama מאומן בעיקר לאנגלית. לדיבור טבעי בעברית מומלץ לבחור ב-Web Speech API (he-IL).",
  serverSpeechDisabledNote:
    "בשרת מוגדר SPEECH_ENABLED=false. הפעל גיבוי או עבור ל-Web Speech API.",
  speechDisabledBody:
    "הדיבור כבוי. כל הקריינות ודברי הדמויות יוצגו כטקסט בלבד.",
  autoBrowserVoice: "אוטומטי (לפי שפה)",
  rateLabel: "מהירות",
  pitchLabel: "גובה קול",
  render3dTitle: "הצגת סצנת תלת-ממד אינטראקטיבית",
  render3dDesc: "הצג את סצנת ה-Three.js WebGPU מעל יומן ההרפתקה.",
  animationsTitle: "אנימציות דמויות וסביבה",
  animationsDesc:
    "הנפש את הנזיר, רוח הסיפור, עצי הליבנה, הגחליליות, השיקוי ולהבות הלפידים.",
  toolChipsTitle: "הצגת תגיות מנוע העולם",
  toolChipsDesc:
    "הצג תוצאות כלים דטרמיניסטיות מתקפלות (look, move, take) בתוך היומן.",
  graphicsBackendLabel: "מנוע רינדור תלת-ממדי",
  backendAuto: "אוטומטי (WebGPU -> WebGL2)",
  backendWebGL2: "כפה WebGL2",
  backendNote: "שינוי מנוע הרינדור מאתחל מחדש את סצנת ה-Three.js באופן חלק.",
  modelsEnvNote:
    "ספקי המודלים והדרגות מוגדרים בצד השרת בקובץ .env (ראה .env.example). הפעל מחדש את שרת הפיתוח לאחר עריכה.",
  defaultProviderLabel: "ספק ברירת מחדל",
  ollamaHostLabel: "שרת Ollama",
  system1Label: "מודל החלטה System 1",
  fastActionLabel: "פעולה מהירה",
  storyChatLabel: "שיחה וסיפור",
  characterLabel: "דמות (הנזיר)",
  speechModelLabel: "מודל דיבור Ollama",
  dmSampleLine: "עצי ליבנה נוטים מעל טבעת אבנים לחות. בקתה שקטה ממתינה במזרח.",
  hermitSampleLine:
    "ארבעים שנה ליד האבנים האלה, ועוברי אורח עדיין שואלים את השאלות הלא נכונות.",
  rooms: {
    clearing: { name: "קרחת יער טחובה", short: "קרחת יער", badge: "נזיר" },
    cottage: { name: "הבקתה הנטושה", short: "בקתה", badge: "שיקוי" },
    cellar: { name: "המרתף", short: "מרתף", badge: "אוצר" },
  },
  directions: {
    north: "צפון",
    south: "דרום",
    east: "מזרח",
    west: "מערב",
    up: "למעלה",
    down: "למטה",
  },
  items: {
    potion: "שיקוי ללא תווית",
    hoard: "אוצר מטבעות קטן",
    rusty_key: "מפתח חלוד",
  },
  npcs: {
    hermit: "הנזיר",
  },
  quickActions: [
    { label: "להביט סביב", command: "הבט סביב" },
    { label: "לדבר עם הנזיר", command: "דבר עם הנזיר על הבקתה" },
    { label: "מלאי", command: "בדוק את המלאי שלי" },
    { label: "מזרחה", command: "לך מזרחה" },
    { label: "מערבה", command: "לך מערבה" },
    { label: "למטה", command: "רד למטה" },
    { label: "למעלה", command: "עלה למעלה" },
  ],
  interactives: {
    hermit: {
      label: "הנזיר",
      subtitle: "לחץ כדי לשאול על הבקתה והמרתף",
      command: "דבר עם הנזיר ושאל אותו על הבקתה והמרתף",
    },
    exit_east: {
      label: "הבקתה הנטושה (מזרח)",
      subtitle: "לחץ כדי להיכנס מזרחה אל הבקתה",
      command: "לך מזרחה",
    },
    potion: {
      label: "שיקוי ללא תווית",
      subtitle: "לחץ כדי לאסוף את הבקבוקון הזוהר",
      command: "קח את השיקוי ללא תווית",
    },
    trapdoor_locked: {
      label: "דלת סתרים (נעולה)",
      subtitle: "לחץ כדי לפתוח עם המפתח החלוד",
      command: "פתח את נעילת דלת הסתרים",
    },
    trapdoor_open: {
      label: "דלת סתרים פתוחה (למטה)",
      subtitle: "לחץ כדי לרדת אל המרתף",
      command: "רד למטה",
    },
    exit_west: {
      label: "דלת הבקתה (מערב)",
      subtitle: "לחץ כדי לצאת בחזרה אל קרחת היער",
      command: "לך מערבה",
    },
    exit_up: {
      label: "סולם המרתף (למעלה)",
      subtitle: "לחץ כדי לעלות חזרה אל הבקתה",
      command: "עלה למעלה",
    },
    hoard: {
      label: "אוצר מטבעות קטן",
      subtitle: "לחץ כדי לאסוף את מטבעות הזהב העתיקים",
      command: "קח את אוצר המטבעות",
    },
  },
};

export const STRINGS: Record<AppLanguage, LocalizedStrings> = {
  en: EN,
  he: HE,
};
