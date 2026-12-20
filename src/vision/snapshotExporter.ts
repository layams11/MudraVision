import type {
  FingerName,
  GestureEngineConfig,
  TrackedHandState,
} from '../types/handFeatures';
import type {
  ComputeDelegate,
  DetectedHandData,
  OverlayRenderOptions,
  VisionRuntimeMetrics,
} from '../types/vision';
import { DirtyRectTracker } from './dirtyRect';
import { drawHandFrameWithDirtyRects } from './landmarkDrawCore';
import { buildRenderFramePayload } from './landmarkRenderer';

export type SnapshotScale = 1 | 2;

export interface SnapshotRenderSettings {
  scale: SnapshotScale;
  includeTelemetryOverlay: boolean;
  includeHandSkeleton: boolean;
  includeJointAngles: boolean;
  includeIndices: boolean;
  includeTipLabels: boolean;
  includePinchLines: boolean;
}

export interface SnapshotFrameSource {
  frameCanvas: HTMLCanvasElement;
  videoWidth: number;
  videoHeight: number;
  capturedAt: Date;
  metrics: VisionRuntimeMetrics;
  computeDelegate: ComputeDelegate | null;
  hands: DetectedHandData[];
  trackedHands: TrackedHandState[];
  renderOptions: OverlayRenderOptions;
  engineConfig: GestureEngineConfig;
}

export interface SnapshotFingerRecord {
  finger: FingerName;
  state: string;
  mcpAngleDeg: number | null;
  pipOrIpAngleDeg: number | null;
  dipAngleDeg: number | null;
  abductionAngleDeg: number | null;
  extensionRatio: number;
  bendRatio: number;
  tipToMcpNorm: number;
  tipToWristNorm: number;
  tipToPalmNorm: number;
  thumbPositionLabel: string | null;
}

export interface SnapshotHandRecord {
  handId: string;
  handedness: 'Left' | 'Right' | 'Unknown';
  handednessConfidence: number;
  stableMudraId: string;
  stableMudraName: string;
  stableMudraSanskrit: string;
  mudraHoldDurationMs: number;
  classification: {
    mudraId: string;
    name: string;
    heuristicMatchScore: number | null;
    modelConfidence: number | null;
    marginToRunnerUp: number | null;
    reason: string;
    topCandidates: Array<{
      mudraId: string;
      name: string;
      score: number;
      matched: boolean;
      rejectionReasons: string[];
    }>;
  };
  features: {
    valid: boolean;
    coordinateSystemUsed: string;
    palmScale: number;
    extendedFingerCount: number;
    orientation: {
      palmDirection: string;
      handRollDeg: number | null;
      isApproximate: true;
    };
    fingers: Record<FingerName, SnapshotFingerRecord>;
    relationships: {
      distances: TrackedHandState['features']['relationships']['distances'];
      thumbIndexPinch: TrackedHandState['features']['relationships']['thumbIndexPinch'];
      thumbMiddlePinch: TrackedHandState['features']['relationships']['thumbMiddlePinch'];
      spreadStatus: string;
      averageAdjacentGapNorm: number;
    };
  };
  landmarks: {
    raw: Array<{ index: number; x: number; y: number; z: number }>;
    smoothed: Array<{ index: number; x: number; y: number; z: number }>;
    world: Array<{ index: number; x: number; y: number; z: number }>;
  };
}

export interface ResearchSnapshotRecord {
  schemaVersion: '1.0.0';
  app: 'MudraVision';
  capturedAtIso: string;
  exportSettings: SnapshotRenderSettings;
  camera: {
    nativeWidth: number;
    nativeHeight: number;
    outputWidth: number;
    outputHeight: number;
    mirrorHorizontal: boolean;
    framingMode: OverlayRenderOptions['framingMode'];
    computeDelegate: ComputeDelegate | null;
    processingFps: number;
    inferenceTimeMs: number;
    detectedHandCount: number;
  };
  engineConfig: GestureEngineConfig;
  hands: SnapshotHandRecord[];
}

