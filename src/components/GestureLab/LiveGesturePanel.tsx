import type { TrackedHandState } from '../../types/handFeatures';

interface LiveGesturePanelProps {
  hand: TrackedHandState | null;
  isCameraActive: boolean;
}

export function LiveGesturePanel({
  hand,
  isCameraActive,
}: LiveGesturePanelProps) {
  const orientation = hand?.features.orientation;
  const pinch = hand?.features.relationships.thumbIndexPinch;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Live Gesture State
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            {hand
              ? hand.stableGestureLabel
              : isCameraActive
                ? 'Awaiting Hand'
                : 'Camera Standby'}
          </h3>
        </div>
        {hand && (
          <span className="font-mono text-xs text-[#9AA4B2]">
            {hand.handId} · {hand.handedness} (
            {Math.round(hand.handednessConfidence * 100)}%)
          </span>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-[#9AA4B2]">Current Frame Gesture</dt>
          <dd className="mt-1 font-semibold text-[#F3F5F8]">
            {hand ? hand.currentGesture.label : '—'}
          </dd>
          {hand && hand.currentGesture.gesture !== 'unknown' && (
            <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
              Rule match: {(hand.currentGesture.uncalibratedScore * 100).toFixed(0)}% (uncalibrated)
            </dd>
          )}
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Stable Gesture</dt>
          <dd className="mt-1 font-semibold text-[#4FFFB0]">
            {hand ? hand.stableGestureLabel : '—'}
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
            Hold:{' '}
            {hand ? `${(hand.gestureHoldDurationMs / 1000).toFixed(2)} s` : '0.00 s'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Extended Fingers</dt>
          <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F3F5F8]">
            {hand ? hand.features.extendedFingerCount : '—'}
            <span className="ml-1 text-xs font-normal text-[#9AA4B2]">/ 5</span>
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] text-[#9AA4B2]">
            Coords: {hand ? hand.features.coordinateSystemUsed : '—'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Pinch Status</dt>
          <dd
            className={`mt-1 font-semibold ${
              pinch?.active
                ? 'text-[#4FFFB0]'
                : pinch?.nearProximity
                  ? 'text-[#FFB088]'
                  : 'text-[#F3F5F8]'
            }`}
          >
            {!hand
              ? '—'
              : pinch?.active
                ? 'Thumb-Index Active'
                : pinch?.nearProximity
                  ? 'Near Proximity'
                  : 'Open'}
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
            Dist: {pinch ? pinch.normalizedDistance.toFixed(3) : '—'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Hand Movement</dt>
          <dd className="mt-1 font-semibold text-[#F3F5F8]">
            {hand
              ? hand.motion.isMoving
                ? `Moving · ${hand.motion.movementDirection}`
                : 'Stationary'
              : '—'}
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
            {hand
              ? `${hand.motion.smoothedSpeedNormPerSec.toFixed(2)} ${hand.motion.speedUnit}`
              : '0.00 norm-units/s'}
          </dd>
        </div>

        <div>
          <dt className="text-xs text-[#9AA4B2]">Approx. Palm Orientation</dt>
          <dd className="mt-1 font-semibold text-[#F3F5F8]">
            {orientation ? orientation.palmDirection : '—'}
          </dd>
          <dd className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
            {hand &&
            orientation?.handRollDeg !== null &&
            orientation?.handRollDeg !== undefined
              ? `Roll: ${orientation.handRollDeg.toFixed(0)}° · Scale: ${hand.motion.relativeHandScale.toFixed(2)}`
              : 'Uncalibrated estimate'}
          </dd>
        </div>
      </dl>

      {hand && (
        <p className="mt-4 border-t border-white/10 pt-3 text-xs text-[#9AA4B2]">
          Rule evaluation: {hand.currentGesture.reason}
        </p>
      )}
    </div>
  );
}
