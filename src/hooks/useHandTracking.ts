import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import {
  applyTrackHardwareZoom,
  mapCameraError,
  readTrackZoomCapabilities,
  startWebcamStream,
  stopWebcamStream,
  type CameraZoomCapabilities,
} from '../vision/cameraManager';
import {
  disposeHandLandmarker,
  initializeHandLandmarker,
} from '../vision/handLandmarkerService';
import { FrameThrottleController } from '../vision/dirtyRect';
import {
  clearLandmarkCanvas,
  OffloadedLandmarkRenderer,
} from '../vision/landmarkRenderer';
import type { TrackedHandState } from '../types/handFeatures';
import type {
  CameraStatus,
  ComputeDelegate,
  DetectedHandData,
  ModelLoadStatus,
  OverlayRenderOptions,
  VisionRuntimeMetrics,
} from '../types/vision';

const INITIAL_METRICS: VisionRuntimeMetrics = {
  processingFps: 0,
  inferenceTimeMs: 0,
  frameTimestampMs: 0,
  videoWidth: 0,
  videoHeight: 0,
  detectedHandCount: 0,
  hands: [],
};

const INITIAL_ZOOM: CameraZoomCapabilities = {
  supported: false,
  min: 1,
  max: 1,
  step: 0.1,
  current: 1,
};

const UI_THROTTLE_MS = 150;

export interface FrameProcessedPayload {
  hands: DetectedHandData[];
  timestampMs: number;
  processingFps: number;
  inferenceTimeMs: number;
  videoWidth: number;
  videoHeight: number;
  smoothLandmarks: boolean;
}

export interface UseHandTrackingOptions {
  onFrameProcessed?: (
    payload: FrameProcessedPayload
  ) => TrackedHandState[] | undefined;
  onCameraStopped?: () => void;
}

export interface UseHandTrackingReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  modelStatus: ModelLoadStatus;
  modelError: string | null;
  modelLoadDurationMs: number | null;
  computeDelegate: ComputeDelegate | null;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  zoomCapabilities: CameraZoomCapabilities;
  metrics: VisionRuntimeMetrics;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  setHardwareZoom: (zoomValue: number) => Promise<void>;
  retryModelLoad: () => Promise<void>;
  getLatestFrame: () => {
    hands: DetectedHandData[];
    trackedHands: TrackedHandState[];
    videoWidth: number;
    videoHeight: number;
  };
}

