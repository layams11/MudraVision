import { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { GestureEngineConfig } from '../../types/handFeatures';

interface CalibrationPanelProps {
  config: GestureEngineConfig;
  configErrors: string[];
  onUpdateConfig: (patch: Partial<GestureEngineConfig>) => {
    valid: boolean;
    errors: string[];
  };
  onResetDefaults: () => void;
  defaultExpanded?: boolean;
}

interface SliderControlProps {
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  decimals?: number;
  onChange: (next: number) => void;
}

function SliderControl({
  label,
  description,
  value,
  min,
  max,
  step,
  unit,
  decimals = 0,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label className="text-xs font-semibold text-[#F3F5F8]">{label}</label>
        <span className="font-mono text-xs font-semibold tabular-nums text-[#4FFFB0]">
          {value.toFixed(decimals)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#4FFFB0] cursor-pointer"
      />
      <p className="text-[11px] text-[#9AA4B2]">{description}</p>
    </div>
  );
}

export function CalibrationPanel({
  config,
  configErrors,
  onUpdateConfig,
  onResetDefaults,
  defaultExpanded = true,
}: CalibrationPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-white/[0.04] cursor-pointer"
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Developer Calibration · Saved Locally
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Engine Thresholds &amp; Temporal Parameters
          </h3>
        </div>

        <span className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#F3F5F8] whitespace-nowrap shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-[#4FFFB0]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#4FFFB0]" aria-hidden="true" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-white/10 p-5">
          {configErrors.length > 0 && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#FF8E6E]/40 bg-[#FF8E6E]/10 px-4 py-3 text-xs text-[#FFD6C9]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8E6E]" aria-hidden="true" />
              <div className="space-y-1">
                {configErrors.map((err) => (
                  <p key={err}>{err}</p>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <SliderControl
              label="Finger Extension Threshold"
              description="Composite joint angle required to enter Extended state."
              value={config.fingerExtensionThresholdDeg}
              min={125}
              max={175}
              step={1}
              unit="deg"
              onChange={(v) =>
                onUpdateConfig({ fingerExtensionThresholdDeg: v })
              }
            />

            <SliderControl
              label="Finger Curl Threshold"
              description="Composite joint angle below which a finger is classified Curled."
              value={config.fingerCurlThresholdDeg}
              min={60}
              max={140}
              step={1}
              unit="deg"
              onChange={(v) => onUpdateConfig({ fingerCurlThresholdDeg: v })}
            />

            <SliderControl
              label="Pinch Activation Distance"
              description="Normalized tip distance below which pinch engages."
              value={config.pinchActivateDistance}
              min={0.15}
              max={0.75}
              step={0.01}
              unit="norm"
              decimals={2}
              onChange={(v) => onUpdateConfig({ pinchActivateDistance: v })}
            />

            <SliderControl
              label="Pinch Release Distance"
              description="Normalized distance above which an active pinch releases."
              value={config.pinchReleaseDistance}
              min={0.22}
              max={0.95}
              step={0.01}
              unit="norm"
              decimals={2}
              onChange={(v) => onUpdateConfig({ pinchReleaseDistance: v })}
            />

            <SliderControl
              label="Gesture Stabilization Duration"
              description="Minimum hold time before a candidate gesture becomes stable."
              value={config.stabilizationDurationMs}
              min={60}
              max={1000}
              step={20}
              unit="ms"
              onChange={(v) => onUpdateConfig({ stabilizationDurationMs: v })}
            />

            <SliderControl
              label="Prediction Smoothing Window"
              description="Rolling timestamp window for majority gesture smoothing."
              value={config.smoothingWindowMs}
              min={80}
              max={1000}
              step={20}
              unit="ms"
              onChange={(v) => onUpdateConfig({ smoothingWindowMs: v })}
            />

            <SliderControl
              label="Movement Sensitivity"
              description="Normalized speed threshold separating Stationary from Moving."
              value={config.movementSensitivity}
              min={0.03}
              max={0.8}
              step={0.01}
              unit="norm/s"
              decimals={2}
              onChange={(v) => onUpdateConfig({ movementSensitivity: v })}
            />

            <SliderControl
              label="Mudra Match Threshold"
              description="Minimum rule-fit score required before accepting a mudra candidate."
              value={config.mudraMatchThreshold}
              min={0.45}
              max={0.92}
              step={0.02}
              unit="score"
              decimals={2}
              onChange={(v) => onUpdateConfig({ mudraMatchThreshold: v })}
            />

            <SliderControl
              label="Ambiguity Margin"
              description="Minimum score gap between top-1 and top-2 mudras to avoid blends."
              value={config.mudraAmbiguityMargin}
              min={0}
              max={0.25}
              step={0.01}
              unit="gap"
              decimals={2}
              onChange={(v) => onUpdateConfig({ mudraAmbiguityMargin: v })}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <p className="text-xs text-[#9AA4B2]">
              Valid threshold relationships are enforced automatically and saved
              to browser localStorage.
            </p>

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-[#F3F5F8] transition-colors hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#4FFFB0]" aria-hidden="true" />
              <span>Reset to Defaults</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
