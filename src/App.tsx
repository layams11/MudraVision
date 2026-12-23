/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useState } from 'react';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { CustomMudraRecorderPanel } from './components/CustomMudraRecorderPanel';
import { DebugInspectorPanel } from './components/DebugInspectorPanel';
import { CalibrationPanel } from './components/GestureLab/CalibrationPanel';
import { GestureLabSection } from './components/GestureLab/GestureLabSection';
import { HudStage, type HudViewTab } from './components/HudStage';
import { MudraLibraryPanel } from './components/MudraLibraryPanel';
import { MudraPracticePanel } from './components/MudraPracticePanel';
import {
  MudraReferenceModal,
  type ReferenceCategoryFilter,
} from './components/MudraReferenceModal';
import { SetupTroubleshootingSection } from './components/SetupTroubleshootingSection';
import { useCustomMudras } from './hooks/useCustomMudras';
import { useGestureEngine } from './hooks/useGestureEngine';
import { useHandTracking } from './hooks/useHandTracking';
import { usePracticeAudio } from './hooks/usePracticeAudio';
import type { SupportedMudraId } from './mudras/asamyutaCatalog';
import type { OverlayRenderOptions } from './types/vision';

export default function App() {
  const [activeTab, setActiveTab] = useState<HudViewTab>('live');
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [referenceModalState, setReferenceModalState] = useState<{
    open: boolean;
    mudraId: string | null;
    filter: ReferenceCategoryFilter;
  }>({ open: false, mudraId: null, filter: 'all' });
  const [renderOptions, setRenderOptions] = useState<OverlayRenderOptions>({
    showLandmarks: true,
    showConnections: true,
    showIndices: false,
    showFingertipLabels: false,
    showFingerAngles: false,
    showPinchLines: true,
    smoothLandmarks: true,
    mirrorHorizontal: true,
    framingMode: 'fit',
    selectedLandmarkIndex: 8,
  });

  const gestureEngine = useGestureEngine();

  const {
    videoRef,
    canvasRef,
    modelStatus,
    modelError,
    modelLoadDurationMs,
    computeDelegate,
    cameraStatus,
    cameraError,
    zoomCapabilities,
    metrics,
    startCamera,
    stopCamera,
    setHardwareZoom,
    retryModelLoad,
    getLatestFrame,
  } = useHandTracking(renderOptions, {
    onFrameProcessed: gestureEngine.processFrame,
    onCameraStopped: gestureEngine.resetEngine,
  });

  const practiceAudio = usePracticeAudio(
    gestureEngine.practiceState,
    gestureEngine.activeHand,
    gestureEngine.config.stabilizationDurationMs,
    cameraStatus === 'active'
  );

  const customMudras = useCustomMudras(
    gestureEngine.trackedHands,
    gestureEngine.activeHand,
    gestureEngine.selectedHandId,
    getLatestFrame
  );

  const handleUpdateRenderOptions = useCallback(
    (patch: Partial<OverlayRenderOptions>) => {
      setRenderOptions((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleSelectLandmarkIndex = useCallback((index: number) => {
    setRenderOptions((prev) => ({ ...prev, selectedLandmarkIndex: index }));
  }, []);

  const handleSelectDockMudra = useCallback(
    (mudraId: SupportedMudraId) => {
      gestureEngine.setTargetPracticeMudra(mudraId);
    },
    [gestureEngine]
  );

  const handleOpenReference = useCallback(
    (mudraId: string | null = null, filter: ReferenceCategoryFilter = 'all') => {
      setReferenceModalState({ open: true, mudraId, filter });
    },
    []
  );

  const handleCloseReference = useCallback(() => {
    setReferenceModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const handlePracticeFromLibrary = useCallback(
    (mudraId: SupportedMudraId) => {
      gestureEngine.setTargetPracticeMudra(mudraId);
      setActiveTab('practice');
    },
    [gestureEngine]
  );

  let drawerContent = null;
  if (activeTab === 'practice') {
    drawerContent = (
      <MudraPracticePanel
        hand={gestureEngine.activeHand}
        config={gestureEngine.config}
        practiceState={gestureEngine.practiceState}
        audio={practiceAudio}
        onSelectTargetMudra={gestureEngine.setTargetPracticeMudra}
        onResetConfirmation={gestureEngine.resetPracticeConfirmation}
      />
    );
  } else if (activeTab === 'analytics') {
    drawerContent = (
      <AnalyticsPanel
        analytics={gestureEngine.analytics}
        isCameraActive={cameraStatus === 'active'}
        onReset={gestureEngine.resetAnalytics}
      />
    );
  } else if (activeTab === 'library') {
    drawerContent = (
      <MudraLibraryPanel
        activeMudraId={gestureEngine.activeHand?.stableMudraId ?? null}
        onPracticeMudra={handlePracticeFromLibrary}
        onOpenReference={handleOpenReference}
      />
    );
  } else if (activeTab === 'custom') {
    drawerContent = (
      <CustomMudraRecorderPanel
        activeHand={gestureEngine.activeHand}
        isCameraActive={cameraStatus === 'active'}
        customMudras={customMudras}
      />
    );
  } else if (activeTab === 'settings') {
    drawerContent = (
      <div className="space-y-6">
        <CalibrationPanel
          config={gestureEngine.config}
          configErrors={gestureEngine.configErrors}
          onUpdateConfig={gestureEngine.updateConfig}
          onResetDefaults={gestureEngine.resetConfigToDefaults}
          defaultExpanded
        />

        <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
          <button
            type="button"
            onClick={() => setShowDiagnostics((prev) => !prev)}
            aria-expanded={showDiagnostics}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.04] cursor-pointer"
          >
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#32F5C8]/85">
                Vision Telemetry &amp; Feature Inspector
              </p>
              <h3 className="mt-0.5 text-lg font-semibold text-[#F3F5F8]">
                Technical Diagnostics &amp; Landmark Coordinates
              </h3>
            </div>
            <span className="inline-flex min-h-[34px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-medium text-[#F3F5F8]">
              <span>{showDiagnostics ? 'Hide' : 'Show'}</span>
              {showDiagnostics ? (
                <ChevronUp className="h-4 w-4 text-[#32F5C8]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#32F5C8]" aria-hidden="true" />
              )}
            </span>
          </button>

          {showDiagnostics && (
            <div className="space-y-6 border-t border-white/10 p-5">
              <GestureLabSection
                isCameraActive={cameraStatus === 'active'}
                trackedHands={gestureEngine.trackedHands}
                activeHand={gestureEngine.activeHand}
                selectedHandId={gestureEngine.selectedHandId}
                onSelectHandId={gestureEngine.setSelectedHandId}
                events={gestureEngine.events}
                onClearEvents={gestureEngine.clearEvents}
                config={gestureEngine.config}
              />
              <DebugInspectorPanel
                modelStatus={modelStatus}
                modelError={modelError}
                modelLoadDurationMs={modelLoadDurationMs}
                computeDelegate={computeDelegate}
                cameraStatus={cameraStatus}
                cameraError={cameraError}
                metrics={metrics}
                selectedLandmarkIndex={renderOptions.selectedLandmarkIndex}
                onSelectLandmarkIndex={handleSelectLandmarkIndex}
              />
              <SetupTroubleshootingSection />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <HudStage
        videoRef={videoRef}
        canvasRef={canvasRef}
        modelStatus={modelStatus}
        modelError={modelError}
        computeDelegate={computeDelegate}
        cameraStatus={cameraStatus}
        cameraError={cameraError}
        zoomCapabilities={zoomCapabilities}
        metrics={metrics}
        renderOptions={renderOptions}
        trackedHands={gestureEngine.trackedHands}
        activeHand={gestureEngine.activeHand}
        selectedHandId={gestureEngine.selectedHandId}
        onSelectHandId={gestureEngine.setSelectedHandId}
        practiceState={gestureEngine.practiceState}
        config={gestureEngine.config}
        onUpdateConfig={gestureEngine.updateConfig}
        onResetConfig={gestureEngine.resetConfigToDefaults}
        activeTab={activeTab}
        showDebugPanel={showDebugPanel}
        onToggleDebugPanel={() => setShowDebugPanel((prev) => !prev)}
        onChangeTab={setActiveTab}
        onUpdateRenderOptions={handleUpdateRenderOptions}
        onChangeHardwareZoom={(z) => void setHardwareZoom(z)}
        onSelectDockMudra={handleSelectDockMudra}
        onStartCamera={startCamera}
        onStopCamera={stopCamera}
        onRetryModelLoad={retryModelLoad}
        onOpenReferenceGallery={() => handleOpenReference(null, 'all')}
        audioBadge={
          practiceAudio.isAnyAudioActive
            ? {
                label: practiceAudio.metronomeEnabled
                  ? `${practiceAudio.bpm} BPM`
                  : practiceAudio.currentSvara !== '—'
                    ? `Tone · ${practiceAudio.currentSvara}`
                    : 'Tone On',
                isSamam:
                  practiceAudio.metronomeEnabled &&
                  practiceAudio.currentBeat === 0,
                onMute: practiceAudio.muteAll,
              }
            : null
        }
        customMatchesByHandId={customMudras.bestMatchesByHandId}
        getLatestFrame={getLatestFrame}
        drawerContent={drawerContent}
      />

      {referenceModalState.open && (
        <MudraReferenceModal
          initialMudraId={referenceModalState.mudraId}
          initialFilter={referenceModalState.filter}
          onClose={handleCloseReference}
          onPracticeMudra={handlePracticeFromLibrary}
        />
      )}
    </>
  );
}
