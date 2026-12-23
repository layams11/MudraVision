import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GESTURE_CONFIG } from '../gestures/gestureConfig.ts';
import { extractHandFeatures } from '../vision/featureExtraction.ts';
import {
  averageTemplateSignatures,
  buildCustomMudraTemplate,
  DISTANCE_KEYS,
  evaluateCustomMudraTemplates,
  exportCustomTemplatesJson,
  extractTemplateSignature,
  FINGER_NAMES,
  parseImportedCustomTemplatesJson,
  scoreCustomMudraTemplate,
} from '../mudras/customMudraTemplates.ts';
import {
  createSyntheticClosedFist,
  createSyntheticOpenPalm,
  createSyntheticPointingUp,
  toWorldLandmarks,
} from './syntheticLandmarks.ts';

function featuresFor(
  landmarks: ReturnType<typeof createSyntheticOpenPalm>,
  handedness: 'Left' | 'Right' | 'Unknown' = 'Right'
) {
  return extractHandFeatures(
    landmarks,
    toWorldLandmarks(landmarks),
    handedness,
    DEFAULT_GESTURE_CONFIG
  );
}

describe('extractTemplateSignature', () => {
  it('captures all 5 finger joint angles and 7 normalized pinch distances from valid landmarks', () => {
    const features = featuresFor(createSyntheticOpenPalm());
    const sig = extractTemplateSignature(features);
    assert.ok(sig);

    for (const finger of FINGER_NAMES) {
      assert.ok(sig.anglesDeg[finger]);
      assert.ok(Number.isFinite(sig.anglesDeg[finger].pipOrIpAngleDeg));
      assert.ok(sig.extensionRatios[finger] >= 0 && sig.extensionRatios[finger] <= 1);
    }

    for (const key of DISTANCE_KEYS) {
      assert.ok(Number.isFinite(sig.pinchDistances[key]));
      assert.ok(sig.pinchDistances[key] >= 0);
    }
  });

  it('returns null for invalid hand features', () => {
    const invalid = featuresFor([]);
    assert.equal(extractTemplateSignature(invalid), null);
  });
});

describe('averageTemplateSignatures', () => {
  it('averages multiple samples and computes non-negative angle and distance spread', () => {
    const base = extractTemplateSignature(featuresFor(createSyntheticOpenPalm()));
    assert.ok(base);

    const perturbed = structuredClone(base);
    if (perturbed.anglesDeg.index.pipOrIpAngleDeg !== null) {
      perturbed.anglesDeg.index.pipOrIpAngleDeg -= 10;
    }
    perturbed.pinchDistances.thumbIndex += 0.1;

    const result = averageTemplateSignatures([base, perturbed]);
    assert.ok(result);
    assert.ok(result.variance.avgAngleSpreadDeg > 0);
    assert.ok(result.variance.avgDistanceSpreadNorm > 0);

    const expectedGap = (base.pinchDistances.thumbIndex + perturbed.pinchDistances.thumbIndex) / 2;
    assert.ok(Math.abs(result.signature.pinchDistances.thumbIndex - expectedGap) < 0.002);
  });

  it('returns null for an empty sample array', () => {
    assert.equal(averageTemplateSignatures([]), null);
  });
});

