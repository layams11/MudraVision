import type { FingerExtensionState, FingerName } from '../types/handFeatures';
import { ASAMYUTA_MUDRAS, type SupportedMudraId } from './asamyutaCatalog';

export type SamyutaMudraId =
  | 'anjali'
  | 'kapota'
  | 'karkata'
  | 'swastika'
  | 'dola'
  | 'pushpaputa'
  | 'utsanga'
  | 'shivalinga'
  | 'katakavardhana'
  | 'matsya'
  | 'kurma'
  | 'garuda';

export interface MudraShloka {
  devanagari: string;
  transliteration: string;
  translation: string;
  source: string;
}

export interface AnatomicalStep {
  step: number;
  region: string;
  instruction: string;
  jointCue: string;
}

export interface AsamyutaReferenceDetails {
  shloka: MudraShloka;
  palmOrientation: string;
  anatomicalSteps: AnatomicalStep[];
}

export interface SamyutaMudraReference {
  id: SamyutaMudraId;
  classification: 'samyuta';
  name: string;
  sanskrit: string;
  devanagari: string;
  meaning: string;
  traditionalUsage: string;
  leftHandBase: string;
  rightHandBase: string;
  handRelation: string;
  palmOrientation: string;
  shloka: MudraShloka;
  anatomicalSteps: AnatomicalStep[];
}

export interface AsamyutaMudraReference {
  id: SupportedMudraId;
  classification: 'asamyuta';
  name: string;
  sanskrit: string;
  devanagari: string;
  meaning: string;
  traditionalUsage: string;
  postureSummary: string;
  supportedInLiveClassifier: boolean;
  expectedFingers: Record<FingerName, FingerExtensionState | 'any'>;
  palmOrientation: string;
  shloka: MudraShloka;
  anatomicalSteps: AnatomicalStep[];
}

export type MudraReferenceEntry =
  | AsamyutaMudraReference
  | SamyutaMudraReference;

