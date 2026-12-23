import { memo } from 'react';
import type { CustomMudraEvaluation } from '../mudras/customMudraTemplates';
import type { TrackedHandState } from '../types/handFeatures';
import {
  projectNormalizedLandmarkToStage,
  type DisplayedVideoRect,
} from '../vision/videoFraming';

interface FloatingMudraLabelsProps {
  trackedHands: TrackedHandState[];
  stageSize: { width: number; height: number };
  videoRect: DisplayedVideoRect;
  mirrorHorizontal: boolean;
  customMatchesByHandId?: Record<string, CustomMudraEvaluation>;
}

interface LabelPlacement {
  handId: string;
  x: number;
  y: number;
  accentHex: string;
  handednessLabel: string;
  name: string;
  sanskrit: string;
  usage: string;
  isKnown: boolean;
  isCustom: boolean;
  secondaryCustomLabel: string | null;
}

const LABEL_WIDTH = 248;
const LABEL_HEIGHT = 112;

export const FloatingMudraLabels = memo(function FloatingMudraLabels({
  trackedHands,
  stageSize,
  videoRect,
  mirrorHorizontal,
  customMatchesByHandId,
}: FloatingMudraLabelsProps) {
  if (
    trackedHands.length === 0 ||
    stageSize.width <= 0 ||
    stageSize.height <= 0 ||
    videoRect.displayWidth <= 0 ||
    videoRect.displayHeight <= 0
  ) {
    return null;
  }

  const maxX = Math.max(16, stageSize.width - LABEL_WIDTH - 16);
  const maxY = Math.max(72, stageSize.height - LABEL_HEIGHT - 124);

  const placements: LabelPlacement[] = trackedHands.map((hand, idx) => {
    const landmarks =
      hand.smoothedLandmarks.length === 21
        ? hand.smoothedLandmarks
        : hand.rawLandmarks;

    let minX = Infinity;
    let maxBoxX = -Infinity;
    let minY = Infinity;
    let maxBoxY = -Infinity;

    for (let i = 0; i < landmarks.length; i++) {
      const pt = projectNormalizedLandmarkToStage(
        landmarks[i],
        videoRect,
        mirrorHorizontal
      );
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxBoxX) maxBoxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxBoxY) maxBoxY = pt.y;
    }

    if (!Number.isFinite(minX)) {
      minX = stageSize.width * 0.5;
      maxBoxX = minX;
      minY = stageSize.height * 0.4;
      maxBoxY = minY;
    }

    const spaceRight = stageSize.width - maxBoxX;
    const spaceLeft = minX;
    const placeOnRight =
      spaceRight >= LABEL_WIDTH + 20 || spaceRight >= spaceLeft;

    const rawX = placeOnRight ? maxBoxX + 16 : minX - LABEL_WIDTH - 16;
    const rawY = minY + (maxBoxY - minY) * 0.1;

    const x = Math.min(maxX, Math.max(16, rawX));
    const y = Math.min(maxY, Math.max(68, rawY));

    const isRight = hand.handedness === 'Right';
    const isLeft = hand.handedness === 'Left';
    const accentHex = isRight
      ? '#FF7A59'
      : isLeft
        ? '#2EE6B8'
        : idx === 0
          ? '#2EE6B8'
          : '#FF7A59';

    const customMatch = customMatchesByHandId?.[hand.handId] ?? null;
    const isCoreKnown = hand.stableMudraId !== 'unknown';
    const isCustomPrimary = !isCoreKnown && customMatch !== null;
    const isKnown = isCoreKnown || isCustomPrimary;
    const name = isCoreKnown
      ? hand.stableMudraName
      : isCustomPrimary
        ? customMatch.name
        : 'Unknown Mudra';
    const sanskrit = isCoreKnown
      ? hand.stableMudraSanskrit
      : isCustomPrimary
        ? customMatch.sanskrit || 'Custom template'
        : 'Unrecognized posture';
    const usage = isCoreKnown
      ? hand.stableMudraUsage
      : isCustomPrimary
        ? `Angle/pinch match ${Math.round(customMatch.overallScore * 100)}% (angles ${Math.round(customMatch.angleScore * 100)}% · pinch ${Math.round(customMatch.distanceScore * 100)}%)`
        : 'Form Pataka, Tripataka, Ardhapataka, Mushti, Shikhara, or Suchi.';

    return {
      handId: hand.handId,
      x: Math.round(x),
      y: Math.round(y),
      accentHex,
      handednessLabel:
        hand.handedness === 'Unknown' ? 'Hand' : `${hand.handedness} Hand`,
      name,
      sanskrit,
      usage,
      isKnown,
      isCustom: isCustomPrimary,
      secondaryCustomLabel:
        isCoreKnown && customMatch
          ? `Custom: ${customMatch.name} (${Math.round(customMatch.overallScore * 100)}%)`
          : null,
    };
  });

  if (placements.length === 2) {
    const [a, b] = placements;
    const overlapX = Math.abs(a.x - b.x) < LABEL_WIDTH - 8;
    const overlapY = Math.abs(a.y - b.y) < LABEL_HEIGHT - 8;
    if (overlapX && overlapY) {
      b.y = Math.min(maxY, a.y + LABEL_HEIGHT + 10);
    }
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {placements.map((item) => (
        <div
          key={item.handId}
          style={{
            width: `${LABEL_WIDTH}px`,
            transform: `translate3d(${item.x}px, ${item.y}px, 0)`,
            borderColor: item.isKnown
              ? `${item.accentHex}70`
              : 'rgba(255,255,255,0.12)',
          }}
          className="perf-isolate gpu-layer absolute top-0 left-0 rounded-lg border bg-[#0B0E14]/92 px-3.5 py-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
            <span style={{ color: item.accentHex }}>{item.handednessLabel}</span>
            <span className="text-[#8B95A5]">
              {item.isCustom
                ? 'Custom'
                : item.isKnown
                  ? 'Recognized'
                  : 'Hold steady'}
            </span>
          </div>

          <h2
            style={{ color: item.isKnown ? item.accentHex : '#E2E8F0' }}
            className="mt-0.5 text-xl font-semibold tracking-tight leading-tight"
          >
            {item.name}
          </h2>

          <p className="font-serif text-[13px] italic leading-tight text-[#CBD5E1]">
            {item.sanskrit}
          </p>

          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#94A3B8]">
            {item.usage}
          </p>

          {item.secondaryCustomLabel && (
            <p className="mt-1 truncate font-mono text-[10px] text-[#2EE6B8]">
              {item.secondaryCustomLabel}
            </p>
          )}
        </div>
      ))}
    </div>
  );
});
