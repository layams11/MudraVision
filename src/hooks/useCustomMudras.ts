import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCustomMudraTemplate,
  evaluateCustomMudraTemplates,
  exportCustomTemplatesJson,
  extractTemplateSignature,
  loadCustomMudraTemplates,
  MAX_CUSTOM_TEMPLATES,
  parseImportedCustomTemplatesJson,
  saveCustomMudraTemplates,
  type CustomMudraEvaluation,
  type CustomMudraSignature,
  type CustomMudraTemplate,
  type CustomMudraTemplateInput,
} from '../mudras/customMudraTemplates';
import type { TrackedHandState } from '../types/handFeatures';

export interface BurstCaptureState {
  active: boolean;
  collected: number;
  target: number;
  input: CustomMudraTemplateInput | null;
}

export interface CustomMudraActionResult {
  ok: boolean;
  message: string;
}

export interface UseCustomMudrasReturn {
  templates: CustomMudraTemplate[];
  enabledCount: number;
  burstCapture: BurstCaptureState;
  activeEvaluations: CustomMudraEvaluation[];
  bestActiveMatch: CustomMudraEvaluation | null;
  bestMatchesByHandId: Record<string, CustomMudraEvaluation>;
  captureInstant: (
    input: CustomMudraTemplateInput,
    hand: TrackedHandState | null
  ) => CustomMudraActionResult;
  startBurstCapture: (
    input: CustomMudraTemplateInput,
    targetSamples?: number
  ) => CustomMudraActionResult;
  cancelBurstCapture: () => void;
  recaptureTemplate: (
    templateId: string,
    hand: TrackedHandState | null
  ) => CustomMudraActionResult;
  updateTemplate: (
    templateId: string,
    patch: Partial<
      Pick<
        CustomMudraTemplate,
        | 'name'
        | 'sanskrit'
        | 'description'
        | 'handednessHint'
        | 'angleToleranceDeg'
        | 'distanceToleranceNorm'
        | 'matchThreshold'
        | 'enabled'
      >
    >
  ) => void;
  toggleTemplateEnabled: (templateId: string) => void;
  deleteTemplate: (templateId: string) => void;
  clearAllTemplates: () => void;
  exportTemplatesJson: () => string;
  importTemplatesJson: (rawJson: string) => CustomMudraActionResult;
}

const BURST_SAMPLE_INTERVAL_MS = 65;