const ASAMYUTA_DETAILS: Record<SupportedMudraId, AsamyutaReferenceDetails> = {
  pataka: {
    shloka: {
      devanagari:
        'प्रसारितांगुलीः सन्निवेश्याङ्गुष्ठं तु कुञ्चितम् । पताक इति विख्यातः नाट्ये नृत्ये च सर्वदा ॥',
      transliteration:
        'Prasāritāṅgulīḥ sanniveśyāṅguṣṭhaṁ tu kuñcitam | Patāka iti vikhyātaḥ nāṭye nṛtye ca sarvadā ||',
      translation:
        'With all four fingers extended close together and the thumb bent inward, this celebrated gesture is known as Pataka.',
      source: 'Abhinaya Darpana · v. 94',
    },
    palmOrientation: 'Forward or upward depending on context; wrist neutral and firm.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Four Fingers',
        instruction: 'Extend index, middle, ring, and pinky fingers fully straight and press their lateral edges gently together without gaps.',
        jointCue: 'PIP & DIP ≈ 165°–180°',
      },
      {
        step: 2,
        region: 'Thumb Placement',
        instruction: 'Bend the thumb IP joint inward so the thumb rests neatly alongside the lower edge of the index finger base.',
        jointCue: 'Thumb IP flexed · near index MCP',
      },
      {
        step: 3,
        region: 'Palm Plane',
        instruction: 'Keep the metacarpal arch flat and broad like a banner or flag so the silhouette remains crisp from front and side angles.',
        jointCue: 'Minimal palm cupping',
      },
    ],
  },
  tripataka: {
    shloka: {
      devanagari:
        'पताके तु यदा वक्रा अनामिका संभवेत् सदा । त्रिपताक इति ज्ञेयः मुकुटादिषु योज्यते ॥',
      transliteration:
        'Patāke tu yadā vakrā anāmikā sambhavet sadā | Tripatāka iti jñeyaḥ mukuṭādiṣu yojyate ||',
      translation:
        'When the ring finger bends inward from the Pataka posture, it becomes Tripataka, used to depict crowns, trees, and sacred flames.',
      source: 'Abhinaya Darpana · v. 102',
    },
    palmOrientation: 'Vertical facing forward or angled slightly inward near brow for tilaka.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Base Posture',
        instruction: 'Begin from a clean Pataka hand with index, middle, and pinky fingers upright and aligned.',
        jointCue: 'Start in Pataka',
      },
      {
        step: 2,
        region: 'Ring Finger Isolation',
        instruction: 'Flex the ring finger smoothly at the PIP joint to drop its tip toward the upper palm while resisting sympathetically bending the pinky.',
        jointCue: 'Ring PIP bent < 120°',
      },
      {
        step: 3,
        region: 'Thumb & Pinky Balance',
        instruction: 'Keep the thumb tucked beside the index base and hold the pinky crisp and straight to complete the three-part crown silhouette.',
        jointCue: 'Index, Middle, Pinky straight',
      },
    ],
  },
  ardhapataka: {
    shloka: {
      devanagari:
        'त्रिपताके कनिष्ठापि वक्रा चेदर्धपताककः । पल्लवे फलके तीरे ध्वजे च विनियुज्यते ॥',
      transliteration:
        'Tripatāke kaniṣṭhāpi vakrā ced ardhapatākakaḥ | Pallave phalake tīre dhvaje ca viniyujyate ||',
      translation:
        'When the little finger also bends from Tripataka, it forms Ardhapataka, used for leaves, writing tablets, riverbanks, and flags.',
      source: 'Abhinaya Darpana · v. 106',
    },
    palmOrientation: 'Vertical or diagonal; edge facing viewer to emphasize the paired fingers.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Extended Pair',
        instruction: 'Hold the index and middle fingers straight upward and pressed flush against each other.',
        jointCue: 'Index & Middle PIP ≈ 170°',
      },
      {
        step: 2,
        region: 'Folded Pair',
        instruction: 'Bend both the ring and little fingers down at their PIP and DIP joints toward the palm without tightening into a fist.',
        jointCue: 'Ring & Pinky flexed',
      },
      {
        step: 3,
        region: 'Thumb Anchor',
        instruction: 'Rest the bent thumb lightly along the radial side of the palm near the index knuckle.',
        jointCue: 'Thumb tucked, not splayed',
      },
    ],
  },
  mushti: {
    shloka: {
      devanagari:
        'चतुरांगुलयः पाणौ संकुचिता मुष्टिरुच्यते । स्थैर्ये कचग्रहे दाढर्ये युद्धे च विनियुज्यते ॥',
      transliteration:
        'Caturaṅgulayaḥ pāṇau saṅkucitā muṣṭir ucyate | Sthairye kacagrahe dāḍhrye yuddhe ca viniyujyate ||',
      translation:
        'When all four fingers fold tightly into the palm with the thumb across them, it is Mushti—denoting steadfastness, courage, and grasping.',
      source: 'Abhinaya Darpana · v. 136',
    },
    palmOrientation: 'Front, side, or upward at chest level depending on dramatic emphasis.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Finger Curl',
        instruction: 'Roll index, middle, ring, and pinky fingers sequentially from DIP to PIP into the center of the palm.',
        jointCue: 'All 4 fingers PIP < 110°',
      },
      {
        step: 2,
        region: 'Thumb Seal',
        instruction: 'Wrap the thumb firmly across the middle phalanges of the folded index and middle fingers.',
        jointCue: 'Thumb flexed across palm',
      },
      {
        step: 3,
        region: 'Wrist & Tension',
        instruction: 'Keep the wrist aligned straight with the forearm so the fist communicates quiet strength without locking the shoulder.',
        jointCue: 'Neutral wrist line',
      },
    ],
  },
  shikhara: {
    shloka: {
      devanagari:
        'मुष्टौ तु यदि चोर्ध्वा स्यादंगुष्ठः शिखरः स्मृतः । मदने कार्मुके स्तम्भे निश्चये च प्रयुज्यते ॥',
      transliteration:
        'Muṣṭau tu yadi cordhvā syād aṅguṣṭhaḥ śikharaḥ smṛtaḥ | Madane kārmuke stambhe niścaye ca prayujyate ||',
      translation:
        'When the thumb rises straight upward from the Mushti fist, it is Shikhara—signifying a temple spire, a bow, pillars, and firm resolve.',
      source: 'Abhinaya Darpana · v. 140',
    },
    palmOrientation: 'Side-facing profile so the upright thumb spire reads clearly.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Fist Foundation',
        instruction: 'Fold index, middle, ring, and pinky fingers cleanly into a compact Mushti fist against the palm.',
        jointCue: '4 fingers fully curled',
      },
      {
        step: 2,
        region: 'Thumb Elevation',
        instruction: 'Extend the thumb straight upward vertically, aligning it with the vertical plane of the knuckles like a spire.',
        jointCue: 'Thumb IP straight · upright',
      },
      {
        step: 3,
        region: 'Profile Framing',
        instruction: 'Rotate the forearm slightly so the index edge faces the audience and the elevated thumb forms a sharp vertical peak.',
        jointCue: 'Clean vertical axis',
      },
    ],
  },
  suchi: {
    shloka: {
      devanagari:
        'कपित्थे तर्जनी यत्र प्रसृता सूचिका भवेत् । एकत्वे परमात्मनि नगरे च प्रयुज्यते ॥',
      transliteration:
        'Kapitthe tarjanī yatra prasṛtā sūcikā bhavet | Ekatve paramātmani nagare ca prayujyate ||',
      translation:
        'When the index finger extends straight like a needle while the other fingers remain held down, it is Suchi—evoking unity, the cosmos, and pointing.',
      source: 'Abhinaya Darpana · v. 148',
    },
    palmOrientation: 'Palm forward or slightly oblique; index tip directs the viewer’s gaze.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Index Extension',
        instruction: 'Extend the index finger completely upright like a fine needle, engaging all three phalanges smoothly.',
        jointCue: 'Index PIP & DIP ≈ 175°',
      },
      {
        step: 2,
        region: 'Remaining Trio',
        instruction: 'Curl middle, ring, and pinky fingers securely into the palm so they do not drift outward.',
        jointCue: 'Mid/Ring/Pinky curled',
      },
      {
        step: 3,
        region: 'Thumb Lock',
        instruction: 'Press the bent thumb gently over the curled middle finger to keep the fist compact beneath the raised index.',
        jointCue: 'Thumb resting on middle PIP',
      },
    ],
  },
  alapadma: {
    shloka: {
      devanagari:
        'अंगुलीनां पृथक्भावात् प्रसारिता अलपद्मः । पूर्णपद्मे च सौन्दर्ये चंद्रे च विनियुज्यते ॥',
      transliteration:
        'Aṅgulīnāṁ pṛthakbhāvāt prasāritā alapadmaḥ | Pūrṇapadme ca saundarye candre ca viniyujyate ||',
      translation:
        'With every finger opened wide and curved gracefully like petals, Alapadma symbolizes a full-bloomed lotus, beauty, and the moon.',
      source: 'Abhinaya Darpana · v. 160',
    },
    palmOrientation: 'Slightly upturned with relaxed wrist, often rotated smoothly around the wrist joint.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Radial Spread',
        instruction: 'Fan all five digits outward from the center of the palm as evenly as possible.',
        jointCue: 'High abduction gaps',
      },
      {
        step: 2,
        region: 'Petal Arch',
        instruction: 'Allow subtle natural extension tension so each finger radiates outward like an open lotus petal.',
        jointCue: 'Pinky & Thumb fanned wide',
      },
      {
        step: 3,
        region: 'Wrist Rotation',
        instruction: 'Maintain a buoyant, open palm cup while turning gently from the wrist.',
        jointCue: 'Supple wrist articulation',
      },
    ],
  },
  hamsasya: {
    shloka: {
      devanagari:
        'अंगुष्ठतर्जनीयोगात् हंसास्य इति कीर्तितः । मांगल्यसूत्रबन्धे च मौक्तिके च प्रयुज्यते ॥',
      transliteration:
        'Aṅguṣṭhatarjanīyogāt haṁsāsya iti kīrtitaḥ | Māṅgalyasūtrabandhe ca mauktike ca prayujyate ||',
      translation:
        'Joining the tips of the thumb and index finger while opening the rest forms Hamsasya, the swan’s beak, expressing blessing and delicacy.',
      source: 'Abhinaya Darpana · v. 165',
    },
    palmOrientation: 'Forward or delicately tilted toward the object of focus.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Beak Pinch',
        instruction: 'Touch the pad of the thumb lightly to the tip of the index finger to form an airy teardrop ring.',
        jointCue: 'Thumb-Index distance ≈ 0',
      },
      {
        step: 2,
        region: 'Three Open Fingers',
        instruction: 'Extend middle, ring, and pinky fingers smoothly upward and slightly fanned.',
        jointCue: 'Mid/Ring/Pinky extended',
      },
      {
        step: 3,
        region: 'Softness',
        instruction: 'Keep the ring light and unpressed so the gesture radiates grace rather than tension.',
        jointCue: 'Balanced oval loop',
      },
    ],
  },
  kartarimukha: {
    shloka: {
      devanagari:
        'अर्धपताके तर्जनीमध्यमे पृथक् स्थिते । कर्तरीमुख इत्युक्तः विप्रयोगे प्रयुज्यते ॥',
      transliteration:
        'Ardhapatāke tarjanīmadhyame pṛthak sthite | Kartarīmukha ityuktaḥ viprayoge prayujyate ||',
      translation:
        'Separating the index and middle fingers from Ardhapataka forms Kartarimukha, the scissors face, depicting separation and opposition.',
      source: 'Abhinaya Darpana · v. 111',
    },
    palmOrientation: 'Forward with a crisp V angle between index and middle fingers.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Scissors Blades',
        instruction: 'Extend index and middle fingers straight and spread them apart in a clear V-shape.',
        jointCue: 'Index-Middle wide spread',
      },
      {
        step: 2,
        region: 'Folded Base',
        instruction: 'Bend ring and pinky fingers down against the upper palm.',
        jointCue: 'Ring & Pinky flexed',
      },
      {
        step: 3,
        region: 'Thumb Support',
        instruction: 'Rest the bent thumb lightly across the folded ring finger.',
        jointCue: 'Thumb flexed inward',
      },
    ],
  },
  mayura: {
    shloka: {
      devanagari:
        'अनामिकांगुष्ठयोगात् मयूर इति संज्ञितः । मयूरग्रीवाकज्जले च नेत्रमार्जने प्रयुज्यते ॥',
      transliteration:
        'Anāmikāṅguṣṭhayogāt mayūra iti saṁjñitaḥ | Mayūragrīvākajjale ca netramārjane prayujyate ||',
      translation:
        'Touching the thumb tip to the ring fingertip creates Mayura, the peacock gesture, used for graceful adornment and wiping tears.',
      source: 'Abhinaya Darpana · v. 115',
    },
    palmOrientation: 'Forward or turned slightly sideways so the ring-thumb contact reads clearly.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Ring-Thumb Join',
        instruction: 'Curve the ring finger forward to touch the tip of the thumb gently at the palm center.',
        jointCue: 'Thumb-Ring tip contact',
      },
      {
        step: 2,
        region: 'Crown & Tail',
        instruction: 'Hold index, middle, and pinky fingers straight and upright.',
        jointCue: 'Index, Mid, Pinky straight',
      },
      {
        step: 3,
        region: 'Wrist Curve',
        instruction: 'Give the wrist a soft outward tilt to evoke the poise of a peacock neck.',
        jointCue: 'Gentle lateral inclination',
      },
    ],
  },
  ardhachandra: {
    shloka: {
      devanagari:
        'पताके प्रसारिते अंगुष्ठे अर्धचन्द्रः प्रकीर्तितः । बालेन्दुप्रार्थने ध्याने मूलोद्गमे प्रयुज्यते ॥',
      transliteration:
        'Patāke prasārite aṅguṣṭhe ardhacandraḥ prakīrtitaḥ | Bālenduprārthane dhyāne mūlodgame prayujyate ||',
      translation:
        'Extending the thumb outward from Pataka shapes Ardhachandra, the crescent moon, expressing meditation, prayer, and origin.',
      source: 'Abhinaya Darpana · v. 119',
    },
    palmOrientation: 'Facing forward or cupped slightly sideways around the wrist.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Joined Blade',
        instruction: 'Keep index, middle, ring, and pinky fingers straight and pressed closely together.',
        jointCue: '4 fingers straight & joined',
      },
      {
        step: 2,
        region: 'Thumb Abduction',
        instruction: 'Swing the thumb straight outward at nearly a right angle to form a clean crescent curve.',
        jointCue: 'Thumb abducted outward',
      },
      {
        step: 3,
        region: 'Flat Frame',
        instruction: 'Avoid curling any fingertips; preserve the open arc between thumb and index.',
        jointCue: 'Clean L-shaped base',
      },
    ],
  },
  arala: {
    shloka: {
      devanagari:
        'पताके तर्जनी वक्रा अराल इति संज्ञितः । विषपाने अमृते वाते घर्ममार्जने प्रयुज्यते ॥',
      transliteration:
        'Patāke tarjanī vakrā arāla iti saṁjñitaḥ | Viṣapāne amṛte vāte gharmamārjane prayujyate ||',
      translation:
        'Bending the index finger inward from Pataka yields Arala, representing strong wind, sipping nectar or poison, and wiping sweat.',
      source: 'Abhinaya Darpana · v. 124',
    },
    palmOrientation: 'Oblique or facing downward when signifying wind or liquid.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Index Hook',
        instruction: 'Keep middle, ring, and pinky fingers extended straight while curving the index finger inward.',
        jointCue: 'Index partially bent',
      },
      {
        step: 2,
        region: 'Thumb Position',
        instruction: 'Keep the thumb bent slightly inward beneath the index base.',
        jointCue: 'Thumb curved inward',
      },
      {
        step: 3,
        region: 'Flowing Tension',
        instruction: 'Avoid rigidly folding the index; preserve a sweeping bent silhouette.',
        jointCue: 'Mid/Ring/Pinky upright',
      },
    ],
  },
  shukatunda: {
    shloka: {
      devanagari:
        'अराले अनामिका वक्रा शुकतुण्डः प्रकीर्तितः । बाणप्रयोगे कुन्ते च स्मृतौ च विनियुज्यते ॥',
      transliteration:
        'Arāle anāmikā vakrā śukatuṇḍaḥ prakīrtitaḥ | Bāṇaprayoge kunte ca smṛtau ca viniyujyate ||',
      translation:
        'When both the index and ring fingers bend inward, it forms Shukatunda—the parrot’s beak—used for arrows, spears, and memory.',
      source: 'Abhinaya Darpana · v. 129',
    },
    palmOrientation: 'Forward with slight outward tension at the wrist.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Alternating Profile',
        instruction: 'Curve the index finger moderately and bend the ring finger more sharply inward.',
        jointCue: 'Index & Ring bent',
      },
      {
        step: 2,
        region: 'Extended Pillars',
        instruction: 'Hold the middle and pinky fingers upright and crisp for contrast.',
        jointCue: 'Middle & Pinky straight',
      },
      {
        step: 3,
        region: 'Thumb Base',
        instruction: 'Keep the thumb tucked gently along the lower index knuckle.',
        jointCue: 'Thumb bent inward',
      },
    ],
  },
  kapittha: {
    shloka: {
      devanagari:
        'शिखरे तर्जनी वक्रा अंगुष्ठोपरि संस्थिता । कपित्थ इति विख्यातः लक्ष्म्यां तालधृतौ मतः ॥',
      transliteration:
        'Śikhare tarjanī vakrā aṅguṣṭhopari saṁsthitā | Kapittha iti vikhyātaḥ lakṣmyāṁ tāladhṛtau mataḥ ||',
      translation:
        'Curving the index finger over the upright thumb of Shikhara creates Kapittha, associated with Goddess Lakshmi, Saraswati, and holding cymbals.',
      source: 'Abhinaya Darpana · v. 143',
    },
    palmOrientation: 'Side or three-quarter profile so the looped index over thumb stands out.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Shikhara Core',
        instruction: 'Curl middle, ring, and pinky fingers into the palm while raising the thumb straight.',
        jointCue: 'Start in Shikhara',
      },
      {
        step: 2,
        region: 'Index Arch',
        instruction: 'Arch the index finger smoothly over the top of the upright thumb so its tip rests lightly on the thumb nail.',
        jointCue: 'Index looped over thumb',
      },
      {
        step: 3,
        region: 'Balanced Grip',
        instruction: 'Hold firmly without squeezing so the curve reads cleanly like a round wood apple.',
        jointCue: 'Compact rounded silhouette',
      },
    ],
  },
  katakamukha: {
    shloka: {
      devanagari:
        'कपित्थे तर्जनीमध्यमांगुष्ठाग्रयुतिर्भवेत् । कटकामुख इत्युक्तः कुसुमग्रहणे मतः ॥',
      transliteration:
        'Kapitthe tarjanīmadhyamāṅguṣṭhāgrayutir bhavet | Kaṭakāmukha ityuktaḥ kusumagrahaṇe mataḥ ||',
      translation:
        'Bringing the thumb, index, and middle fingertips together while extending the remaining two forms Katakamukha, used for plucking flowers and holding garlands.',
      source: 'Abhinaya Darpana · v. 145',
    },
    palmOrientation: 'Oblique or forward, commonly poised near shoulder level.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Tri-Finger Aperture',
        instruction: 'Meet the tips of the thumb, index, and middle fingers gently to create a crisp circular bracelet opening.',
        jointCue: '3 tips converged',
      },
      {
        step: 2,
        region: 'Trailing Pair',
        instruction: 'Extend the ring and pinky fingers gracefully upward and slightly angled outward.',
        jointCue: 'Ring & Pinky open',
      },
      {
        step: 3,
        region: 'Refined Wrist',
        instruction: 'Relax the shoulders and elevate the elbow slightly to project classical elegance.',
        jointCue: 'Soft wrist extension',
      },
    ],
  },
  chandrakala: {
    shloka: {
      devanagari:
        'सूच्यां प्रसारिते अंगुष्ठे चन्द्रकला प्रकीर्तिता । शशाङ्ककलिकायां च मुकुटे च प्रयुज्यते ॥',
      transliteration:
        'Sūcyāṁ prasārite aṅguṣṭhe candrakalā prakīrtitā | Śaśāṅkakalikāyāṁ ca mukuṭe ca prayujyate ||',
      translation:
        'Extending the thumb outward from Suchi yields Chandrakala, evoking the crescent digit of the moon adorning Shiva’s crown.',
      source: 'Abhinaya Darpana · v. 154',
    },
    palmOrientation: 'Forward facing to frame the crisp right-angle crescent silhouette.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'L-Shape Frame',
        instruction: 'Extend the index finger vertically and abduct the thumb straight out horizontally.',
        jointCue: 'Thumb & Index ≈ 90°',
      },
      {
        step: 2,
        region: 'Closed Trio',
        instruction: 'Keep middle, ring, and pinky fingers curled neatly into the palm.',
        jointCue: '3 fingers folded',
      },
      {
        step: 3,
        region: 'Negative Space',
        instruction: 'Maintain an open arc between the thumb and index web to emphasize the moon’s curve.',
        jointCue: 'Clear radial gap',
      },
    ],
  },
  padmakosha: {
    shloka: {
      devanagari:
        'कुञ्चितांगुलयः सर्वाः पद्मकोशः प्रकीर्तितः । फले च कुङ्मले बाले वर्तुले च प्रयुज्यते ॥',
      transliteration:
        'Kuñcitāṅgulayaḥ sarvāḥ padmakośaḥ prakīrtitaḥ | Phale ca kuṅmale bāle vartule ca prayujyate ||',
      translation:
        'Evenly cupping all five fingers without letting their tips touch forms Padmakosha, representing a lotus bud, round fruit, or floral offering.',
      source: 'Abhinaya Darpana · v. 156',
    },
    palmOrientation: 'Upward facing like a small chalice or suspended downward for offering.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Even Cupping',
        instruction: 'Flex all five digits gently at MCP, PIP, and DIP joints to shape a hollow sphere.',
        jointCue: 'All 5 partially bent',
      },
      {
        step: 2,
        region: 'Tip Spacing',
        instruction: 'Keep noticeable gaps between the fingertips so the hand reads as an opening bud rather than a closed cluster.',
        jointCue: 'Tips separated evenly',
      },
      {
        step: 3,
        region: 'Palm Hollow',
        instruction: 'Deepen the center of the palm gracefully without straining the wrist.',
        jointCue: 'Spherical cup profile',
      },
    ],
  },
  mukula: {
    shloka: {
      devanagari:
        'पञ्चांगुल्यग्रसंयोगात् मुकुलः परिकीर्तितः । भोजने पूजने चैव कुङ्मले च प्रयुज्यते ॥',
      transliteration:
        'Pañcāṅgulyagrasaṁyogāt mukulaḥ parikīrtitaḥ | Bhojane pūjane caiva kuṅmale ca prayujyate ||',
      translation:
        'Drawing all five fingertips together into a single tapered point produces Mukula, signifying worship, eating, and a closed lotus bud.',
      source: 'Abhinaya Darpana · v. 169',
    },
    palmOrientation: 'Pointing upward at heart or eye level.',
    anatomicalSteps: [
      {
        step: 1,
        region: 'Tip Convergence',
        instruction: 'Gather the tips of thumb, index, middle, ring, and pinky snugly at one central apex.',
        jointCue: 'All 5 tips touching',
      },
      {
        step: 2,
        region: 'Tapered Arch',
        instruction: 'Keep the fingers softly elongated into a flame-like bud rather than crunching the joints flat.',
        jointCue: 'Smooth conical profile',
      },
      {
        step: 3,
        region: 'Wrist Alignment',
        instruction: 'Keep the forearm balanced so the pointed apex aims directly skyward.',
        jointCue: 'Vertical apex axis',
      },
    ],
  },
};