export interface RenderedSnapshotResult {
  blob: Blob;
  previewUrl: string;
  outputWidth: number;
  outputHeight: number;
  byteSize: number;
  baseFilename: string;
  record: ResearchSnapshotRecord;
}

const FINGER_ORDER: ReadonlyArray<FingerName> = [
  'thumb',
  'index',
  'middle',
  'ring',
  'pinky',
];

function roundOrNull(value: number | null | undefined, digits = 3): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function roundNum(value: number, digits = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function formatCompactTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'capture';
}

export function buildSnapshotFilename(
  capturedAt: Date,
  trackedHands: ReadonlyArray<Pick<TrackedHandState, 'stableMudraId'>>,
  scale: SnapshotScale,
  extension: 'png' | 'json'
): string {
  const knownMudra = trackedHands.find((h) => h.stableMudraId !== 'unknown');
  const slug = knownMudra ? sanitizeSlug(knownMudra.stableMudraId) : 'frame';
  const stamp = formatCompactTimestamp(capturedAt);
  const scaleTag = scale === 2 ? '-2x' : '-1x';
  return `mudravision-${slug}-${stamp}${scaleTag}.${extension}`;
}

/**
 * Build a reproducible JSON documentation record containing exact computed
 * landmark coordinates, joint angles, distances, classification scores, and
 * active engine configuration.
 */
