export interface CameraStartResult {
  stream: MediaStream;
  width: number;
  height: number;
}

export interface CameraZoomCapabilities {
  supported: boolean;
  min: number;
  max: number;
  step: number;
  current: number;
}

export interface CameraErrorInfo {
  isPermissionDenied: boolean;
  message: string;
}

export function isCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function mapCameraError(error: unknown): CameraErrorInfo {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return {
          isPermissionDenied: true,
          message:
            'Camera permission was denied. Allow camera access in your browser site settings and retry.',
        };
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return {
          isPermissionDenied: false,
          message:
            'No webcam device was detected. Connect a camera and ensure it is enabled by your operating system.',
        };
      case 'NotReadableError':
      case 'TrackStartError':
        return {
          isPermissionDenied: false,
          message:
            'The webcam is currently locked by another application or browser tab. Close other video apps and retry.',
        };
      case 'OverconstrainedError':
        return {
          isPermissionDenied: false,
          message:
            'The requested video constraints are unsupported by this camera device.',
        };
      case 'SecurityError':
        return {
          isPermissionDenied: true,
          message:
            'Camera access requires a secure context (HTTPS or localhost).',
        };
      default:
        return {
          isPermissionDenied: false,
          message: error.message || 'Unable to start the webcam stream.',
        };
    }
  }

  if (error instanceof Error) {
    return {
      isPermissionDenied: false,
      message: error.message,
    };
  }

  return {
    isPermissionDenied: false,
    message: 'An unexpected error occurred while accessing the camera.',
  };
}

async function acquireStreamWithFallback(): Promise<MediaStream> {
  const attempts: MediaStreamConstraints[] = [
    {
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 60 },
      },
    },
    {
      audio: false,
      video: {
        facingMode: 'user',
      },
    },
    {
      audio: false,
      video: true,
    },
  ];

  let lastError: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' ||
          err.name === 'PermissionDeniedError' ||
          err.name === 'SecurityError' ||
          err.name === 'NotFoundError' ||
          err.name === 'DevicesNotFoundError' ||
          err.name === 'NotReadableError' ||
          err.name === 'TrackStartError')
      ) {
        throw err;
      }
    }
  }

  throw lastError;
}

export function readTrackZoomCapabilities(
  stream: MediaStream | null
): CameraZoomCapabilities {
  const unsupported: CameraZoomCapabilities = {
    supported: false,
    min: 1,
    max: 1,
    step: 0.1,
    current: 1,
  };
  if (!stream) return unsupported;

  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') {
    return unsupported;
  }

  const capabilities = track.getCapabilities() as MediaTrackCapabilities & {
    zoom?: { min?: number; max?: number; step?: number };
  };
  const zoomCap = capabilities.zoom;
  if (
    !zoomCap ||
    typeof zoomCap.min !== 'number' ||
    typeof zoomCap.max !== 'number' ||
    zoomCap.max <= zoomCap.min
  ) {
    return unsupported;
  }

  const settings = track.getSettings?.() as MediaTrackSettings & {
    zoom?: number;
  };
  const current =
    typeof settings?.zoom === 'number' && Number.isFinite(settings.zoom)
      ? settings.zoom
      : zoomCap.min;

  return {
    supported: true,
    min: zoomCap.min,
    max: zoomCap.max,
    step:
      typeof zoomCap.step === 'number' && zoomCap.step > 0
        ? zoomCap.step
        : 0.1,
    current,
  };
}

export async function applyTrackHardwareZoom(
  stream: MediaStream | null,
  zoomValue: number
): Promise<number | null> {
  if (!stream) return null;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.applyConstraints !== 'function') return null;

  const caps = readTrackZoomCapabilities(stream);
  if (!caps.supported) return null;

  const clamped = Math.min(caps.max, Math.max(caps.min, zoomValue));
  try {
    await track.applyConstraints({
      advanced: [{ zoom: clamped } as MediaTrackConstraintSet],
    });
  } catch {
    await track.applyConstraints({
      zoom: clamped,
    } as MediaTrackConstraints);
  }

  const updated = readTrackZoomCapabilities(stream);
  return updated.supported ? updated.current : clamped;
}

export async function startWebcamStream(
  videoElement: HTMLVideoElement,
  existingStream: MediaStream | null
): Promise<CameraStartResult> {
  if (!isCameraSupported()) {
    throw new Error(
      'navigator.mediaDevices.getUserMedia is unavailable in this browser or context (requires HTTPS or localhost).'
    );
  }

  stopWebcamStream(existingStream, videoElement);

  const stream = await acquireStreamWithFallback();

  videoElement.srcObject = stream;
  videoElement.playsInline = true;
  videoElement.muted = true;

  await new Promise<void>((resolve, reject) => {
    const onLoadedMetadata = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Failed to load webcam video metadata.'));
    };
    const cleanup = () => {
      videoElement.removeEventListener('loadedmetadata', onLoadedMetadata);
      videoElement.removeEventListener('error', onError);
    };

    if (videoElement.readyState >= 1 && videoElement.videoWidth > 0) {
      resolve();
      return;
    }

    videoElement.addEventListener('loadedmetadata', onLoadedMetadata);
    videoElement.addEventListener('error', onError);
  });

  await videoElement.play();

  return {
    stream,
    width: videoElement.videoWidth,
    height: videoElement.videoHeight,
  };
}

export function stopWebcamStream(
  stream: MediaStream | null,
  videoElement: HTMLVideoElement | null
): void {
  if (stream) {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }

  if (videoElement) {
    const attached = videoElement.srcObject;
    if (attached instanceof MediaStream) {
      for (const track of attached.getTracks()) {
        track.stop();
      }
    }
    videoElement.pause();
    videoElement.srcObject = null;
  }
}