export const ASAMYUTA_REFERENCES: AsamyutaMudraReference[] = ASAMYUTA_MUDRAS.map(
  (mudra) => ({
    id: mudra.id,
    classification: 'asamyuta' as const,
    name: mudra.name,
    sanskrit: mudra.sanskrit,
    devanagari: mudra.devanagari,
    meaning: mudra.meaning,
    traditionalUsage: mudra.traditionalUsage,
    postureSummary: mudra.postureSummary,
    supportedInLiveClassifier: mudra.supportedInLiveClassifier,
    expectedFingers: mudra.expectedFingers,
    palmOrientation: ASAMYUTA_DETAILS[mudra.id].palmOrientation,
    shloka: ASAMYUTA_DETAILS[mudra.id].shloka,
    anatomicalSteps: ASAMYUTA_DETAILS[mudra.id].anatomicalSteps,
  })
);

export const SAMYUTA_REFERENCES: SamyutaMudraReference[] = [
  {
    id: 'anjali',
    classification: 'samyuta',
    name: 'Anjali',
    sanskrit: 'Añjali',
    devanagari: 'अञ्जलि',
    meaning: 'Salutation / Offering',
    traditionalUsage:
      'Held above the crown for deities, at the brow for teachers (guru), and at the chest for greeting elders and audiences.',
    leftHandBase: 'Pataka',
    rightHandBase: 'Pataka',
    handRelation: 'Both palms pressed flat together vertically',
    palmOrientation: 'Palms facing inward, centered on midline',
    shloka: {
      devanagari:
        'पताकौ संयुतौ सम्यक् अञ्जलिः परिकीर्तितः । देवतानां गुरूणां च विप्राणां च नमस्कृतौ ॥',
      transliteration:
        'Patākau saṁyutau samyak añjaliḥ parikīrtitaḥ | Devatānāṁ gurūṇāṁ ca viprāṇāṁ ca namaskṛtau ||',
      translation:
        'When two Pataka hands are joined evenly together, it is Anjali—offered in reverence to deities, gurus, and honored guests.',
      source: 'Abhinaya Darpana · v. 176',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Paired Base',
        instruction: 'Form crisp, identical Pataka hands with all four fingers straight and joined on both sides.',
        jointCue: 'Left & Right Pataka',
      },
      {
        step: 2,
        region: 'Palm Seal',
        instruction: 'Press palms and matching fingertips evenly together with zero lateral slip.',
        jointCue: 'Full palmar contact',
      },
      {
        step: 3,
        region: 'Height Elevation',
        instruction: 'Place above the head for the divine, between the brows for gurus, or over the sternum for general namaskaram.',
        jointCue: 'Elbows open symmetrically',
      },
    ],
  },
  {
    id: 'kapota',
    classification: 'samyuta',
    name: 'Kapota',
    sanskrit: 'Kapota',
    devanagari: 'कपोत',
    meaning: 'Dove / Humble Greeting',
    traditionalUsage:
      'Expresses respectful salutation, conversation with a teacher, humility, or agreement.',
    leftHandBase: 'Pataka',
    rightHandBase: 'Pataka',
    handRelation: 'Joined at wrist base, fingertips, and sides with hollow center',
    palmOrientation: 'Palms softly cupped toward each other',
    shloka: {
      devanagari:
        'पार्श्वतश्चापि संयुक्तावञ्जलौ च कपोतकः । प्रणामे गुरुसंभाषे विनये च प्रयुज्यते ॥',
      transliteration:
        'Pārśvataścāpi saṁyuktāv añjalau ca kapotakaḥ | Praṇāme gurusaṁbhāṣe vinaye ca prayujyate ||',
      translation:
        'When the hands of Anjali join at the sides and fingertips leaving a gentle hollow within, it is Kapota—signifying humility and respect.',
      source: 'Abhinaya Darpana · v. 178',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Perimeter Contact',
        instruction: 'Join the heels of both wrists, the outer edges of the hands, and the tips of all fingers together.',
        jointCue: 'Ring contact around palm',
      },
      {
        step: 2,
        region: 'Inner Chamber',
        instruction: 'Arch the center of both palms gently apart to create a hollow space resembling a dove’s chest.',
        jointCue: 'Slight MCP flexion',
      },
      {
        step: 3,
        region: 'Chest Framing',
        instruction: 'Hold lightly at chest height with softened elbows and calm posture.',
        jointCue: 'Balanced bilateral symmetry',
      },
    ],
  },
  {
    id: 'karkata',
    classification: 'samyuta',
    name: 'Karkata',
    sanskrit: 'Karkaṭa',
    devanagari: 'कर्कट',
    meaning: 'Crab / Interlocked',
    traditionalUsage:
      'Signifies arrival of a crowd, stretching the limbs, blowing a conch, or flexing a bow.',
    leftHandBase: 'Open 5-finger',
    rightHandBase: 'Open 5-finger',
    handRelation: 'Fingers interlaced cleanly between both hands',
    palmOrientation: 'Palms facing inward or turned outward while stretching',
    shloka: {
      devanagari:
        'अन्योन्यांगुलिसंश्लेषात् कर्कटः परिकीर्तितः । समूहस्यागमे चैव तुन्दप्रदर्शने मतः ॥',
      transliteration:
        'Anyonyāṅgulisaṁśleṣāt karkaṭaḥ parikīrtitaḥ | Samūhasyāgame caiva tundapradarśane mataḥ ||',
      translation:
        'Interlocking the fingers of both hands forms Karkata, the crab, used for gatherings, stretching limbs, and holding a conch.',
      source: 'Abhinaya Darpana · v. 180',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Interlace Fingers',
        instruction: 'Slide the fingers of left and right hands deeply between one another alternating cleanly.',
        jointCue: 'Full web-to-web interlock',
      },
      {
        step: 2,
        region: 'Thumb Rest',
        instruction: 'Align thumbs side by side or wrap them gently over the opposite index bases.',
        jointCue: 'Secure bilateral lock',
      },
      {
        step: 3,
        region: 'Dynamic Direction',
        instruction: 'Hold inward for quiet framing or press palms outward to depict expansion and strength.',
        jointCue: 'Wrist flex/extend control',
      },
    ],
  },
  {
    id: 'swastika',
    classification: 'samyuta',
    name: 'Swastika',
    sanskrit: 'Svastika',
    devanagari: 'स्वस्तिक',
    meaning: 'Crossed / Auspicious',
    traditionalUsage:
      'Depicts a crocodile, speaking timidly, shielding oneself, or auspicious intersections.',
    leftHandBase: 'Pataka',
    rightHandBase: 'Pataka',
    handRelation: 'Two Pataka hands crossed evenly at the wrists',
    palmOrientation: 'Palms facing inward or diagonally outward',
    shloka: {
      devanagari:
        'मणिबन्धे च संयोगे पताकौ स्वस्तिकः स्मृतः । मकरे च प्रयुज्येत वचने भीरुतामते ॥',
      transliteration:
        'Maṇibandhe ca saṁyoge patākau svastikaḥ smṛtaḥ | Makare ca prayujyeta vacane bhīrutāmate ||',
      translation:
        'Crossing two Pataka hands cleanly at the wrists gives Swastika, representing auspicious symmetry and the crocodile.',
      source: 'Abhinaya Darpana · v. 182',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Base Hands',
        instruction: 'Hold both hands in crisp Pataka with fingers joined and thumbs tucked.',
        jointCue: 'Dual Pataka forms',
      },
      {
        step: 2,
        region: 'Wrist Cross',
        instruction: 'Cross the right wrist gently over the left wrist forming a balanced X silhouette.',
        jointCue: 'Clean wrist intersection',
      },
      {
        step: 3,
        region: 'Shoulder Line',
        instruction: 'Position in front of the torso with relaxed shoulders and even outward angle.',
        jointCue: 'Symmetric forearm tilt',
      },
    ],
  },
  {
    id: 'dola',
    classification: 'samyuta',
    name: 'Dola',
    sanskrit: 'Dola',
    devanagari: 'दोल',
    meaning: 'Swing / Suspended',
    traditionalUsage:
      'Marks the opening stance of Natya, relaxed suspension, or gentle swaying motion.',
    leftHandBase: 'Pataka',
    rightHandBase: 'Pataka',
    handRelation: 'Both Pataka hands lowered symmetrically along the thighs',
    palmOrientation: 'Palms facing inward toward body sides',
    shloka: {
      devanagari:
        'पताकौ ऊरुदेशे तु स्थितौ दोलः प्रकीर्तितः । नाट्यारम्भे प्रयुज्येत इति भरतशासने ॥',
      transliteration:
        'Patākau ūrudeśe tu sthitau dolaḥ prakīrtitaḥ | Nāṭyārambhe prayujyeta iti bharataśāsane ||',
      translation:
        'Both Pataka hands resting poised along the thighs form Dola, prescribed at the opening of classical dance.',
      source: 'Abhinaya Darpana · v. 184',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Lowered Pataka',
        instruction: 'Shape both hands in crisp Pataka with thumbs gently tucked along the radial edges.',
        jointCue: 'Dual straight Pataka',
      },
      {
        step: 2,
        region: 'Thigh Framing',
        instruction: 'Suspend hands smoothly along the sides of the thighs without pressing rigidly against the legs.',
        jointCue: 'Grounded neutral drape',
      },
      {
        step: 3,
        region: 'Upper Poise',
        instruction: 'Lengthen the spine and drop the shoulders so the hanging line communicates quiet readiness.',
        jointCue: 'Relaxed elbow hang',
      },
    ],
  },
  {
    id: 'pushpaputa',
    classification: 'samyuta',
    name: 'Pushpaputa',
    sanskrit: 'Puṣpapuṭa',
    devanagari: 'पुष्पपुट',
    meaning: 'Basket of Flowers',
    traditionalUsage:
      'Used for offering flowers at the beginning of a recital, evening lamp offerings, and receiving water or blessings.',
    leftHandBase: 'Sarpaśīrṣa / Cupped Pataka',
    rightHandBase: 'Sarpaśīrṣa / Cupped Pataka',
    handRelation: 'Inner little-finger borders joined side by side',
    palmOrientation: 'Both palms upturned forming a broad shallow bowl',
    shloka: {
      devanagari:
        'सर्पशीर्षौ पार्श्वयोगे पुष्पपुटः प्रकीर्तितः । नीराजने पुष्पदाने संध्यायां च प्रयुज्यते ॥',
      transliteration:
        'Sarpaśīrṣau pārśvayoge puṣpapuṭaḥ prakīrtitaḥ | Nīrājane puṣpadāne sandhyāyāṁ ca prayujyate ||',
      translation:
        'Joining two slightly cupped hands along their little-finger edges creates Pushpaputa—a vessel for offering flowers and evening light.',
      source: 'Abhinaya Darpana · v. 186',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Ulnar Contact',
        instruction: 'Press the outer little-finger edges and heels of both hands seamlessly together.',
        jointCue: 'Pinky-to-pinky border',
      },
      {
        step: 2,
        region: 'Shallow Bowl',
        instruction: 'Cup all eight fingers upward slightly while keeping thumbs relaxed alongside the index edges.',
        jointCue: 'Upward hollow curve',
      },
      {
        step: 3,
        region: 'Offering Presentation',
        instruction: 'Hold horizontally at navel or heart level as if cradling fresh petals.',
        jointCue: 'Level bilateral plane',
      },
    ],
  },
  {
    id: 'utsanga',
    classification: 'samyuta',
    name: 'Utsanga',
    sanskrit: 'Utsaṅga',
    devanagari: 'उत्सङ्ग',
    meaning: 'Embrace / Lap',
    traditionalUsage:
      'Conveys modesty, embrace, shyness, arm ornaments, and nurturing warmth.',
    leftHandBase: 'Mrigashirsha / Pataka',
    rightHandBase: 'Mrigashirsha / Pataka',
    handRelation: 'Forearms crossed gently over chest with hands near opposite shoulders',
    palmOrientation: 'Palms facing toward shoulders/upper arms',
    shloka: {
      devanagari:
        'मृगशीर्षौ तु विपरीतौ बाह्वोर्युतौ उत्सङ्गः । आलिङ्गने लज्जयायां भूषणे च प्रयुज्यते ॥',
      transliteration:
        'Mṛgaśīrṣau tu viparītau bāhvoryutau utsaṅgaḥ | Āliṅgane lajjāyāṁ bhūṣaṇe ca prayujyate ||',
      translation:
        'Crossing both hands softly to rest near the opposite upper arms forms Utsanga, conveying embrace, modesty, and adornment.',
      source: 'Abhinaya Darpana · v. 188',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Forearm Cross',
        instruction: 'Fold both arms across the chest in a soft, balanced embrace line.',
        jointCue: 'Centered forearm cross',
      },
      {
        step: 2,
        region: 'Opposite Shoulder Rest',
        instruction: 'Place each hand delicately against the opposite upper arm or shoulder ridge.',
        jointCue: 'Gentle palmar drape',
      },
      {
        step: 3,
        region: 'Soft Gaze',
        instruction: 'Keep the elbows slightly lifted to preserve graceful torso framing.',
        jointCue: 'Relaxed shoulder line',
      },
    ],
  },
  {
    id: 'shivalinga',
    classification: 'samyuta',
    name: 'Shivalinga',
    sanskrit: 'Śivaliṅga',
    devanagari: 'शिवलिङ्ग',
    meaning: 'Sacred Form of Shiva',
    traditionalUsage:
      'Represents Lord Shiva directly in invocatory verses and temple iconography.',
    leftHandBase: 'Ardhachandra',
    rightHandBase: 'Shikhara',
    handRelation: 'Right Shikhara fist seated upright atop flat left Ardhachandra palm',
    palmOrientation: 'Left palm facing upward; right thumb spire pointing straight up',
    shloka: {
      devanagari:
        'वामे तु अर्धचन्द्रः स्यात् दक्षिणे शिखरः स्थितः । शिवलिङ्ग इति ख्यातं शिवपूजादिषु स्मृतम् ॥',
      transliteration:
        'Vāme tu ardhacandraḥ syāt dakṣiṇe śikharaḥ sthitaḥ | Śivaliṅga iti khyātaṁ śivapūjādiṣu smṛtam ||',
      translation:
        'Resting the right Shikhara hand upon the upturned left Ardhachandra palm creates Shivalinga, honoring the sacred form of Shiva.',
      source: 'Abhinaya Darpana · v. 190',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Left Base',
        instruction: 'Form a level Ardhachandra hand in the left hand with palm upturned like a pedestal.',
        jointCue: 'Left palm horizontal',
      },
      {
        step: 2,
        region: 'Right Spire',
        instruction: 'Form a crisp Shikhara fist in the right hand with the thumb elevated vertically.',
        jointCue: 'Right thumb straight up',
      },
      {
        step: 3,
        region: 'Centered Union',
        instruction: 'Seat the base of the right fist cleanly on the center of the left palm at sternum level.',
        jointCue: 'Vertical midline alignment',
      },
    ],
  },
  {
    id: 'katakavardhana',
    classification: 'samyuta',
    name: 'Katakavardhana',
    sanskrit: 'Kaṭakavardhana',
    devanagari: 'कटकवर्धन',
    meaning: 'Increased Bracelet / Coronation',
    traditionalUsage:
      'Symbolizes coronation, worship, marriage rituals, and royal dignity.',
    leftHandBase: 'Katakamukha',
    rightHandBase: 'Katakamukha',
    handRelation: 'Two Katakamukha hands crossed symmetrically at the wrists',
    palmOrientation: 'Palms facing obliquely forward with open ring & pinky petals',
    shloka: {
      devanagari:
        'कटकामुखयोः संयोगे मणिबन्धे तु वर्धनः । पट्टाभिषेके पूजायां विवाहे च प्रयुज्यते ॥',
      transliteration:
        'Kaṭakāmukhayoh saṁyoge maṇibandhe tu vardhanaḥ | Paṭṭābhiṣeke pūjāyāṁ vivāhe ca prayujyate ||',
      translation:
        'Crossing two Katakamukha hands at the wrists gives Katakavardhana, invoked during coronation, worship, and marriage rites.',
      source: 'Abhinaya Darpana · v. 192',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Dual Katakamukha',
        instruction: 'Join thumb, index, and middle fingertips on both hands while raising ring and pinky fingers gracefully.',
        jointCue: 'Mirror tip rings',
      },
      {
        step: 2,
        region: 'Wrist Crossing',
        instruction: 'Cross both wrists neatly at chest level with crisp symmetry.',
        jointCue: 'Even X crossing',
      },
      {
        step: 3,
        region: 'Ceremonial Poise',
        instruction: 'Hold steady along the body midline without crowding the elbows inward.',
        jointCue: 'Elevated forearm arc',
      },
    ],
  },
  {
    id: 'matsya',
    classification: 'samyuta',
    name: 'Matsya',
    sanskrit: 'Matsya',
    devanagari: 'मत्स्य',
    meaning: 'Fish (Dashavatara)',
    traditionalUsage:
      'Represents a fish and Matsya Avatar, the first incarnation of Lord Vishnu.',
    leftHandBase: 'Pataka',
    rightHandBase: 'Pataka',
    handRelation: 'One hand stacked flat atop the back of the other with thumbs extended sideways',
    palmOrientation: 'Both palms facing downward',
    shloka: {
      devanagari:
        'अधोमुखौ पताकौ द्वौ अंगुष्ठौ पार्श्वयोः स्थितौ । मत्स्यहस्त इति ख्यातं जलचरप्रदर्शने ॥',
      transliteration:
        'Adhomukhau patākau dvau aṅguṣṭhau pārśvayoḥ sthitau | Matsyahasta iti khyātaṁ jalacarapradarśane ||',
      translation:
        'Placing one downward Pataka atop the other with thumbs fluttering at the sides forms Matsya, evoking a swimming fish.',
      source: 'Abhinaya Darpana · v. 208',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Stacked Palms',
        instruction: 'Lay the right Pataka palm gently over the dorsal surface of the left Pataka hand, both facing down.',
        jointCue: 'Parallel flat planes',
      },
      {
        step: 2,
        region: 'Fin Thumbs',
        instruction: 'Extend both thumbs straight out to opposite sides like delicate pectoral fins.',
        jointCue: 'Bilateral thumb abduction',
      },
      {
        step: 3,
        region: 'Fluid Motion',
        instruction: 'Flutter the extended thumbs softly while gliding the hands forward along an S-curve.',
        jointCue: 'Gentle wave motion',
      },
    ],
  },
  {
    id: 'kurma',
    classification: 'samyuta',
    name: 'Kurma',
    sanskrit: 'Kūrma',
    devanagari: 'कूर्म',
    meaning: 'Tortoise (Dashavatara)',
    traditionalUsage:
      'Represents a tortoise and Kurma Avatar, the second incarnation of Lord Vishnu.',
    leftHandBase: 'Chakra / Cupped',
    rightHandBase: 'Chakra / Cupped',
    handRelation: 'Fingers folded under with outer borders enclosing a domed shell',
    palmOrientation: 'Dorsal backs angled upward like a rounded shell',
    shloka: {
      devanagari:
        'चक्रहस्तौ यदा वक्रौ अंगुष्ठाद्यग्रसंयुतौ । कूर्महस्त इति ज्ञेयः जलजन्तुप्रदर्शने ॥',
      transliteration:
        'Cakrahastau yadā vakrau aṅguṣṭhādyagrasaṁyutau | Kūrmahasta iti jñeyaḥ jalajantupradarśane ||',
      translation:
        'Joining cupped hands with the outer fingers bent inward to form a firm dome creates Kurma, the tortoise.',
      source: 'Abhinaya Darpana · v. 210',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Shell Dome',
        instruction: 'Interlock and fold the finger ends beneath the opposing palms so the upper backs form a smooth dome.',
        jointCue: 'Arched dorsal shell',
      },
      {
        step: 2,
        region: 'Thumb Projection',
        instruction: 'Tuck or slightly project the thumbs forward to suggest the head line beneath the shell.',
        jointCue: 'Compact rounded rim',
      },
      {
        step: 3,
        region: 'Steadiness',
        instruction: 'Keep the arms steady and close to the center line conveying calm endurance.',
        jointCue: 'Horizontal shell base',
      },
    ],
  },
  {
    id: 'garuda',
    classification: 'samyuta',
    name: 'Garuda',
    sanskrit: 'Garuḍa',
    devanagari: 'गरुड',
    meaning: 'Mythic Eagle (Mount of Vishnu)',
    traditionalUsage:
      'Signifies Garuda, birds in flight, swiftness, and devotion.',
    leftHandBase: 'Ardhachandra',
    rightHandBase: 'Ardhachandra',
    handRelation: 'Thumbs linked firmly together; four fingers fanned outward as wings',
    palmOrientation: 'Palms facing inward toward the chest',
    shloka: {
      devanagari:
        'अर्धचन्द्रौ तु संयोज्य अंगुष्ठौ तिर्यगस्थितौ । गरुडहस्त इत्युक्तः पक्षिराजे प्रयुज्यते ॥',
      transliteration:
        'Ardhacandrau tu saṁyojya aṅguṣṭhau tiryagasthitau | Garuḍahasta ityuktaḥ pakṣirāje prayujyate ||',
      translation:
        'Interlocking the thumbs of two open Ardhachandra hands with fingers swept outward as wings gives Garuda, the king of birds.',
      source: 'Abhinaya Darpana · v. 214',
    },
    anatomicalSteps: [
      {
        step: 1,
        region: 'Thumb Link',
        instruction: 'Hook the left and right thumbs cleanly together along the centerline so the hands stay united.',
        jointCue: 'Interlocked thumbs',
      },
      {
        step: 2,
        region: 'Outstretched Wings',
        instruction: 'Extend all four fingers of each hand horizontally outward to form sweeping wings.',
        jointCue: 'Wide horizontal span',
      },
      {
        step: 3,
        region: 'Wingbeat',
        instruction: 'Flex gently at the wrists to evoke balanced, soaring flight.',
        jointCue: 'Symmetric wrist pivot',
      },
    ],
  },
];

export const ALL_MUDRA_REFERENCES: MudraReferenceEntry[] = [
  ...ASAMYUTA_REFERENCES,
  ...SAMYUTA_REFERENCES,
];

export function findMudraReferenceById(id: string): MudraReferenceEntry | undefined {
  return ALL_MUDRA_REFERENCES.find((entry) => entry.id === id);
}
