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
}

interface LabelPlacement {
  handId: string;
  x: number;
  y: number;
  accentHex: string;
  handednessLabel: string;
  name: string;
  sanskrit: string;
  category: string;
  usage: string;
  modelConfidence: number | null;
  isKnown: boolean;
}

const LABEL_WIDTH = 272;
const LABEL_HEIGHT = 154;

export function FloatingMudraLabels({
  trackedHands,
  stageSize,
  videoRect,
  mirrorHorizontal,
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
  const maxY = Math.max(80, stageSize.height - LABEL_HEIGHT - 148);

  const placements: LabelPlacement[] = trackedHands.map((hand, idx) => {
    const landmarks =
      hand.smoothedLandmarks.length === 21
        ? hand.smoothedLandmarks
        : hand.rawLandmarks;

    let minX = Infinity;
    let maxBoxX = -Infinity;
    let minY = Infinity;
    let maxBoxY = -Infinity;

    for (const lm of landmarks) {
      const pt = projectNormalizedLandmarkToStage(
        lm,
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
      spaceRight >= LABEL_WIDTH + 24 || spaceRight >= spaceLeft;

    const rawX = placeOnRight ? maxBoxX + 20 : minX - LABEL_WIDTH - 20;
    const rawY = minY + (maxBoxY - minY) * 0.12;

    const x = Math.min(maxX, Math.max(16, rawX));
    const y = Math.min(maxY, Math.max(76, rawY));

    const isRight = hand.handedness === 'Right';
    const isLeft = hand.handedness === 'Left';
    const accentHex = isRight
      ? '#FF7A59'
      : isLeft
        ? '#32F5C8'
        : idx === 0
          ? '#32F5C8'
          : '#FF7A59';

    const isKnown = hand.stableMudraId !== 'unknown';
    const name = isKnown ? hand.stableMudraName : 'Unknown Mudra';
    const sanskrit = isKnown
      ? hand.stableMudraSanskrit
      : 'Unrecognized Posture';
    const category = isKnown
      ? 'Asamyuta Hasta (Single-Hand)'
      : 'Unclassified';
    const usage = isKnown
      ? hand.stableMudraUsage
      : 'Form one of the 6 supported Asamyuta Hastas cleanly in frame.';

    const modelConfidence =
      hand.currentMudra.mudraId === hand.stableMudraId
        ? hand.currentMudra.modelConfidence
        : null;

    return {
      handId: hand.handId,
      x,
      y,
      accentHex,
      handednessLabel:
        hand.handedness === 'Unknown' ? 'Hand' : `${hand.handedness} Hand`,
      name,
      sanskrit,
      category,
      usage,
      modelConfidence,
      isKnown,
    };
  });

  if (placements.length === 2) {
    const [a, b] = placements;
    const overlapX = Math.abs(a.x - b.x) < LABEL_WIDTH - 12;
    const overlapY = Math.abs(a.y - b.y) < LABEL_HEIGHT - 12;
    if (overlapX && overlapY) {
      b.y = Math.min(maxY, a.y + LABEL_HEIGHT + 12);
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
            transform: `translate3d(${Math.round(item.x)}px, ${Math.round(item.y)}px, 0)`,
            borderColor: item.isKnown
              ? `${item.accentHex}66`
              : 'rgba(255,255,255,0.14)',
          }}
          className="absolute top-0 left-0 rounded-2xl border bg-[#0C1016]/78 px-4 py-3 backdrop-blur-md shadow-[0_10px_32px_rgba(0,0,0,0.45)] transition-transform duration-100 ease-out will-change-transform"
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-[0.14em]">
            <span
              style={{ color: item.accentHex }}
              className="inline-flex items-center gap-1.5"
            >
              <span
                style={{
                  backgroundColor: item.accentHex,
                  boxShadow: `0 0 8px ${item.accentHex}`,
                }}
                className="h-1.5 w-1.5 rounded-full"
                aria-hidden="true"
              />
              {item.handednessLabel}
            </span>

            {item.modelConfidence !== null && (
              <span className="font-mono tabular-nums text-[#E2E8F0]">
                {Math.round(item.modelConfidence * 100)}%
              </span>
            )}
          </div>

          <h2
            style={{
              color: item.isKnown ? item.accentHex : '#E2E8F0',
              textShadow: item.isKnown ? `0 0 22px ${item.accentHex}40` : 'none',
            }}
            className="mt-1 text-2xl font-bold tracking-tight leading-none"
          >
            {item.name}
          </h2>

          <p className="mt-1 text-xs font-medium text-[#CBD5E1]">
            {item.sanskrit}
          </p>

          <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#94A3B8]">
            {item.category}
          </p>

          <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-[#CBD5E1]/90">
            {item.usage}
          </p>
        </div>
      ))}
    </div>
  );
}
