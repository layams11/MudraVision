import type { FingerExtensionState, FingerName } from '../types/handFeatures';

export type LiveSupportedMudraId =
  | 'pataka'
  | 'tripataka'
  | 'ardhapataka'
  | 'mushti'
  | 'shikhara'
  | 'suchi';

export type LibraryOnlyMudraId =
  | 'alapadma'
  | 'hamsasya'
  | 'kartarimukha'
  | 'mayura'
  | 'ardhachandra'
  | 'arala'
  | 'shukatunda'
  | 'kapittha'
  | 'katakamukha'
  | 'chandrakala'
  | 'padmakosha'
  | 'mukula';

export type SupportedMudraId = LiveSupportedMudraId | LibraryOnlyMudraId;
export type AsamyutaMudraId = SupportedMudraId | 'unknown';

export interface MudraDefinition {
  id: SupportedMudraId;
  name: string;
  sanskrit: string;
  devanagari: string;
  category: 'Asamyuta Hasta (Single-Hand)';
  supportedInLiveClassifier: boolean;
  meaning: string;
  traditionalUsage: string;
  postureSummary: string;
  expectedFingers: Record<FingerName, FingerExtensionState | 'any'>;
  specialCue?: string;
}

export const ASAMYUTA_MUDRAS: MudraDefinition[] = [
  {
    id: 'pataka',
    name: 'Pataka',
    sanskrit: 'Patāka',
    devanagari: 'पताक',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Flag',
    traditionalUsage:
      'Denotes clouds, a forest, night, river, blessing, or the opening of a Bharatanatyam recital.',
    postureSummary: '4 fingers straight together · thumb bent beside palm',
    expectedFingers: {
      thumb: 'curled',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    },
    specialCue: 'Hold all four fingers upright and closely joined; tuck thumb along index base.',
  },
  {
    id: 'tripataka',
    name: 'Tripataka',
    sanskrit: 'Tripatāka',
    devanagari: 'त्रिपताक',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Three parts of a flag',
    traditionalUsage:
      'Signifies a crown, tree, lightning, lamp flame, or drawing a tilaka on the forehead.',
    postureSummary: 'Index, middle, pinky straight · ring bent',
    expectedFingers: {
      thumb: 'curled',
      index: 'extended',
      middle: 'extended',
      ring: 'curled',
      pinky: 'extended',
    },
    specialCue: 'Bend only the ring finger downward while keeping thumb tucked.',
  },
  {
    id: 'ardhapataka',
    name: 'Ardhapataka',
    sanskrit: 'Ardhapatāka',
    devanagari: 'अर्धपताक',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Half-flag',
    traditionalUsage:
      'Represents leaves, a writing tablet, riverbanks, flags, or two objects side by side.',
    postureSummary: 'Index & middle together · ring & pinky curled',
    expectedFingers: {
      thumb: 'curled',
      index: 'extended',
      middle: 'extended',
      ring: 'curled',
      pinky: 'curled',
    },
    specialCue: 'Keep extended index and middle fingers pressed together.',
  },
  {
    id: 'mushti',
    name: 'Mushti',
    sanskrit: 'Muṣṭi',
    devanagari: 'मुष्टि',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Fist',
    traditionalUsage:
      'Conveys steadfastness, grasping hair or objects, courage, and wrestling.',
    postureSummary: 'All 4 fingers curled · thumb wrapped across',
    expectedFingers: {
      thumb: 'curled',
      index: 'curled',
      middle: 'curled',
      ring: 'curled',
      pinky: 'curled',
    },
    specialCue: 'Close all four fingers tightly with the thumb wrapped over them.',
  },
  {
    id: 'shikhara',
    name: 'Shikhara',
    sanskrit: 'Śikhara',
    devanagari: 'शिखर',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Spire / Peak',
    traditionalUsage:
      'Symbolizes a temple spire, bow, Cupid (Manmatha), questioning, or firm resolve.',
    postureSummary: '4 fingers curled · thumb straight up',
    expectedFingers: {
      thumb: 'extended',
      index: 'curled',
      middle: 'curled',
      ring: 'curled',
      pinky: 'curled',
    },
    specialCue: 'Curl four fingers into a fist and raise the thumb upright along the hand axis.',
  },
  {
    id: 'suchi',
    name: 'Suchi',
    sanskrit: 'Sūcī',
    devanagari: 'सूची',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: true,
    meaning: 'Needle',
    traditionalUsage:
      'Signifies the number one, the Supreme Spirit, pointing, city, or world.',
    postureSummary: 'Index straight · thumb & other fingers curled',
    expectedFingers: {
      thumb: 'curled',
      index: 'extended',
      middle: 'curled',
      ring: 'curled',
      pinky: 'curled',
    },
    specialCue: 'Extend only the index finger while curling middle, ring, pinky, and thumb.',
  },
  {
    id: 'alapadma',
    name: 'Alapadma',
    sanskrit: 'Alapadma',
    devanagari: 'अलपद्म',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Bloomed lotus',
    traditionalUsage:
      'Symbolizes a full-bloomed lotus, beauty, praise, moon, or asking a question.',
    postureSummary: 'All 5 digits extended & fanned wide',
    expectedFingers: {
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    },
    specialCue: 'Open and spread all five fingers wide apart evenly.',
  },
  {
    id: 'hamsasya',
    name: 'Hamsasya',
    sanskrit: 'Haṁsāsya',
    devanagari: 'हंसास्य',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: "Swan's beak",
    traditionalUsage:
      'Represents blessing, teaching, tying a sacred thread, painting, or pearl.',
    postureSummary: 'Thumb & index pinch · 3 fingers open',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'partially-bent',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    },
    specialCue: 'Join thumb and index fingertips while keeping middle, ring, and pinky straight.',
  },
  {
    id: 'kartarimukha',
    name: 'Kartarimukha',
    sanskrit: 'Kartarīmukha',
    devanagari: 'कर्तरीमुख',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Scissors face',
    traditionalUsage:
      'Depicts separation, opposition, corner of the eye, lightning, or falling.',
    postureSummary: 'Index & middle spread V · ring & pinky curled',
    expectedFingers: {
      thumb: 'curled',
      index: 'extended',
      middle: 'extended',
      ring: 'curled',
      pinky: 'curled',
    },
  },
  {
    id: 'mayura',
    name: 'Mayura',
    sanskrit: 'Mayūra',
    devanagari: 'मयूर',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Peacock',
    traditionalUsage:
      'Signifies the peacock neck, applying kajal, wiping tears, or gentle persuasion.',
    postureSummary: 'Thumb touches ring tip · 3 fingers open',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'extended',
      middle: 'extended',
      ring: 'partially-bent',
      pinky: 'extended',
    },
  },
  {
    id: 'ardhachandra',
    name: 'Ardhachandra',
    sanskrit: 'Ardhacandra',
    devanagari: 'अर्धचन्द्र',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Half-moon',
    traditionalUsage:
      'Evokes the crescent moon, meditation, prayer, origin, or waist.',
    postureSummary: '4 fingers straight together · thumb out',
    expectedFingers: {
      thumb: 'extended',
      index: 'extended',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    },
  },
  {
    id: 'arala',
    name: 'Arala',
    sanskrit: 'Arāla',
    devanagari: 'अराल',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Curved / Bent',
    traditionalUsage:
      'Represents drinking nectar or poison, strong wind, or wiping sweat.',
    postureSummary: 'Index curved · middle, ring, pinky straight',
    expectedFingers: {
      thumb: 'curled',
      index: 'partially-bent',
      middle: 'extended',
      ring: 'extended',
      pinky: 'extended',
    },
  },
  {
    id: 'shukatunda',
    name: 'Shukatunda',
    sanskrit: 'Śukatuṇḍa',
    devanagari: 'शुकतुण्ड',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: "Parrot's beak",
    traditionalUsage:
      'Denotes shooting an arrow, throwing a spear, or recalling memories.',
    postureSummary: 'Index & ring bent · middle & pinky straight',
    expectedFingers: {
      thumb: 'curled',
      index: 'partially-bent',
      middle: 'extended',
      ring: 'curled',
      pinky: 'extended',
    },
  },
  {
    id: 'kapittha',
    name: 'Kapittha',
    sanskrit: 'Kapittha',
    devanagari: 'कपित्थ',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Wood apple',
    traditionalUsage:
      'Represents Goddess Lakshmi, Saraswati, holding cymbals, or milking.',
    postureSummary: 'Index hooked over thumb · 3 curled',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'partially-bent',
      middle: 'curled',
      ring: 'curled',
      pinky: 'curled',
    },
  },
  {
    id: 'katakamukha',
    name: 'Katakamukha',
    sanskrit: 'Kaṭakāmukha',
    devanagari: 'कटकमुख',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Opening in a bracelet',
    traditionalUsage:
      'Denotes plucking flowers, holding a garland, drawing a bowstring, or offering betel.',
    postureSummary: 'Thumb, index & middle tips meet · 2 open',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'partially-bent',
      middle: 'partially-bent',
      ring: 'extended',
      pinky: 'extended',
    },
  },
  {
    id: 'chandrakala',
    name: 'Chandrakala',
    sanskrit: 'Candrakalā',
    devanagari: 'चन्द्रकला',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Digit of the moon',
    traditionalUsage:
      'Represents the crescent moon on Shiva’s crown or subtle curved forms.',
    postureSummary: 'Thumb & index L-shape · 3 curled',
    expectedFingers: {
      thumb: 'extended',
      index: 'extended',
      middle: 'curled',
      ring: 'curled',
      pinky: 'curled',
    },
  },
  {
    id: 'padmakosha',
    name: 'Padmakosha',
    sanskrit: 'Padmakośa',
    devanagari: 'पद्मकोश',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Lotus bud',
    traditionalUsage:
      'Denotes a fruit, lotus bud, ball, offering flower, or spherical contour.',
    postureSummary: 'All 5 digits evenly cupped',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'partially-bent',
      middle: 'partially-bent',
      ring: 'partially-bent',
      pinky: 'partially-bent',
    },
  },
  {
    id: 'mukula',
    name: 'Mukula',
    sanskrit: 'Mukula',
    devanagari: 'मुकुल',
    category: 'Asamyuta Hasta (Single-Hand)',
    supportedInLiveClassifier: false,
    meaning: 'Closed lotus bud',
    traditionalUsage:
      'Conveys eating, worshipping, a lotus bud, or five arrows of Kamadeva.',
    postureSummary: 'All 5 fingertips converged',
    expectedFingers: {
      thumb: 'partially-bent',
      index: 'partially-bent',
      middle: 'partially-bent',
      ring: 'partially-bent',
      pinky: 'partially-bent',
    },
  },
];

export interface LiveMudraDefinition extends MudraDefinition {
  id: LiveSupportedMudraId;
  supportedInLiveClassifier: true;
}

export const LIVE_SUPPORTED_MUDRAS: LiveMudraDefinition[] =
  ASAMYUTA_MUDRAS.filter(
    (m): m is LiveMudraDefinition => m.supportedInLiveClassifier
  );

export const MUDRA_MAP: Record<SupportedMudraId, MudraDefinition> =
  Object.fromEntries(ASAMYUTA_MUDRAS.map((m) => [m.id, m])) as Record<
    SupportedMudraId,
    MudraDefinition
  >;
