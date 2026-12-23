import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Download,
  RefreshCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { UseCustomMudrasReturn } from '../hooks/useCustomMudras';
import {
  DEFAULT_ANGLE_TOLERANCE_DEG,
  DEFAULT_DISTANCE_TOLERANCE_NORM,
  DEFAULT_MATCH_THRESHOLD,
  DISTANCE_KEYS,
  DISTANCE_LABELS,
  FINGER_NAMES,
  type CustomHandednessHint,
} from '../mudras/customMudraTemplates';
import type { FingerName, TrackedHandState } from '../types/handFeatures';

interface CustomMudraRecorderPanelProps {
  activeHand: TrackedHandState | null;
  isCameraActive: boolean;
  customMudras: UseCustomMudrasReturn;
}

const FINGER_LABELS: Record<FingerName, string> = {
  thumb: 'Thumb',
  index: 'Index',
  middle: 'Middle',
  ring: 'Ring',
  pinky: 'Pinky',
};

function fmtDeg(val: number | null | undefined): string {
  return val === null || val === undefined || !Number.isFinite(val)
    ? '—'
    : `${val.toFixed(0)}°`;
}

function fmtDeltaDeg(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(0)}°`;
}

function fmtDist(val: number | null | undefined): string {
  return val === null || val === undefined || !Number.isFinite(val)
    ? '—'
    : val.toFixed(2);
}

function fmtDeltaDist(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}`;
}

