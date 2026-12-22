import {
  Bell,
  CheckCircle2,
  Minus,
  Music,
  Play,
  Plus,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  getBeatAccentLevel,
  MAX_BPM,
  MIN_BPM,
  TALA_MAP,
  TALA_PRESETS,
} from '../audio/rhythmAudioEngine';
import type { UsePracticeAudioReturn } from '../hooks/usePracticeAudio';
import type { MudraPracticeState } from '../hooks/useGestureEngine';
import {
  LIVE_SUPPORTED_MUDRAS,
  MUDRA_MAP,
  type SupportedMudraId,
} from '../mudras/asamyutaCatalog';
import type {
  FingerName,
  GestureEngineConfig,
  TrackedHandState,
} from '../types/handFeatures';
import { MudraIllustration } from './MudraIllustration';

interface MudraPracticePanelProps {
  hand: TrackedHandState | null;
  config: GestureEngineConfig;
  practiceState: MudraPracticeState;
  audio?: UsePracticeAudioReturn;
  onSelectTargetMudra: (mudraId: SupportedMudraId) => void;
  onResetConfirmation: () => void;
}

const FINGER_ORDER: Array<{ key: FingerName; label: string }> = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
];

export function MudraPracticePanel({
  hand,
  config,
  practiceState,
  audio,
  onSelectTargetMudra,
  onResetConfirmation,
}: MudraPracticePanelProps) {
  const targetMeta = MUDRA_MAP[practiceState.targetMudraId];
  const requiredHoldMs = config.stabilizationDurationMs;
  const progressRatio = Math.min(
    1,
    practiceState.holdDurationMs / Math.max(1, requiredHoldMs)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#32F5C8]/85">
            Guided Foundational Practice · 6 Supported Mudras
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Bharatanatyam Mudra Practice
          </h3>
        </div>

        <button
          type="button"
          onClick={onResetConfirmation}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#F3F5F8] transition-colors hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#32F5C8]" aria-hidden="true" />
          <span>Reset Trial</span>
        </button>
      </div>

      {/* Target Mudra Selector Grid (6 Supported Mudras) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {LIVE_SUPPORTED_MUDRAS.map((m) => {
          const isTarget = practiceState.targetMudraId === m.id;
          const isMatchedLive = hand?.stableMudraId === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectTargetMudra(m.id)}
              className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-center transition-colors cursor-pointer ${
                isTarget
                  ? 'border-[#32F5C8] bg-[#32F5C8]/14 text-[#F3F5F8]'
                  : isMatchedLive
                    ? 'border-[#FF7A59]/60 bg-[#FF7A59]/10 text-[#F3F5F8]'
                    : 'border-white/10 bg-white/[0.03] text-[#9AA4B2] hover:border-white/25 hover:text-[#F3F5F8]'
              }`}
            >
              <MudraIllustration
                mudraId={m.id}
                active={isTarget || isMatchedLive}
                size={28}
              />
              <span className="w-full truncate text-[11px] font-medium">
                {m.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Target Inspection & Live Comparison */}
      <div className="rounded-xl border border-white/12 bg-white/[0.04] p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#32F5C8]/30 bg-[#32F5C8]/10">
              <MudraIllustration mudraId={targetMeta.id} active size={46} />
            </div>
            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h4 className="text-2xl font-bold text-[#F3F5F8]">
                  {targetMeta.name}
                </h4>
                <span className="text-sm text-[#32F5C8]">
                  {targetMeta.sanskrit} · {targetMeta.devanagari}
                </span>
              </div>
              <p className="mt-0.5 text-xs uppercase tracking-[0.12em] text-[#9AA4B2]">
                {targetMeta.category} · Meaning: {targetMeta.meaning}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#D5DCE6]">
                {targetMeta.traditionalUsage}
              </p>
              {targetMeta.specialCue && (
                <p className="mt-1.5 text-xs text-[#32F5C8]/90">
                  Cue: {targetMeta.specialCue}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#9AA4B2]">
              Live Detected Mudra
            </p>
            <p
              className={`mt-1 text-lg font-semibold ${
                practiceState.isMatching ? 'text-[#32F5C8]' : 'text-[#F3F5F8]'
              }`}
            >
              {hand ? hand.stableMudraName : 'No Hand Detected'}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[#9AA4B2]">
              Hold: {practiceState.holdDurationMs.toFixed(0)} / {requiredHoldMs} ms
            </p>
          </div>
        </div>

        {/* Finger State Checklist */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 sm:grid-cols-5">
          {FINGER_ORDER.map(({ key, label }) => {
            const expected = targetMeta.expectedFingers[key];
            const actual = hand?.features.fingers[key].state ?? null;
            const matches =
              actual !== null && (expected === 'any' || actual === expected);

            return (
              <div
                key={key}
                className={`rounded-lg border px-3 py-2 ${
                  matches
                    ? 'border-[#32F5C8]/45 bg-[#32F5C8]/10'
                    : 'border-white/10 bg-black/25'
                }`}
              >
                <p className="text-[11px] font-semibold text-[#F3F5F8]">
                  {label}
                </p>
                <p className="mt-1 text-[10px] text-[#9AA4B2]">
                  Target: <span className="text-[#E2E8F0]">{expected}</span>
                </p>
                <p
                  className={`text-[10px] font-medium ${
                    matches ? 'text-[#32F5C8]' : 'text-[#FF7A59]'
                  }`}
                >
                  Live: {actual ?? '—'}
                </p>
              </div>
            );
          })}
        </div>

        {/* Hold Progress Bar */}
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full origin-left bg-[#32F5C8] transition-transform duration-100"
              style={{
                transform: `scaleX(${practiceState.confirmedSuccess ? 1 : progressRatio})`,
              }}
            />
          </div>
        </div>

        {practiceState.confirmedSuccess && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#32F5C8]/40 bg-[#32F5C8]/12 px-4 py-3 text-xs text-[#C7FFF1]">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-[#32F5C8]"
              aria-hidden="true"
            />
            <span>
              <strong>{targetMeta.name}</strong> ({targetMeta.sanskrit})
              confirmed after {requiredHoldMs} ms steady hold
              {practiceState.confirmedAtIso
                ? ` (${practiceState.confirmedAtIso.slice(11, 19)} UTC)`
                : ''}
              .
            </span>
          </div>
        )}
      </div>

      {/* Rhythmic Tala Metronome & Pitch Feedback Card */}
      {audio && (
        <div className="rounded-xl border border-white/10 bg-[#111620] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2EE6B8]">
                Laya &amp; Shruti Audio Guidance
              </p>
              <h4 className="mt-0.5 text-sm font-semibold text-[#F3F5F8]">
                Rhythmic Tala Metronome &amp; Pitch Feedback
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={audio.toggleMetronome}
                aria-pressed={audio.metronomeEnabled}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  audio.metronomeEnabled
                    ? 'border-[#2EE6B8] bg-[#2EE6B8] text-[#06120F]'
                    : 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8] hover:bg-[#2EE6B8]/20'
                }`}
              >
                {audio.metronomeEnabled ? (
                  <>
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Stop Beat</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Start Beat</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={audio.togglePitchFeedback}
                aria-pressed={audio.pitchFeedbackEnabled}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer ${
                  audio.pitchFeedbackEnabled
                    ? 'border-[#FF7A59]/60 bg-[#FF7A59]/18 text-[#FFD8CC]'
                    : 'border-white/12 bg-[#0A0D13] text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                }`}
              >
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Pitch Tone{audio.pitchFeedbackEnabled ? ' On' : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={audio.toggleChime}
                aria-pressed={audio.chimeEnabled}
                title="Play bell chord when hold completes"
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  audio.chimeEnabled
                    ? 'border-white/25 bg-white/[0.08] text-[#F3F5F8]'
                    : 'border-white/10 bg-[#0A0D13] text-[#7D8798] hover:text-[#CBD5E1]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Chime</span>
              </button>
            </div>
          </div>

          {/* Tala Cycle Selector & Beat Visualizer */}
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/10 pt-4 lg:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {TALA_PRESETS.map((tala) => {
                  const active = audio.talaId === tala.id;
                  return (
                    <button
                      key={tala.id}
                      type="button"
                      onClick={() => audio.setTalaId(tala.id)}
                      aria-pressed={active}
                      className={`h-7 rounded border px-2.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2EE6B8]/55 bg-[#2EE6B8]/14 text-[#2EE6B8]'
                          : 'border-white/10 bg-[#0A0D13] text-[#94A3B8] hover:text-[#F3F5F8]'
                      }`}
                    >
                      {tala.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Beat Indicator Bars */}
              <div className="flex items-center gap-1.5">
                {Array.from({ length: audio.totalBeats }).map((_, idx) => {
                  const accent = getBeatAccentLevel(audio.talaId, idx);
                  const isCurrent = audio.metronomeEnabled && audio.currentBeat === idx;
                  const heightClass =
                    accent === 'samam'
                      ? 'h-8'
                      : accent === 'accent'
                        ? 'h-6'
                        : 'h-4';
                  const colorClass = isCurrent
                    ? accent === 'samam'
                      ? 'bg-[#2EE6B8]'
                      : accent === 'accent'
                        ? 'bg-[#FF7A59]'
                        : 'bg-[#E2E8F0]'
                    : accent === 'samam'
                      ? 'bg-[#2EE6B8]/25'
                      : accent === 'accent'
                        ? 'bg-[#FF7A59]/22'
                        : 'bg-white/12';

                  return (
                    <div
                      key={idx}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <div className="flex h-8 w-full items-end">
                        <div
                          className={`w-full rounded-sm transition-colors duration-75 ${heightClass} ${colorClass}`}
                        />
                      </div>
                      <span
                        className={`font-mono text-[9px] tabular-nums ${
                          isCurrent ? 'text-[#F3F5F8] font-semibold' : 'text-[#6B7688]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#7D8798]">
                {TALA_MAP[audio.talaId].name}: {TALA_MAP[audio.talaId].description}
                {audio.pitchFeedbackEnabled && (
                  <>
                    {' '}
                    · Live tone:{' '}
                    <span className="font-mono text-[#FF7A59]">
                      {audio.currentPitchHz !== null
                        ? `${audio.currentSvara} (${audio.currentPitchHz.toFixed(0)} Hz)`
                        : 'Show hand to hear pitch'}
                    </span>
                  </>
                )}
              </p>
            </div>

            {/* Tempo & Volume Sliders */}
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-white/8 bg-[#0A0D13] p-3 lg:w-60">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Tempo</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => audio.setBpm(audio.bpm - 4)}
                      aria-label="Decrease tempo"
                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/10 text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-16 text-center font-mono text-xs font-semibold tabular-nums text-[#F3F5F8]">
                      {audio.bpm} BPM
                    </span>
                    <button
                      type="button"
                      onClick={() => audio.setBpm(audio.bpm + 4)}
                      aria-label="Increase tempo"
                      className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/10 text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={MIN_BPM}
                  max={MAX_BPM}
                  step={1}
                  value={audio.bpm}
                  onChange={(e) => audio.setBpm(Number(e.target.value))}
                  aria-label="Metronome tempo in BPM"
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5 border-t border-white/8 pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                    Volume
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                    {Math.round(audio.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.volume}
                  onChange={(e) => audio.setVolume(Number(e.target.value))}
                  aria-label="Audio feedback volume"
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