export function buildResearchSnapshotRecord(
  source: Pick<
    SnapshotFrameSource,
    | 'videoWidth'
    | 'videoHeight'
    | 'capturedAt'
    | 'metrics'
    | 'computeDelegate'
    | 'trackedHands'
    | 'renderOptions'
    | 'engineConfig'
  >,
  settings: SnapshotRenderSettings,
  outputWidth: number,
  outputHeight: number
): ResearchSnapshotRecord {
  const hands: SnapshotHandRecord[] = source.trackedHands.map((hand) => {
    const fingersRecord = {} as Record<FingerName, SnapshotFingerRecord>;
    for (const finger of FINGER_ORDER) {
      const f = hand.features.fingers[finger];
      fingersRecord[finger] = {
        finger,
        state: f.state,
        mcpAngleDeg: roundOrNull(f.angles.mcpAngleDeg, 1),
        pipOrIpAngleDeg: roundOrNull(f.angles.pipOrIpAngleDeg, 1),
        dipAngleDeg: roundOrNull(f.angles.dipAngleDeg, 1),
        abductionAngleDeg: roundOrNull(f.angles.abductionAngleDeg, 1),
        extensionRatio: roundNum(f.extensionRatio, 3),
        bendRatio: roundNum(f.bendRatio, 3),
        tipToMcpNorm: roundNum(f.tipToMcpNorm, 3),
        tipToWristNorm: roundNum(f.tipToWristNorm, 3),
        tipToPalmNorm: roundNum(f.tipToPalmNorm, 3),
        thumbPositionLabel: f.thumbPositionLabel ?? null,
      };
    }

    const d = hand.features.relationships.distances;
    const candidates = hand.currentMudra.candidates;
    const marginToRunnerUp =
      candidates.length >= 2
        ? roundNum(Math.max(0, candidates[0].score - candidates[1].score), 3)
        : null;
    return {
      handId: hand.handId,
      handedness: hand.handedness,
      handednessConfidence: roundNum(hand.handednessConfidence, 3),
      stableMudraId: hand.stableMudraId,
      stableMudraName: hand.stableMudraName,
      stableMudraSanskrit: hand.stableMudraSanskrit,
      mudraHoldDurationMs: Math.round(hand.mudraHoldDurationMs),
      classification: {
        mudraId: hand.currentMudra.mudraId,
        name: hand.currentMudra.name,
        heuristicMatchScore: roundOrNull(
          hand.currentMudra.heuristicMatchScore,
          3
        ),
        modelConfidence: roundOrNull(hand.currentMudra.modelConfidence, 3),
        marginToRunnerUp,
        reason: hand.currentMudra.reason,
        topCandidates: candidates.slice(0, 6).map((c) => ({
          mudraId: c.mudraId,
          name: c.name,
          score: roundNum(c.score, 3),
          matched: c.matched,
          rejectionReasons: c.rejectionReasons,
        })),
      },
      features: {
        valid: hand.features.valid,
        coordinateSystemUsed: hand.features.coordinateSystemUsed,
        palmScale: roundNum(hand.features.palmScale, 4),
        extendedFingerCount: hand.features.extendedFingerCount,
        orientation: {
          palmDirection: hand.features.orientation.palmDirection,
          handRollDeg: roundOrNull(hand.features.orientation.handRollDeg, 1),
          isApproximate: true,
        },
        fingers: fingersRecord,
        relationships: {
          distances: {
            thumbIndex: roundNum(d.thumbIndex, 3),
            thumbMiddle: roundNum(d.thumbMiddle, 3),
            thumbRing: roundNum(d.thumbRing, 3),
            thumbPinky: roundNum(d.thumbPinky, 3),
            indexMiddle: roundNum(d.indexMiddle, 3),
            middleRing: roundNum(d.middleRing, 3),
            ringPinky: roundNum(d.ringPinky, 3),
          },
          thumbIndexPinch: {
            ...hand.features.relationships.thumbIndexPinch,
            normalizedDistance: roundNum(
              hand.features.relationships.thumbIndexPinch.normalizedDistance,
              3
            ),
          },
          thumbMiddlePinch: {
            ...hand.features.relationships.thumbMiddlePinch,
            normalizedDistance: roundNum(
              hand.features.relationships.thumbMiddlePinch.normalizedDistance,
              3
            ),
          },
          spreadStatus: hand.features.relationships.spreadStatus,
          averageAdjacentGapNorm: roundNum(
            hand.features.relationships.averageAdjacentGapNorm,
            3
          ),
        },
      },
      landmarks: {
        raw: hand.rawLandmarks.map((lm, index) => ({
          index,
          x: roundNum(lm.x, 5),
          y: roundNum(lm.y, 5),
          z: roundNum(lm.z, 5),
        })),
        smoothed: hand.smoothedLandmarks.map((lm, index) => ({
          index,
          x: roundNum(lm.x, 5),
          y: roundNum(lm.y, 5),
          z: roundNum(lm.z, 5),
        })),
        world: hand.worldLandmarks.map((lm, index) => ({
          index,
          x: roundNum(lm.x, 5),
          y: roundNum(lm.y, 5),
          z: roundNum(lm.z, 5),
        })),
      },
    };
  });

  return {
    schemaVersion: '1.0.0',
    app: 'MudraVision',
    capturedAtIso: source.capturedAt.toISOString(),
    exportSettings: { ...settings },
    camera: {
      nativeWidth: source.videoWidth,
      nativeHeight: source.videoHeight,
      outputWidth,
      outputHeight,
      mirrorHorizontal: source.renderOptions.mirrorHorizontal,
      framingMode: source.renderOptions.framingMode,
      computeDelegate: source.computeDelegate,
      processingFps: roundNum(source.metrics.processingFps, 1),
      inferenceTimeMs: roundNum(source.metrics.inferenceTimeMs, 1),
      detectedHandCount: source.trackedHands.length,
    },
    engineConfig: { ...source.engineConfig },
    hands,
  };
}

/**
 * Freeze the current live HTMLVideoElement frame into an offscreen canvas so
 * the user can adjust snapshot export toggles without losing their exact pose.
 */
export function freezeVideoFrame(
  video: HTMLVideoElement
): SnapshotFrameSource['frameCanvas'] | null {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (
    width <= 0 ||
    height <= 0 ||
    video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
  ) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  return canvas;
}

function formatDeg(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? '—'
    : `${Math.round(value)}°`;
}

function drawShortState(state: string): string {
  switch (state) {
    case 'extended':
      return 'EXT';
    case 'partially-bent':
      return 'BND';
    case 'curled':
      return 'CRL';
    default:
      return 'UNC';
  }
}

function drawTelemetryHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  headerH: number,
  s: number,
  source: SnapshotFrameSource,
  outputWidth: number,
  outputHeight: number
): void {
  ctx.fillStyle = '#0A0D13';
  ctx.fillRect(0, 0, width, headerH);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(0, headerH - Math.max(1, Math.round(s)), width, Math.max(1, Math.round(s)));

  const padX = Math.round(24 * s);
  ctx.textBaseline = 'middle';

  // Left brand + mode
  ctx.font = `600 ${Math.round(18 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#F3F5F8';
  ctx.textAlign = 'left';
  ctx.fillText('MudraVision', padX, headerH * 0.42);

  ctx.font = `500 ${Math.round(11 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#2EE6B8';
  ctx.fillText(
    'RESEARCH TELEMETRY SNAPSHOT',
    padX,
    headerH * 0.72
  );

  // Right metadata strip
  const isoDisplay = source.capturedAt.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const metaLine1 = `${outputWidth}×${outputHeight} px  ·  NATIVE ${source.videoWidth}×${source.videoHeight}  ·  ${
    source.renderOptions.mirrorHorizontal ? 'MIRRORED' : 'RAW ORIENTATION'
  }`;
  const metaLine2 = `${isoDisplay}  ·  ${source.metrics.processingFps.toFixed(
    1
  )} FPS  ·  ${source.metrics.inferenceTimeMs.toFixed(1)} ms${
    source.computeDelegate ? ` · ${source.computeDelegate}` : ''
  }  ·  ${source.trackedHands.length} ${
    source.trackedHands.length === 1 ? 'HAND' : 'HANDS'
  }`;

  ctx.textAlign = 'right';
  ctx.font = `500 ${Math.round(11.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(metaLine1, width - padX, headerH * 0.38);

  ctx.font = `400 ${Math.round(10.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#8B95A5';
  ctx.fillText(metaLine2, width - padX, headerH * 0.7);
  ctx.textAlign = 'left';
}

function drawHandTelemetryCard(
  ctx: CanvasRenderingContext2D,
  hand: TrackedHandState,
  x: number,
  y: number,
  cardW: number,
  cardH: number,
  s: number
): void {
  const isRight = hand.handedness === 'Right';
  const accent = isRight ? '#FF7A59' : '#2EE6B8';
  const isKnown = hand.stableMudraId !== 'unknown';

  // Card surface
  ctx.fillStyle = '#111620';
  ctx.fillRect(x, y, cardW, cardH);

  // Subtle border + top accent bar
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = Math.max(1, s);
  ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);

  ctx.fillStyle = accent;
  ctx.fillRect(x, y, cardW, Math.max(2, Math.round(3 * s)));

  const pad = Math.round(16 * s);
  const innerW = cardW - pad * 2;
  const colSplit = Math.round(innerW * 0.54);
  const rightColX = x + pad + colSplit + Math.round(16 * s);
  const rightColW = innerW - colSplit - Math.round(16 * s);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  // Header line: Handedness + Mudra Name + Score
  ctx.font = `600 ${Math.round(11 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = accent;
  ctx.fillText(
    `${hand.handedness.toUpperCase()} HAND  ·  CONF ${(
      hand.handednessConfidence * 100
    ).toFixed(0)}%`,
    x + pad,
    y + pad * 0.85
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8B95A5';
  ctx.fillText(
    `PALM: ${hand.features.orientation.palmDirection.toUpperCase()} · ROLL ${formatDeg(
      hand.features.orientation.handRollDeg
    )}`,
    x + cardW - pad,
    y + pad * 0.85
  );
  ctx.textAlign = 'left';

  ctx.font = `600 ${Math.round(20 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = isKnown ? '#F3F5F8' : '#CBD5E1';
  ctx.fillText(
    isKnown ? hand.stableMudraName : 'Unknown Mudra',
    x + pad,
    y + pad * 2.05
  );

  const candidates = hand.currentMudra.candidates;
  const topScore = hand.currentMudra.heuristicMatchScore;
  const margin =
    candidates.length >= 2
      ? Math.max(0, candidates[0].score - candidates[1].score)
      : null;

  ctx.font = `500 ${Math.round(11 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isKnown ? accent : '#94A3B8';
  ctx.textAlign = 'right';
  ctx.fillText(
    `SCORE ${topScore !== null ? `${(topScore * 100).toFixed(0)}%` : '—'}  ·  MARGIN ${
      margin !== null ? `${(margin * 100).toFixed(0)}%` : '—'
    }  ·  HOLD ${(hand.mudraHoldDurationMs / 1000).toFixed(1)}s`,
    x + cardW - pad,
    y + pad * 2.35
  );
  ctx.textAlign = 'left';

  // Divider
  const tableTop = y + Math.round(62 * s);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(x + pad, tableTop - Math.round(8 * s), innerW, Math.max(1, Math.round(s)));

  // Left Column: 5-finger joint angle table
  const colOffsets = [0, 0.24, 0.42, 0.59, 0.76, 0.91];
  const headers = ['DIGIT', 'STATE', 'MCP', 'PIP/IP', 'DIP', 'BEND'];
  ctx.font = `600 ${Math.round(9.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#7D8798';
  for (let i = 0; i < headers.length; i++) {
    ctx.fillText(headers[i], x + pad + colSplit * colOffsets[i], tableTop);
  }

  const rowH = Math.round(20 * s);
  ctx.font = `400 ${Math.round(10.5 * s)}px "JetBrains Mono", monospace`;
  for (let r = 0; r < FINGER_ORDER.length; r++) {
    const fName = FINGER_ORDER[r];
    const f = hand.features.fingers[fName];
    const rowY = tableTop + Math.round(18 * s) + r * rowH;

    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(f.label, x + pad + colSplit * colOffsets[0], rowY);

    ctx.fillStyle =
      f.state === 'extended'
        ? '#2EE6B8'
        : f.state === 'curled'
          ? '#FF7A59'
          : '#CBD5E1';
    ctx.fillText(
      drawShortState(f.state),
      x + pad + colSplit * colOffsets[1],
      rowY
    );

    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(
      formatDeg(f.angles.mcpAngleDeg),
      x + pad + colSplit * colOffsets[2],
      rowY
    );
    ctx.fillText(
      formatDeg(f.angles.pipOrIpAngleDeg),
      x + pad + colSplit * colOffsets[3],
      rowY
    );
    ctx.fillText(
      formatDeg(f.angles.dipAngleDeg),
      x + pad + colSplit * colOffsets[4],
      rowY
    );
    ctx.fillText(
      `${Math.round(f.bendRatio * 100)}%`,
      x + pad + colSplit * colOffsets[5],
      rowY
    );
  }

  // Right Column: Thumb, Normalized Distances, Top 3 Candidates
  const d = hand.features.relationships.distances;
  const thumbLabel =
    hand.features.fingers.thumb.thumbPositionLabel ?? 'Neutral / Bent';

  ctx.font = `600 ${Math.round(9.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#7D8798';
  ctx.fillText('THUMB & DISTANCES (NORM)', rightColX, tableTop);

  ctx.font = `400 ${Math.round(10.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(thumbLabel, rightColX, tableTop + Math.round(18 * s));

  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    `TI ${d.thumbIndex.toFixed(2)}  TM ${d.thumbMiddle.toFixed(2)}  IM ${d.indexMiddle.toFixed(
      2
    )}  MR ${d.middleRing.toFixed(2)}`,
    rightColX,
    tableTop + Math.round(37 * s)
  );
  ctx.fillText(
    `RP ${d.ringPinky.toFixed(2)}  SPREAD: ${hand.features.relationships.spreadStatus.toUpperCase()}`,
    rightColX,
    tableTop + Math.round(54 * s)
  );

  // Top 3 Candidates
  const candTop = tableTop + Math.round(78 * s);
  ctx.font = `600 ${Math.round(9.5 * s)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#7D8798';
  ctx.fillText('TOP CANDIDATES', rightColX, candTop);

  const top3 = hand.currentMudra.candidates.slice(0, 3);
  for (let i = 0; i < top3.length; i++) {
    const c = top3[i];
    const cy = candTop + Math.round(17 * s) + i * Math.round(18 * s);
    ctx.font = `500 ${Math.round(10 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = c.matched ? '#2EE6B8' : '#CBD5E1';
    ctx.fillText(c.name, rightColX, cy);

    const barX = rightColX + Math.round(rightColW * 0.42);
    const barW = Math.round(rightColW * 0.36);
    const barH = Math.max(4, Math.round(6 * s));
    const barY = cy + Math.round(2 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = c.matched ? accent : '#475569';
    ctx.fillRect(barX, barY, Math.round(barW * Math.min(1, Math.max(0, c.score))), barH);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(`${Math.round(c.score * 100)}%`, rightColX + rightColW, cy);
    ctx.textAlign = 'left';
  }
}

function drawTelemetryFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  footerY: number,
  footerH: number,
  s: number,
  source: SnapshotFrameSource
): void {
  ctx.fillStyle = '#0A0D13';
  ctx.fillRect(0, footerY, width, footerH);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(0, footerY, width, Math.max(1, Math.round(s)));

  const pad = Math.round(20 * s);
  if (source.trackedHands.length === 0) {
    ctx.font = `500 ${Math.round(13 * s)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#8B95A5';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(
      'No hands detected in captured frame · Perform a mudra before capturing for full joint telemetry',
      width * 0.5,
      footerY + footerH * 0.5
    );
    ctx.textAlign = 'left';
    return;
  }

  const count = Math.min(2, source.trackedHands.length);
  const gap = Math.round(16 * s);
  const availW = width - pad * 2 - gap * (count - 1);
  const cardW = Math.floor(availW / count);
  const cardH = footerH - pad * 2;

  for (let i = 0; i < count; i++) {
    const hand = source.trackedHands[i];
    drawHandTelemetryCard(
      ctx,
      hand,
      pad + i * (cardW + gap),
      footerY + pad,
      cardW,
      cardH,
      s
    );
  }
}

function drawCornerHandTag(
  ctx: CanvasRenderingContext2D,
  hands: TrackedHandState[],
  frameY: number,
  frameW: number,
  frameH: number,
  s: number,
  mirrorHorizontal: boolean
): void {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(12 * s)}px "JetBrains Mono", monospace`;

  for (let i = 0; i < hands.length; i++) {
    const hand = hands[i];
    const lm =
      hand.smoothedLandmarks.length === 21
        ? hand.smoothedLandmarks
        : hand.rawLandmarks;
    if (lm.length === 0) continue;

    let minY = Infinity;
    let sumX = 0;
    for (let j = 0; j < lm.length; j++) {
      const px = (mirrorHorizontal ? 1 - lm[j].x : lm[j].x) * frameW;
      const py = lm[j].y * frameH;
      if (py < minY) minY = py;
      sumX += px;
    }
    const centerX = sumX / lm.length;
    const isRight = hand.handedness === 'Right';
    const accent = isRight ? '#FF7A59' : '#2EE6B8';
    const matchScore = hand.currentMudra.heuristicMatchScore;
    const label = `${hand.handedness[0] ?? 'H'} · ${
      hand.stableMudraId !== 'unknown' ? hand.stableMudraName : 'Unknown'
    }${matchScore !== null ? ` (${Math.round(matchScore * 100)}%)` : ''}`;

    const padX = Math.round(9 * s);
    const boxH = Math.round(24 * s);
    const boxW = Math.ceil(ctx.measureText(label).width) + padX * 2;
    const boxX = Math.max(
      Math.round(12 * s),
      Math.min(frameW - boxW - Math.round(12 * s), centerX - boxW * 0.5)
    );
    const boxY = Math.max(
      frameY + Math.round(12 * s),
      frameY + minY - boxH - Math.round(14 * s)
    );

    ctx.fillStyle = 'rgba(10, 13, 19, 0.9)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = accent;
    ctx.fillRect(boxX, boxY, Math.max(2, Math.round(3 * s)), boxH);
    ctx.fillStyle = '#F3F5F8';
    ctx.fillText(label, boxX + padX, boxY + boxH * 0.5);
  }
}

/**
 * Render a high-resolution composite snapshot canvas combining the frozen webcam
 * frame, crisp scaled vector hand skeletons, and non-occluding research telemetry
 * header/footer strips. Runs strictly on demand (zero live-loop overhead).
 */
export async function renderResearchSnapshot(
  source: SnapshotFrameSource,
  settings: SnapshotRenderSettings
): Promise<RenderedSnapshotResult> {
  const baseScale = Math.max(0.75, Math.min(source.videoWidth, source.videoHeight) / 720);
  const s = baseScale * settings.scale;

  const frameW = Math.round(source.videoWidth * settings.scale);
  const frameH = Math.round(source.videoHeight * settings.scale);
  const headerH = settings.includeTelemetryOverlay ? Math.round(68 * s) : 0;
  const footerH = settings.includeTelemetryOverlay
    ? source.trackedHands.length > 0
      ? Math.round(234 * s)
      : Math.round(68 * s)
    : 0;

  const outputWidth = frameW;
  const outputHeight = headerH + frameH + footerH;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outputWidth;
  outCanvas.height = outputHeight;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context for snapshot export.');
  }

  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  // 1. Draw high-res camera frame (respecting mirror setting)
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (source.renderOptions.mirrorHorizontal) {
    ctx.translate(frameW, headerH);
    ctx.scale(-1, 1);
    ctx.drawImage(source.frameCanvas, 0, 0, frameW, frameH);
  } else {
    ctx.drawImage(source.frameCanvas, 0, headerH, frameW, frameH);
  }
  ctx.restore();

  // 2. Render crisp high-resolution vector skeleton overlay directly at export scale
  if (settings.includeHandSkeleton && source.hands.length > 0) {
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = frameW;
    overlayCanvas.height = frameH;
    const overlayCtx = overlayCanvas.getContext('2d');
    if (overlayCtx) {
      const exportOptions: OverlayRenderOptions = {
        ...source.renderOptions,
        showLandmarks: true,
        showConnections: true,
        showPinchLines: settings.includePinchLines,
        showFingerAngles: settings.includeJointAngles,
        showIndices: settings.includeIndices,
        showFingertipLabels: settings.includeTipLabels,
      };
      const payload = buildRenderFramePayload(
        frameW,
        frameH,
        source.hands,
        exportOptions,
        source.trackedHands
      );
      const tracker = new DirtyRectTracker();
      drawHandFrameWithDirtyRects(overlayCtx, payload, tracker);
      ctx.drawImage(overlayCanvas, 0, headerH);
    }
  }

  // 3. Draw non-occluding telemetry header, corner hand tags, and bottom analysis cards
  if (settings.includeTelemetryOverlay) {
    drawCornerHandTag(
      ctx,
      source.trackedHands,
      headerH,
      frameW,
      frameH,
      s,
      source.renderOptions.mirrorHorizontal
    );
    drawTelemetryHeader(
      ctx,
      outputWidth,
      headerH,
      s,
      source,
      outputWidth,
      outputHeight
    );
    drawTelemetryFooter(
      ctx,
      outputWidth,
      headerH + frameH,
      footerH,
      s,
      source
    );
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode snapshot PNG.'));
      },
      'image/png'
    );
  });

  const record = buildResearchSnapshotRecord(
    source,
    settings,
    outputWidth,
    outputHeight
  );
  const previewUrl = URL.createObjectURL(blob);
  const baseFilename = buildSnapshotFilename(
    source.capturedAt,
    source.trackedHands,
    settings.scale,
    'png'
  ).replace(/\.png$/, '');

  return {
    blob,
    previewUrl,
    outputWidth,
    outputHeight,
    byteSize: blob.size,
    baseFilename,
    record,
  };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSnapshotPng(snapshot: RenderedSnapshotResult): void {
  triggerBlobDownload(snapshot.blob, `${snapshot.baseFilename}.png`);
}

export function downloadSnapshotJson(snapshot: RenderedSnapshotResult): void {
  const json = JSON.stringify(snapshot.record, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  triggerBlobDownload(blob, `${snapshot.baseFilename}.json`);
}

export async function copySnapshotPngToClipboard(
  snapshot: RenderedSnapshotResult
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': snapshot.blob }),
    ]);
    return true;
  } catch {
    return false;
  }
}