export function useHandTracking(
  renderOptions: OverlayRenderOptions,
  options?: UseHandTrackingOptions
): UseHandTrackingReturn {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const optionsRafIdRef = useRef<number | null>(null);
  const rendererRef = useRef<OffloadedLandmarkRenderer | null>(null);
  const throttleRef = useRef<FrameThrottleController | null>(null);
  if (!rendererRef.current) {
    rendererRef.current = new OffloadedLandmarkRenderer();
  }
  if (!throttleRef.current) {
    throttleRef.current = new FrameThrottleController({
      minIntervalMs: 1000 / 60,
      maxIntervalMs: 100,
      targetBudgetRatio: 0.65,
      emaAlpha: 0.25,
    });
  }

  const isTrackingRef = useRef<boolean>(false);
  const isStartingCameraRef = useRef<boolean>(false);
  const isInitializingModelRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  const lastVideoTimeRef = useRef<number>(-1);
  const lastTimestampMsRef = useRef<number>(0);
  const lastUiSyncMsRef = useRef<number>(0);
  const lastReportedHandCountRef = useRef<number>(0);
  const frameTimestampsRef = useRef<number[]>([]);
  const renderOptionsRef = useRef<OverlayRenderOptions>(renderOptions);
  const callbacksRef = useRef<UseHandTrackingOptions | undefined>(options);
  const lastHandsRef = useRef<DetectedHandData[]>([]);
  const lastTrackedHandsRef = useRef<TrackedHandState[] | undefined>(undefined);
  const lastDimensionsRef = useRef<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  callbacksRef.current = options;

  const [modelStatus, setModelStatus] =
    useState<ModelLoadStatus>('uninitialized');
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelLoadDurationMs, setModelLoadDurationMs] = useState<number | null>(
    null
  );
  const [computeDelegate, setComputeDelegate] =
    useState<ComputeDelegate | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [zoomCapabilities, setZoomCapabilities] =
    useState<CameraZoomCapabilities>(INITIAL_ZOOM);
  const [metrics, setMetrics] = useState<VisionRuntimeMetrics>(INITIAL_METRICS);

  // Coalesce overlay toggle redraws to at most one rAF tick.
  useEffect(() => {
    renderOptionsRef.current = renderOptions;
    if (
      !isTrackingRef.current ||
      !canvasRef.current ||
      lastDimensionsRef.current.width <= 0
    ) {
      return;
    }

    if (optionsRafIdRef.current !== null) {
      cancelAnimationFrame(optionsRafIdRef.current);
    }

    optionsRafIdRef.current = requestAnimationFrame(() => {
      optionsRafIdRef.current = null;
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;
      if (
        !canvas ||
        !renderer ||
        !isTrackingRef.current ||
        lastDimensionsRef.current.width <= 0
      ) {
        return;
      }
      renderer.render(
        canvas,
        lastDimensionsRef.current.width,
        lastDimensionsRef.current.height,
        lastHandsRef.current,
        renderOptionsRef.current,
        lastTrackedHandsRef.current
      );
    });
  }, [renderOptions]);

  const loadModel = useCallback(async () => {
    if (isInitializingModelRef.current || landmarkerRef.current) {
      return;
    }

    isInitializingModelRef.current = true;
    setModelStatus('loading');
    setModelError(null);

    try {
      const result = await initializeHandLandmarker();

      if (!isMountedRef.current) {
        disposeHandLandmarker(result.landmarker);
        return;
      }

      landmarkerRef.current = result.landmarker;
      setComputeDelegate(result.delegate);
      setModelLoadDurationMs(result.loadDurationMs);
      setModelStatus('ready');
    } catch (err) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load MediaPipe Hand Landmarker model.';
      setModelError(message);
      setModelStatus('error');
    } finally {
      isInitializingModelRef.current = false;
    }
  }, []);

  const stopLoop = useCallback(() => {
    isTrackingRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (optionsRafIdRef.current !== null) {
      cancelAnimationFrame(optionsRafIdRef.current);
      optionsRafIdRef.current = null;
    }
    throttleRef.current?.reset();
    frameTimestampsRef.current = [];
    lastVideoTimeRef.current = -1;
    lastHandsRef.current = [];
    lastTrackedHandsRef.current = undefined;
    lastReportedHandCountRef.current = 0;
  }, []);

  const stopCamera = useCallback(() => {
    stopLoop();
    stopWebcamStream(streamRef.current, videoRef.current);
    streamRef.current = null;
    isStartingCameraRef.current = false;

    if (canvasRef.current) {
      if (rendererRef.current) {
        rendererRef.current.clear(canvasRef.current);
      } else {
        clearLandmarkCanvas(canvasRef.current);
      }
    }

    callbacksRef.current?.onCameraStopped?.();

    if (isMountedRef.current) {
      setCameraStatus((prev) => (prev === 'idle' ? 'idle' : 'stopped'));
      setZoomCapabilities(INITIAL_ZOOM);
      setMetrics(INITIAL_METRICS);
    }
  }, [stopLoop]);

  const runDetectionLoop = useCallback((rafNowMs: number) => {
    if (!isTrackingRef.current || !isMountedRef.current) {
      return;
    }

    const isHidden =
      typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const throttle = throttleRef.current;

    if (isHidden) {
      throttle?.shouldProcess(rafNowMs, true);
      if (isTrackingRef.current) {
        rafIdRef.current = requestAnimationFrame(runDetectionLoop);
      }
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;

    if (
      video &&
      canvas &&
      landmarker &&
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.videoWidth > 0 &&
      video.videoHeight > 0 &&
      video.currentTime !== lastVideoTimeRef.current &&
      (!throttle || throttle.shouldProcess(rafNowMs, false))
    ) {
      lastVideoTimeRef.current = video.currentTime;

      const nowMs = performance.now();
      const frameTimestampMs =
        nowMs > lastTimestampMsRef.current
          ? nowMs
          : lastTimestampMsRef.current + 0.01;
      lastTimestampMsRef.current = frameTimestampMs;

      const inferStart = performance.now();
      const result = landmarker.detectForVideo(video, frameTimestampMs);
      const inferenceTimeMs = performance.now() - inferStart;

      const inferEnd = performance.now();
      frameTimestampsRef.current.push(inferEnd);
      const cutoff = inferEnd - 1000;
      while (
        frameTimestampsRef.current.length > 0 &&
        frameTimestampsRef.current[0] < cutoff
      ) {
        frameTimestampsRef.current.shift();
      }

      let processingFps = 0;
      if (frameTimestampsRef.current.length >= 2) {
        const spanMs =
          frameTimestampsRef.current[frameTimestampsRef.current.length - 1] -
          frameTimestampsRef.current[0];
        if (spanMs > 0) {
          processingFps =
            ((frameTimestampsRef.current.length - 1) / spanMs) * 1000;
        }
      } else if (frameTimestampsRef.current.length === 1) {
        processingFps = 1;
      }

      const hands: DetectedHandData[] = result.landmarks.map(
        (landmarks, index) => {
          const category = result.handedness?.[index]?.[0];
          const rawName = category?.categoryName ?? 'Unknown';
          const handedness =
            rawName === 'Left' || rawName === 'Right' ? rawName : 'Unknown';
          const confidence = category?.score ?? 0;
          const worldLandmarks = result.worldLandmarks?.[index] ?? [];

          return {
            handIndex: index,
            handedness,
            confidence,
            landmarks,
            worldLandmarks,
          };
        }
      );

      const trackedHands = callbacksRef.current?.onFrameProcessed?.({
        hands,
        timestampMs: frameTimestampMs,
        processingFps,
        inferenceTimeMs,
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        smoothLandmarks: renderOptionsRef.current.smoothLandmarks,
      });

      lastHandsRef.current = hands;
      lastTrackedHandsRef.current = trackedHands;
      lastDimensionsRef.current = {
        width: video.videoWidth,
        height: video.videoHeight,
      };

      const renderSubmitMs =
        rendererRef.current?.render(
          canvas,
          video.videoWidth,
          video.videoHeight,
          hands,
          renderOptionsRef.current,
          trackedHands
        ) ?? 0;

      // Feed total main-thread cost into adaptive rAF throttling to prevent drops.
      throttle?.recordFrameCost(inferenceTimeMs + renderSubmitMs);

      // Throttle React state updates for telemetry unless hand count changes.
      const handCountChanged =
        hands.length !== lastReportedHandCountRef.current;
      if (
        handCountChanged ||
        inferEnd - lastUiSyncMsRef.current >= UI_THROTTLE_MS
      ) {
        lastUiSyncMsRef.current = inferEnd;
        lastReportedHandCountRef.current = hands.length;
        setMetrics({
          processingFps,
          inferenceTimeMs,
          frameTimestampMs,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          detectedHandCount: hands.length,
          hands,
        });
      }
    }

    if (isTrackingRef.current) {
      rafIdRef.current = requestAnimationFrame(runDetectionLoop);
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (isStartingCameraRef.current || isTrackingRef.current) {
      return;
    }

    if (!landmarkerRef.current) {
      setCameraError(
        'Wait for the MediaPipe Hand Landmarker model to finish loading.'
      );
      return;
    }

    const video = videoRef.current;
    if (!video) {
      setCameraError('Video workspace element is not mounted.');
      return;
    }

    isStartingCameraRef.current = true;
    setCameraStatus('requesting');
    setCameraError(null);

    try {
      const { stream, width, height } = await startWebcamStream(
        video,
        streamRef.current
      );

      if (!isMountedRef.current) {
        stopWebcamStream(stream, null);
        return;
      }

      if (canvasRef.current && rendererRef.current) {
        rendererRef.current.attach(canvasRef.current);
      }

      streamRef.current = stream;
      lastDimensionsRef.current = { width, height };
      lastVideoTimeRef.current = -1;
      lastUiSyncMsRef.current = 0;
      lastReportedHandCountRef.current = 0;
      frameTimestampsRef.current = [];
      throttleRef.current?.reset();
      isTrackingRef.current = true;

      setZoomCapabilities(readTrackZoomCapabilities(stream));
      setCameraStatus('active');
      setMetrics({
        ...INITIAL_METRICS,
        videoWidth: width,
        videoHeight: height,
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (isMountedRef.current && isTrackingRef.current) {
            stopCamera();
            setCameraStatus('error');
            setCameraError(
              'The camera stream ended unexpectedly. Reconnect your webcam and click Start Camera.'
            );
          }
        };
      }

      rafIdRef.current = requestAnimationFrame(runDetectionLoop);
    } catch (err) {
      if (!isMountedRef.current) return;
      const mapped = mapCameraError(err);
      setCameraStatus(mapped.isPermissionDenied ? 'permission-denied' : 'error');
      setCameraError(mapped.message);
      setZoomCapabilities(INITIAL_ZOOM);
      stopWebcamStream(streamRef.current, videoRef.current);
      streamRef.current = null;
    } finally {
      isStartingCameraRef.current = false;
    }
  }, [runDetectionLoop, stopCamera]);

  const setHardwareZoom = useCallback(async (zoomValue: number) => {
    if (!streamRef.current) return;
    const updated = await applyTrackHardwareZoom(streamRef.current, zoomValue);
    if (updated !== null && isMountedRef.current) {
      setZoomCapabilities((prev) => ({ ...prev, current: updated }));
    }
  }, []);

  const retryModelLoad = useCallback(async () => {
    disposeHandLandmarker(landmarkerRef.current);
    landmarkerRef.current = null;
    await loadModel();
  }, [loadModel]);

  const getLatestFrame = useCallback(
    () => ({
      hands: lastHandsRef.current,
      trackedHands: lastTrackedHandsRef.current ?? [],
      videoWidth: lastDimensionsRef.current.width,
      videoHeight: lastDimensionsRef.current.height,
    }),
    []
  );

  useEffect(() => {
    isMountedRef.current = true;
    void loadModel();

    return () => {
      isMountedRef.current = false;
      stopLoop();
      rendererRef.current?.detach();
      stopWebcamStream(streamRef.current, videoRef.current);
      streamRef.current = null;
      disposeHandLandmarker(landmarkerRef.current);
      landmarkerRef.current = null;
    };
  }, [loadModel, stopLoop]);

  return {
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
  };
}
