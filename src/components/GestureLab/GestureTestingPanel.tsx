import { CheckCircle2, RotateCcw } from 'lucide-react';
import { GESTURE_LABELS, TESTABLE_GESTURES } from '../../gestures/gestureRules';
import type {
  GestureEngineConfig,
  GestureId,
  GestureTestingState,
  TrackedHandState,
} from '../../types/handFeatures';

interface GestureTestingPanelProps {
  hand: TrackedHandState | null;
  config: GestureEngineConfig;
  testingState: GestureTestingState;
  onSelectTargetGesture: (gesture: Exclude<GestureId, 'unknown'>) => void;
  onResetConfirmation: () => void;
}

export function GestureTestingPanel({
  hand,
  config,
  testingState,
  onSelectTargetGesture,
  onResetConfirmation,
}: GestureTestingPanelProps) {
  const selectedMeta =
    TESTABLE_GESTURES.find((g) => g.id === testingState.targetGesture) ??
    TESTABLE_GESTURES[0];

  const requiredHoldMs = config.stabilizationDurationMs;
  const progressRatio = Math.min(
    1,
    testingState.holdDurationMs / Math.max(1, requiredHoldMs)
  );

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Interactive Verification
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Gesture Testing Mode
          </h3>
        </div>

        <button
          type="button"
          onClick={onResetConfirmation}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#F3F5F8] transition-colors hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#4FFFB0]" aria-hidden="true" />
          <span>Reset Trial</span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 rounded-lg bg-black/35 p-1">
        {TESTABLE_GESTURES.map((g) => {
          const active = testingState.targetGesture === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectTargetGesture(g.id)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#4FFFB0]/18 text-[#4FFFB0] border border-[#4FFFB0]/50'
                  : 'text-[#9AA4B2] hover:text-[#F3F5F8] border border-transparent'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-[#9AA4B2]">
        Posture cue: <span className="text-[#F3F5F8]">{selectedMeta.cue}</span>
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-white/10 pt-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-[#9AA4B2]">Expected Gesture</dt>
          <dd className="mt-1 font-semibold text-[#F3F5F8]">
            {GESTURE_LABELS[testingState.targetGesture]}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Detected Stable Gesture</dt>
          <dd className="mt-1 font-semibold text-[#4FFFB0]">
            {hand ? hand.stableGestureLabel : '—'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Live Match</dt>
          <dd
            className={`mt-1 font-semibold ${
              testingState.isMatching ? 'text-[#4FFFB0]' : 'text-[#9AA4B2]'
            }`}
          >
            {!hand
              ? 'No Hand'
              : testingState.isMatching
                ? 'Matching'
                : 'Mismatch'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Hold Duration</dt>
          <dd className="mt-1 font-mono font-semibold tabular-nums text-[#F3F5F8]">
            {testingState.holdDurationMs.toFixed(0)} ms
            <span className="ml-1 text-xs font-normal text-[#9AA4B2]">
              / {requiredHoldMs} ms
            </span>
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full origin-left bg-[#4FFFB0] transition-transform duration-100"
            style={{
              transform: `scaleX(${testingState.confirmedSuccess ? 1 : progressRatio})`,
            }}
          />
        </div>
      </div>

      {testingState.confirmedSuccess && (
        <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#4FFFB0]/35 bg-[#4FFFB0]/10 px-4 py-3 text-xs text-[#B8FFE0]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4FFFB0]" aria-hidden="true" />
          <span>
            Recognition confirmed for{' '}
            <strong>{GESTURE_LABELS[testingState.targetGesture]}</strong> after
            meeting the {requiredHoldMs} ms stabilization threshold
            {testingState.confirmedAtIso
              ? ` (${testingState.confirmedAtIso.slice(11, 19)} UTC)`
              : ''}
            .
          </span>
        </div>
      )}
    </div>
  );
}