describe('buildCustomMudraTemplate', () => {
  it('rejects empty names or empty sample arrays', () => {
    const sig = extractTemplateSignature(featuresFor(createSyntheticOpenPalm()));
    assert.ok(sig);

    assert.equal(buildCustomMudraTemplate({ name: '   ' }, [sig]).ok, false);
    assert.equal(buildCustomMudraTemplate({ name: 'Hamsasya' }, []).ok, false);
  });

  it('clamps tolerances and preserves metadata cleanly', () => {
    const sig = extractTemplateSignature(featuresFor(createSyntheticOpenPalm()));
    assert.ok(sig);

    const built = buildCustomMudraTemplate(
      {
        name: '  Custom Alapadma  ',
        sanskrit: 'Alapadma',
        handednessHint: 'Right',
        angleToleranceDeg: 200,
        distanceToleranceNorm: 0.01,
        matchThreshold: 2.0,
      },
      [sig]
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;

    assert.equal(built.template.name, 'Custom Alapadma');
    assert.equal(built.template.handednessHint, 'Right');
    assert.equal(built.template.angleToleranceDeg, 45);
    assert.equal(built.template.distanceToleranceNorm, 0.08);
    assert.equal(built.template.matchThreshold, 0.95);
    assert.equal(built.template.enabled, true);
  });
});

describe('scoreCustomMudraTemplate & evaluateCustomMudraTemplates', () => {
  it('scores identical postures near 1.0 and rejects distinct postures', () => {
    const palmFeatures = featuresFor(createSyntheticOpenPalm());
    const fistFeatures = featuresFor(createSyntheticClosedFist());
    const sig = extractTemplateSignature(palmFeatures);
    assert.ok(sig);

    const built = buildCustomMudraTemplate({ name: 'My Palm' }, [sig]);
    assert.equal(built.ok, true);
    if (!built.ok) return;

    const sameEval = scoreCustomMudraTemplate(built.template, palmFeatures, 'Left');
    assert.equal(sameEval.matched, true);
    assert.ok(sameEval.overallScore >= 0.99);
    assert.ok(sameEval.angleScore >= 0.99);
    assert.ok(sameEval.distanceScore >= 0.99);

    const diffEval = scoreCustomMudraTemplate(built.template, fistFeatures, 'Left');
    assert.equal(diffEval.matched, false);
    assert.ok(diffEval.overallScore < built.template.matchThreshold);
  });

  it('honors handedness hints and enabled flags', () => {
    const palmFeatures = featuresFor(createSyntheticOpenPalm());
    const sig = extractTemplateSignature(palmFeatures);
    assert.ok(sig);

    const built = buildCustomMudraTemplate(
      { name: 'Right Only', handednessHint: 'Right' },
      [sig]
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;

    const wrongHand = scoreCustomMudraTemplate(built.template, palmFeatures, 'Left');
    assert.equal(wrongHand.handednessCompatible, false);
    assert.equal(wrongHand.matched, false);

    const rightHand = scoreCustomMudraTemplate(built.template, palmFeatures, 'Right');
    assert.equal(rightHand.handednessCompatible, true);
    assert.equal(rightHand.matched, true);

    const paused = { ...built.template, enabled: false };
    assert.equal(scoreCustomMudraTemplate(paused, palmFeatures, 'Right').matched, false);
  });

  it('ranks multiple templates and picks the best matching gesture', () => {
    const palm = featuresFor(createSyntheticOpenPalm());
    const fist = featuresFor(createSyntheticClosedFist());
    const point = featuresFor(createSyntheticPointingUp());

    const palmTpl = buildCustomMudraTemplate({ name: 'Palm Custom' }, [
      extractTemplateSignature(palm)!,
    ]);
    const fistTpl = buildCustomMudraTemplate({ name: 'Fist Custom' }, [
      extractTemplateSignature(fist)!,
    ]);
    const pointTpl = buildCustomMudraTemplate({ name: 'Point Custom' }, [
      extractTemplateSignature(point)!,
    ]);
    assert.ok(palmTpl.ok && fistTpl.ok && pointTpl.ok);

    const result = evaluateCustomMudraTemplates(
      [palmTpl.template, fistTpl.template, pointTpl.template],
      point,
      'Right'
    );
    assert.ok(result.bestMatch);
    assert.equal(result.bestMatch.name, 'Point Custom');
    assert.equal(result.evaluations[0].name, 'Point Custom');
  });
});

describe('JSON export & import', () => {
  it('round-trips exported templates cleanly and deduplicates repeated IDs', () => {
    const sig = extractTemplateSignature(featuresFor(createSyntheticOpenPalm()));
    assert.ok(sig);

    const built = buildCustomMudraTemplate(
      { name: 'Suchi Variant', sanskrit: 'Sūcī', description: 'Test export' },
      [sig],
      'dup-id'
    );
    assert.equal(built.ok, true);
    if (!built.ok) return;

    const json = exportCustomTemplatesJson([
      built.template,
      { ...built.template, name: 'Suchi Variant 2' },
    ]);
    const parsed = parseImportedCustomTemplatesJson(json);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.templates.length, 2);
    assert.notEqual(parsed.templates[0].id, parsed.templates[1].id);
    assert.equal(parsed.templates[0].sanskrit, 'Sūcī');
  });

  it('rejects invalid JSON and malformed template payloads', () => {
    assert.equal(parseImportedCustomTemplatesJson('{broken').ok, false);
    assert.equal(parseImportedCustomTemplatesJson('{"foo": 123}').ok, false);
    assert.equal(
      parseImportedCustomTemplatesJson(JSON.stringify({ templates: [{ bad: true }] })).ok,
      false
    );
  });
});