export function useCustomMudras(
  trackedHands: TrackedHandState[],
  activeHand: TrackedHandState | null,
  selectedHandId: string | null,
  getLatestFrame: () => {
    trackedHands: TrackedHandState[];
  }
): UseCustomMudrasReturn {
  const [templates, setTemplates] = useState<CustomMudraTemplate[]>(() =>
    loadCustomMudraTemplates()
  );
  const [burstCapture, setBurstCapture] = useState<BurstCaptureState>({
    active: false,
    collected: 0,
    target: 12,
    input: null,
  });

  const burstTimerRef = useRef<number | null>(null);
  const burstSamplesRef = useRef<CustomMudraSignature[]>([]);
  const burstInputRef = useRef<CustomMudraTemplateInput | null>(null);
  const burstTargetRef = useRef<number>(12);
  const selectedHandIdRef = useRef<string | null>(selectedHandId);
  selectedHandIdRef.current = selectedHandId;

  const getLatestFrameRef = useRef(getLatestFrame);
  getLatestFrameRef.current = getLatestFrame;

  // Persist to localStorage on change
  useEffect(() => {
    saveCustomMudraTemplates(templates);
  }, [templates]);

  const stopBurstTimer = useCallback(() => {
    if (burstTimerRef.current !== null) {
      window.clearInterval(burstTimerRef.current);
      burstTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopBurstTimer();
  }, [stopBurstTimer]);

  const commitTemplate = useCallback(
    (
      input: CustomMudraTemplateInput,
      samples: CustomMudraSignature[],
      existingId?: string
    ): CustomMudraActionResult => {
      const built = buildCustomMudraTemplate(input, samples, existingId);
      if (!built.ok) {
        return { ok: false, message: built.error };
      }

      setTemplates((prev) => {
        if (existingId) {
          return prev.map((t) =>
            t.id === existingId
              ? { ...built.template, enabled: t.enabled }
              : t
          );
        }
        return [built.template, ...prev].slice(0, MAX_CUSTOM_TEMPLATES);
      });

      const sampleNote =
        samples.length > 1
          ? `averaged from ${samples.length} frames (±${built.template.sampleVariance.avgAngleSpreadDeg.toFixed(1)}°)`
          : 'single-frame snapshot';
      return {
        ok: true,
        message: `${existingId ? 'Updated' : 'Saved'} "${built.template.name}" (${sampleNote}).`,
      };
    },
    []
  );

  const captureInstant = useCallback(
    (
      input: CustomMudraTemplateInput,
      hand: TrackedHandState | null
    ): CustomMudraActionResult => {
      if (!input.name.trim()) {
        return { ok: false, message: 'Enter a name for this custom mudra.' };
      }
      if (!hand) {
        return {
          ok: false,
          message: 'No hand detected. Start the camera and show your hand.',
        };
      }
      const sig = extractTemplateSignature(hand.features);
      if (!sig) {
        return {
          ok: false,
          message: 'Current hand landmarks are incomplete. Hold steady and retry.',
        };
      }
      if (templates.length >= MAX_CUSTOM_TEMPLATES) {
        return {
          ok: false,
          message: `Limit of ${MAX_CUSTOM_TEMPLATES} custom templates reached.`,
        };
      }
      return commitTemplate(input, [sig]);
    },
    [commitTemplate, templates.length]
  );

  const cancelBurstCapture = useCallback(() => {
    stopBurstTimer();
    burstSamplesRef.current = [];
    burstInputRef.current = null;
    setBurstCapture({ active: false, collected: 0, target: 12, input: null });
  }, [stopBurstTimer]);

  const startBurstCapture = useCallback(
    (
      input: CustomMudraTemplateInput,
      targetSamples = 12
    ): CustomMudraActionResult => {
      if (!input.name.trim()) {
        return { ok: false, message: 'Enter a name for this custom mudra.' };
      }
      if (templates.length >= MAX_CUSTOM_TEMPLATES) {
        return {
          ok: false,
          message: `Limit of ${MAX_CUSTOM_TEMPLATES} custom templates reached.`,
        };
      }

      stopBurstTimer();
      const target = Math.min(24, Math.max(4, Math.round(targetSamples)));
      burstSamplesRef.current = [];
      burstInputRef.current = input;
      burstTargetRef.current = target;
      setBurstCapture({ active: true, collected: 0, target, input });

      burstTimerRef.current = window.setInterval(() => {
        const latest = getLatestFrameRef.current();
        const hands = latest.trackedHands;
        const picked =
          hands.find((h) => h.handId === selectedHandIdRef.current) ??
          hands[0] ??
          null;
        if (!picked) return;

        const sig = extractTemplateSignature(picked.features);
        if (!sig) return;

        burstSamplesRef.current.push(sig);
        const collected = burstSamplesRef.current.length;

        if (collected >= burstTargetRef.current) {
          const finalInput = burstInputRef.current;
          const finalSamples = [...burstSamplesRef.current];
          stopBurstTimer();
          burstSamplesRef.current = [];
          burstInputRef.current = null;
          setBurstCapture({
            active: false,
            collected: 0,
            target,
            input: null,
          });
          if (finalInput) {
            commitTemplate(finalInput, finalSamples);
          }
        } else {
          setBurstCapture((prev) =>
            prev.collected === collected ? prev : { ...prev, collected }
          );
        }
      }, BURST_SAMPLE_INTERVAL_MS);

      return {
        ok: true,
        message: `Recording ${target} frames — hold your mudra steady.`,
      };
    },
    [commitTemplate, stopBurstTimer, templates.length]
  );

  const recaptureTemplate = useCallback(
    (
      templateId: string,
      hand: TrackedHandState | null
    ): CustomMudraActionResult => {
      const existing = templates.find((t) => t.id === templateId);
      if (!existing) {
        return { ok: false, message: 'Template not found.' };
      }
      if (!hand) {
        return {
          ok: false,
          message: 'No hand detected. Show the posture in frame to recapture.',
        };
      }
      const sig = extractTemplateSignature(hand.features);
      if (!sig) {
        return {
          ok: false,
          message: 'Current hand landmarks are invalid. Hold steady and retry.',
        };
      }
      return commitTemplate(
        {
          name: existing.name,
          sanskrit: existing.sanskrit,
          description: existing.description,
          handednessHint: existing.handednessHint,
          angleToleranceDeg: existing.angleToleranceDeg,
          distanceToleranceNorm: existing.distanceToleranceNorm,
          matchThreshold: existing.matchThreshold,
        },
        [sig],
        existing.id
      );
    },
    [commitTemplate, templates]
  );

  const updateTemplate = useCallback(
    (
      templateId: string,
      patch: Partial<
        Pick<
          CustomMudraTemplate,
          | 'name'
          | 'sanskrit'
          | 'description'
          | 'handednessHint'
          | 'angleToleranceDeg'
          | 'distanceToleranceNorm'
          | 'matchThreshold'
          | 'enabled'
        >
      >
    ) => {
      setTemplates((prev) =>
        prev.map((t) => (t.id === templateId ? { ...t, ...patch } : t))
      );
    },
    []
  );

  const toggleTemplateEnabled = useCallback((templateId: string) => {
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === templateId ? { ...t, enabled: !t.enabled } : t
      )
    );
  }, []);

  const deleteTemplate = useCallback((templateId: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
  }, []);

  const clearAllTemplates = useCallback(() => {
    setTemplates([]);
  }, []);

  const exportJson = useCallback(
    () => exportCustomTemplatesJson(templates),
    [templates]
  );

  const importJson = useCallback(
    (rawJson: string): CustomMudraActionResult => {
      const parsed = parseImportedCustomTemplatesJson(rawJson);
      if (!parsed.ok) {
        return { ok: false, message: parsed.error };
      }

      let importedCount = 0;
      setTemplates((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const merged = [...prev];
        for (const tpl of parsed.templates) {
          if (merged.length >= MAX_CUSTOM_TEMPLATES) break;
          let id = tpl.id;
          while (existingIds.has(id)) {
            id = `${tpl.id}-${Math.random().toString(36).slice(2, 5)}`;
          }
          existingIds.add(id);
          merged.push({ ...tpl, id });
          importedCount += 1;
        }
        return merged;
      });

      return {
        ok: true,
        message:
          importedCount > 0
            ? `Imported ${importedCount} custom template${importedCount === 1 ? '' : 's'}.`
            : `Template limit (${MAX_CUSTOM_TEMPLATES}) reached; none added.`,
      };
    },
    []
  );

  const enabledCount = useMemo(
    () => templates.filter((t) => t.enabled).length,
    [templates]
  );

  const { evaluations: activeEvaluations, bestMatch: bestActiveMatch } = useMemo(
    () =>
      evaluateCustomMudraTemplates(
        templates,
        activeHand?.features ?? null,
        activeHand?.handedness ?? 'Unknown'
      ),
    [templates, activeHand]
  );

  const bestMatchesByHandId = useMemo(() => {
    const out: Record<string, CustomMudraEvaluation> = {};
    if (enabledCount === 0 || trackedHands.length === 0) return out;
    for (const hand of trackedHands) {
      const res = evaluateCustomMudraTemplates(
        templates,
        hand.features,
        hand.handedness
      );
      if (res.bestMatch) {
        out[hand.handId] = res.bestMatch;
      }
    }
    return out;
  }, [enabledCount, templates, trackedHands]);

  return {
    templates,
    enabledCount,
    burstCapture,
    activeEvaluations,
    bestActiveMatch,
    bestMatchesByHandId,
    captureInstant,
    startBurstCapture,
    cancelBurstCapture,
    recaptureTemplate,
    updateTemplate,
    toggleTemplateEnabled,
    deleteTemplate,
    clearAllTemplates,
    exportTemplatesJson: exportJson,
    importTemplatesJson: importJson,
  };
}