export function CustomMudraRecorderPanel({
  activeHand,
  isCameraActive,
  customMudras,
}: CustomMudraRecorderPanelProps) {
  const {
    templates,
    enabledCount,
    burstCapture,
    activeEvaluations,
    captureInstant,
    startBurstCapture,
    cancelBurstCapture,
    recaptureTemplate,
    updateTemplate,
    toggleTemplateEnabled,
    deleteTemplate,
    exportTemplatesJson,
    importTemplatesJson,
  } = customMudras;

  const [name, setName] = useState('');
  const [sanskrit, setSanskrit] = useState('');
  const [description, setDescription] = useState('');
  const [handednessHint, setHandednessHint] =
    useState<CustomHandednessHint>('any');
  const [angleToleranceDeg, setAngleToleranceDeg] = useState(
    DEFAULT_ANGLE_TOLERANCE_DEG
  );
  const [distanceToleranceNorm, setDistanceToleranceNorm] = useState(
    DEFAULT_DISTANCE_TOLERANCE_NORM
  );
  const [matchThreshold, setMatchThreshold] = useState(DEFAULT_MATCH_THRESHOLD);

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevBurstActiveRef = useRef(burstCapture.active);
  const prevTemplateCountRef = useRef(templates.length);

  // Clear inputs and announce completion once a burst capture finishes saving
  useEffect(() => {
    const wasActive = prevBurstActiveRef.current;
    const isNowActive = burstCapture.active;
    const countIncreased = templates.length > prevTemplateCountRef.current;

    if (wasActive && !isNowActive && countIncreased) {
      const saved = templates[0];
      setName('');
      setSanskrit('');
      setDescription('');
      setFeedback({
        ok: true,
        message: saved
          ? `Recorded "${saved.name}" (${saved.sampleCount} frames averaged, ±${saved.sampleVariance.avgAngleSpreadDeg.toFixed(1)}° spread).`
          : 'Recorded custom mudra template.',
      });
    }

    prevBurstActiveRef.current = isNowActive;
    prevTemplateCountRef.current = templates.length;
  }, [burstCapture.active, templates]);

  const showFeedback = (res: { ok: boolean; message: string }) => {
    setFeedback(res);
  };

  const buildInput = () => ({
    name,
    sanskrit,
    description,
    handednessHint,
    angleToleranceDeg,
    distanceToleranceNorm,
    matchThreshold,
  });

  const handleInstantCapture = () => {
    const res = captureInstant(buildInput(), activeHand);
    showFeedback(res);
    if (res.ok) {
      setName('');
      setSanskrit('');
      setDescription('');
    }
  };

  const handleBurstCapture = () => {
    if (burstCapture.active) {
      cancelBurstCapture();
      showFeedback({ ok: false, message: 'Burst recording cancelled.' });
      return;
    }
    if (!isCameraActive || !activeHand) {
      showFeedback({
        ok: false,
        message: 'Start the camera and place a hand in frame before recording.',
      });
      return;
    }
    const res = startBurstCapture(buildInput(), 12);
    showFeedback(res);
  };

  const handleExport = () => {
    if (templates.length === 0) {
      showFeedback({ ok: false, message: 'No custom templates to export yet.' });
      return;
    }
    try {
      const json = exportTemplatesJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mudravision-custom-templates-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showFeedback({
        ok: true,
        message: `Exported ${templates.length} custom template${templates.length === 1 ? '' : 's'} as JSON.`,
      });
    } catch {
      showFeedback({ ok: false, message: 'Unable to export JSON file.' });
    }
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      showFeedback(importTemplatesJson(text));
    };
    reader.onerror = () => {
      showFeedback({ ok: false, message: 'Could not read the selected file.' });
    };
    reader.readAsText(file);
  };

  const evalMap = new Map(activeEvaluations.map((ev) => [ev.templateId, ev]));
  const burstProgressPct =
    burstCapture.target > 0
      ? Math.min(100, Math.round((burstCapture.collected / burstCapture.target) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2EE6B8]/85">
            Local Template Recorder · {templates.length} Saved · {enabledCount}{' '}
            Active
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Custom Mudra Recording Utility
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#111620] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={templates.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-[#111620] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#2EE6B8]/40 hover:text-[#2EE6B8] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.ok
              ? 'border-[#2EE6B8]/40 bg-[#2EE6B8]/10 text-[#C8FFF1]'
              : 'border-[#FF7A59]/45 bg-[#FF7A59]/10 text-[#FFD8CC]'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Capture Composer + Live Angles & Pinch Readout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Live Feature Snapshot */}
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#111620] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#F3F5F8]">
                Live Hand Feature Signature
              </h4>
              <p className="text-xs text-[#94A3B8]">
                Joint angles (degrees) and palm-normalized fingertip distances
                captured directly from your hand.
              </p>
            </div>
            <span
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                activeHand
                  ? activeHand.handedness === 'Right'
                    ? 'border-[#FF7A59]/50 bg-[#FF7A59]/12 text-[#FF7A59]'
                    : 'border-[#2EE6B8]/50 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                  : 'border-white/10 bg-[#0A0D13] text-[#8B95A5]'
              }`}
            >
              {activeHand
                ? `${activeHand.handedness} Hand · ${activeHand.features.orientation.palmDirection}`
                : isCameraActive
                  ? 'Waiting for hand'
                  : 'Camera inactive'}
            </span>
          </div>

          {/* 5-Finger Joint Angles */}
          <div className="overflow-x-auto rounded-lg border border-white/8 bg-[#0A0D13]">
            <table className="w-full text-left font-mono text-[11px] tabular-nums">
              <thead>
                <tr className="border-b border-white/8 text-[10px] uppercase tracking-wider text-[#8B95A5]">
                  <th className="px-3 py-2 font-medium">Finger</th>
                  <th className="px-2 py-2 font-medium">State</th>
                  <th className="px-2 py-2 text-right font-medium">MCP</th>
                  <th className="px-2 py-2 text-right font-medium">PIP / IP</th>
                  <th className="px-2 py-2 text-right font-medium">DIP</th>
                  <th className="px-3 py-2 text-right font-medium">Abd</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {FINGER_NAMES.map((finger) => {
                  const f = activeHand?.features.fingers[finger];
                  return (
                    <tr key={finger} className="text-[#E2E8F0]">
                      <td className="px-3 py-1.5 font-sans text-xs font-medium text-[#CBD5E1]">
                        {FINGER_LABELS[finger]}
                      </td>
                      <td className="px-2 py-1.5">
                        <span
                          className={
                            !f
                              ? 'text-[#64748B]'
                              : f.state === 'extended'
                                ? 'text-[#2EE6B8]'
                                : f.state === 'curled'
                                  ? 'text-[#FF7A59]'
                                  : 'text-[#CBD5E1]'
                          }
                        >
                          {f ? f.state : '—'}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        {fmtDeg(f?.angles.mcpAngleDeg)}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[#2EE6B8]">
                        {fmtDeg(f?.angles.pipOrIpAngleDeg)}
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        {fmtDeg(f?.angles.dipAngleDeg)}
                      </td>
                      <td className="px-3 py-1.5 text-right text-[#94A3B8]">
                        {finger === 'thumb'
                          ? fmtDeg(f?.angles.abductionAngleDeg)
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 7 Normalized Pinch & Gap Distances */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#94A3B8]">
              Normalized Pinch &amp; Adjacent Finger Distances (÷ palm scale)
            </p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {DISTANCE_KEYS.map((key) => {
                const dist = activeHand?.features.relationships.distances[key];
                const barPct =
                  dist !== undefined && Number.isFinite(dist)
                    ? Math.min(100, Math.round((dist / 1.8) * 100))
                    : 0;
                const isClose = dist !== undefined && dist <= 0.42;
                return (
                  <div
                    key={key}
                    className="flex items-center gap-2 rounded-md border border-white/6 bg-[#0A0D13] px-2.5 py-1.5"
                  >
                    <span className="w-[88px] shrink-0 text-[11px] text-[#94A3B8]">
                      {DISTANCE_LABELS[key]}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                      <div
                        className={`h-full rounded-full ${
                          isClose ? 'bg-[#FF7A59]' : 'bg-[#2EE6B8]'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <span
                      className={`w-10 shrink-0 text-right font-mono text-[11px] tabular-nums ${
                        isClose ? 'text-[#FF7A59]' : 'text-[#E2E8F0]'
                      }`}
                    >
                      {fmtDist(dist)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Template Recording Form */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#111620] p-4 lg:col-span-5">
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-[#F3F5F8]">
              Record New Gesture Template
            </h4>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#CBD5E1]">
                  Template Name *
                </span>
                <input
                  type="text"
                  maxLength={48}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Hamsasya, Mayura, Alapadma"
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0D13] px-3 text-xs text-[#F3F5F8] placeholder:text-[#64748B] focus:border-[#2EE6B8]/60 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    Sanskrit / Subtitle
                  </span>
                  <input
                    type="text"
                    maxLength={48}
                    value={sanskrit}
                    onChange={(e) => setSanskrit(e.target.value)}
                    placeholder="Optional"
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0D13] px-3 text-xs text-[#F3F5F8] placeholder:text-[#64748B] focus:border-[#2EE6B8]/60 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#94A3B8]">
                    Handedness
                  </span>
                  <select
                    value={handednessHint}
                    onChange={(e) =>
                      setHandednessHint(e.target.value as CustomHandednessHint)
                    }
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0D13] px-2.5 text-xs text-[#F3F5F8] focus:border-[#2EE6B8]/60 focus:outline-none"
                  >
                    <option value="any">Either Hand</option>
                    <option value="Left">Left Hand Only</option>
                    <option value="Right">Right Hand Only</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[#94A3B8]">
                  Notes / Traditional Usage
                </span>
                <input
                  type="text"
                  maxLength={140}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional note displayed when matched"
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0D13] px-3 text-xs text-[#F3F5F8] placeholder:text-[#64748B] focus:border-[#2EE6B8]/60 focus:outline-none"
                />
              </label>

              {/* Tolerances */}
              <div className="space-y-2 rounded-lg border border-white/8 bg-[#0A0D13] p-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">Angle Tolerance</span>
                    <span className="font-mono text-[#2EE6B8] tabular-nums">
                      ±{angleToleranceDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={45}
                    step={1}
                    value={angleToleranceDeg}
                    onChange={(e) =>
                      setAngleToleranceDeg(Number(e.target.value))
                    }
                    className="w-full accent-[#2EE6B8] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">Pinch Distance Tol.</span>
                    <span className="font-mono text-[#2EE6B8] tabular-nums">
                      ±{distanceToleranceNorm.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.08}
                    max={0.65}
                    step={0.01}
                    value={distanceToleranceNorm}
                    onChange={(e) =>
                      setDistanceToleranceNorm(Number(e.target.value))
                    }
                    className="w-full accent-[#2EE6B8] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#94A3B8]">Match Threshold</span>
                    <span className="font-mono text-[#FF7A59] tabular-nums">
                      {Math.round(matchThreshold * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.01}
                    value={matchThreshold}
                    onChange={(e) => setMatchThreshold(Number(e.target.value))}
                    className="w-full accent-[#FF7A59] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {burstCapture.active && (
              <div className="space-y-1.5 rounded-lg border border-[#FF7A59]/45 bg-[#FF7A59]/10 p-2.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#FFD8CC]">
                  <span>Hold steady — sampling frames…</span>
                  <span className="font-mono tabular-nums">
                    {burstCapture.collected} / {burstCapture.target}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/40">
                  <div
                    className="h-full rounded-full bg-[#FF7A59] transition-[width] duration-75"
                    style={{ width: `${burstProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleInstantCapture}
                disabled={burstCapture.active || !isCameraActive || !activeHand}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#2EE6B8]/55 bg-[#2EE6B8]/14 px-3 text-xs font-semibold text-[#2EE6B8] transition-colors hover:bg-[#2EE6B8]/22 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Capture Snapshot</span>
              </button>

              <button
                type="button"
                onClick={handleBurstCapture}
                disabled={!burstCapture.active && (!isCameraActive || !activeHand)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                  burstCapture.active
                    ? 'border-[#FF7A59] bg-[#FF7A59]/20 text-[#FFD8CC] hover:bg-[#FF7A59]/30'
                    : 'border-[#FF7A59]/55 bg-[#FF7A59]/12 text-[#FF7A59] hover:bg-[#FF7A59]/22'
                }`}
              >
                {burstCapture.active ? (
                  <>
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Cancel Recording</span>
                  </>
                ) : (
                  <>
                    <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hold &amp; Record (12)</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#8B95A5]">
              Templates are saved locally in your browser and tested alongside
              the core 6 Bharatanatyam mudras without altering them.
            </p>
          </div>
        </div>
      </div>

      {/* Saved Custom Templates List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-[#F3F5F8]">
            Saved Custom Templates ({templates.length})
          </h4>
          {activeHand && templates.length > 0 && (
            <span className="font-mono text-[11px] text-[#8B95A5]">
              Live scoring against {activeHand.handedness} hand
            </span>
          )}
        </div>

        {templates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#0A0D13] px-5 py-8 text-center">
            <p className="text-sm font-medium text-[#CBD5E1]">
              No custom mudra templates recorded yet
            </p>
            <p className="mt-1 text-xs text-[#8B95A5]">
              Name a gesture above, form it before your webcam, and press Capture
              Snapshot or Hold &amp; Record to save its finger angles and pinch
              distances.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {templates.map((tpl) => {
              const ev = evalMap.get(tpl.id);
              const scorePct = ev ? Math.round(ev.overallScore * 100) : null;
              const anglePct = ev ? Math.round(ev.angleScore * 100) : null;
              const distPct = ev ? Math.round(ev.distanceScore * 100) : null;
              const isExpanded = expandedId === tpl.id;
              const isConfirmingDelete = confirmDeleteId === tpl.id;

              return (
                <div
                  key={tpl.id}
                  className={`rounded-xl border transition-colors ${
                    ev?.matched
                      ? 'border-[#2EE6B8] bg-[#2EE6B8]/8'
                      : 'border-white/10 bg-[#111620]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-base font-semibold text-[#F3F5F8]">
                          {tpl.name}
                        </h5>
                        {tpl.sanskrit && (
                          <span className="font-serif text-xs italic text-[#CBD5E1]">
                            {tpl.sanskrit}
                          </span>
                        )}
                        <span className="rounded border border-white/12 bg-[#0A0D13] px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                          {tpl.handednessHint === 'any'
                            ? 'Either Hand'
                            : `${tpl.handednessHint} Only`}
                        </span>
                        <span className="rounded border border-white/10 bg-[#0A0D13] px-1.5 py-0.5 font-mono text-[10px] text-[#8B95A5]">
                          {tpl.sampleCount}f
                          {tpl.sampleCount > 1
                            ? ` ±${tpl.sampleVariance.avgAngleSpreadDeg.toFixed(1)}°`
                            : ''}
                        </span>
                        {ev?.matched && (
                          <span className="inline-flex items-center gap-1 rounded border border-[#2EE6B8]/50 bg-[#2EE6B8]/16 px-1.5 py-0.5 text-[10px] font-semibold text-[#2EE6B8]">
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            Matched
                          </span>
                        )}
                      </div>

                      {tpl.description && (
                        <p className="text-xs text-[#94A3B8]">
                          {tpl.description}
                        </p>
                      )}

                      {/* Live similarity meter */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <div className="flex min-w-[180px] flex-1 max-w-xs items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/50">
                            <div
                              className={`h-full rounded-full transition-[width] duration-100 ${
                                ev?.matched
                                  ? 'bg-[#2EE6B8]'
                                  : tpl.enabled
                                    ? 'bg-[#FF7A59]'
                                    : 'bg-white/25'
                              }`}
                              style={{ width: `${scorePct ?? 0}%` }}
                            />
                          </div>
                          <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums text-[#F3F5F8]">
                            {scorePct !== null ? `${scorePct}%` : '—'}
                          </span>
                        </div>

                        {ev && (
                          <div className="flex items-center gap-3 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                            <span>
                              Angles{' '}
                              <span className="text-[#E2E8F0]">
                                {anglePct}%
                              </span>
                            </span>
                            <span>
                              Pinch{' '}
                              <span className="text-[#E2E8F0]">{distPct}%</span>
                            </span>
                            <span>
                              Goal{' '}
                              <span className="text-[#FF7A59]">
                                {Math.round(tpl.matchThreshold * 100)}%
                              </span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleTemplateEnabled(tpl.id)}
                        aria-pressed={tpl.enabled}
                        className={`h-8 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          tpl.enabled
                            ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                            : 'border-white/12 bg-[#0A0D13] text-[#8B95A5] hover:text-white'
                        }`}
                      >
                        {tpl.enabled ? 'Active' : 'Paused'}
                      </button>

                      <button
                        type="button"
                        title="Overwrite signature with current hand posture"
                        disabled={!isCameraActive || !activeHand}
                        onClick={() =>
                          showFeedback(recaptureTemplate(tpl.id, activeHand))
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-[#0A0D13] text-[#CBD5E1] transition-colors hover:border-[#2EE6B8]/40 hover:text-[#2EE6B8] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : tpl.id)
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-white/12 bg-[#0A0D13] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:text-white cursor-pointer"
                      >
                        <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
                        {isExpanded ? (
                          <ChevronUp
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={() => {
                            deleteTemplate(tpl.id);
                            setConfirmDeleteId(null);
                            if (expandedId === tpl.id) setExpandedId(null);
                            showFeedback({
                              ok: true,
                              message: `Deleted "${tpl.name}".`,
                            });
                          }}
                          className="h-8 rounded-md border border-[#FF7A59] bg-[#FF7A59]/20 px-2.5 text-[11px] font-semibold text-[#FFD8CC] cursor-pointer"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Delete custom template"
                          onClick={() => setConfirmDeleteId(tpl.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-[#0A0D13] text-[#94A3B8] transition-colors hover:border-[#FF7A59]/50 hover:text-[#FF7A59] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Inspect & Tune Drawer */}
                  {isExpanded && (
                    <div className="space-y-4 border-t border-white/10 bg-[#0A0D13] p-4">
                      {/* Threshold Tuning */}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[#94A3B8]">
                              Angle Tolerance
                            </span>
                            <span className="font-mono text-[#2EE6B8] tabular-nums">
                              ±{tpl.angleToleranceDeg}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={8}
                            max={45}
                            step={1}
                            value={tpl.angleToleranceDeg}
                            onChange={(e) =>
                              updateTemplate(tpl.id, {
                                angleToleranceDeg: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#2EE6B8] cursor-pointer"
                          />
                        </label>

                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[#94A3B8]">
                              Pinch Distance Tol.
                            </span>
                            <span className="font-mono text-[#2EE6B8] tabular-nums">
                              ±{tpl.distanceToleranceNorm.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.08}
                            max={0.65}
                            step={0.01}
                            value={tpl.distanceToleranceNorm}
                            onChange={(e) =>
                              updateTemplate(tpl.id, {
                                distanceToleranceNorm: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#2EE6B8] cursor-pointer"
                          />
                        </label>

                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[#94A3B8]">
                              Match Threshold
                            </span>
                            <span className="font-mono text-[#FF7A59] tabular-nums">
                              {Math.round(tpl.matchThreshold * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={0.95}
                            step={0.01}
                            value={tpl.matchThreshold}
                            onChange={(e) =>
                              updateTemplate(tpl.id, {
                                matchThreshold: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#FF7A59] cursor-pointer"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {/* Saved Angles vs Live Delta */}
                        <div className="overflow-x-auto rounded-lg border border-white/8 bg-[#111620]">
                          <table className="w-full text-left font-mono text-[11px] tabular-nums">
                            <thead>
                              <tr className="border-b border-white/8 text-[10px] uppercase tracking-wider text-[#8B95A5]">
                                <th className="px-2.5 py-1.5 font-medium">
                                  Finger
                                </th>
                                <th className="px-2 py-1.5 text-right font-medium">
                                  MCP (Δ)
                                </th>
                                <th className="px-2 py-1.5 text-right font-medium">
                                  PIP/IP (Δ)
                                </th>
                                <th className="px-2.5 py-1.5 text-right font-medium">
                                  DIP (Δ)
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {FINGER_NAMES.map((finger) => {
                                const saved = tpl.anglesDeg[finger];
                                const d = ev?.angleDeltasDeg[finger];
                                return (
                                  <tr key={finger} className="text-[#CBD5E1]">
                                    <td className="px-2.5 py-1.5 font-sans text-xs font-medium">
                                      {FINGER_LABELS[finger]}
                                    </td>
                                    <td className="px-2 py-1.5 text-right">
                                      {fmtDeg(saved.mcpAngleDeg)}{' '}
                                      {ev && (
                                        <span className="text-[#8B95A5]">
                                          ({fmtDeltaDeg(d?.mcpDeltaDeg)})
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-2 py-1.5 text-right text-[#2EE6B8]">
                                      {fmtDeg(saved.pipOrIpAngleDeg)}{' '}
                                      {ev && (
                                        <span className="text-[#8B95A5]">
                                          ({fmtDeltaDeg(d?.pipOrIpDeltaDeg)})
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-right">
                                      {fmtDeg(saved.dipAngleDeg)}{' '}
                                      {ev && (
                                        <span className="text-[#8B95A5]">
                                          ({fmtDeltaDeg(d?.dipDeltaDeg)})
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Saved Pinch Distances vs Live Delta */}
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {DISTANCE_KEYS.map((key) => {
                            const saved = tpl.pinchDistances[key];
                            const delta = ev?.distanceDeltasNorm[key];
                            const overTol =
                              delta !== undefined &&
                              Math.abs(delta) > tpl.distanceToleranceNorm;
                            return (
                              <div
                                key={key}
                                className="flex items-center justify-between gap-2 rounded-md border border-white/6 bg-[#111620] px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="text-[#94A3B8]">
                                  {DISTANCE_LABELS[key]}
                                </span>
                                <span className="font-mono tabular-nums text-[#E2E8F0]">
                                  {fmtDist(saved)}{' '}
                                  {ev && (
                                    <span
                                      className={
                                        overTol
                                          ? 'text-[#FF7A59]'
                                          : 'text-[#2EE6B8]'
                                      }
                                    >
                                      ({fmtDeltaDist(delta)})
                                    </span>
                                  )}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
