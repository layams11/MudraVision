import { Camera, Square } from 'lucide-react';
import type { CameraStatus, ModelLoadStatus } from '../types/vision';

interface HeaderProps {
  modelStatus: ModelLoadStatus;
  cameraStatus: CameraStatus;
  onStartCamera: () => void;
  onStopCamera: () => void;
}

export function Header({
  modelStatus,
  cameraStatus,
  onStartCamera,
  onStopCamera,
}: HeaderProps) {
  const isCameraActive = cameraStatus === 'active';
  const isRequesting = cameraStatus === 'requesting';
  const canStart = modelStatus === 'ready' && !isRequesting && !isCameraActive;

  return (
    <header className="sticky top-0 z-30 border-b border-[#DED5C3] bg-[#F7F3EA]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#workspace"
          className="flex items-center gap-3 whitespace-nowrap shrink-0 text-[#1F171A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6B1D2F]"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#6B1D2F]"
          >
            <circle
              cx="12"
              cy="12"
              r="9.5"
              stroke="#B68D40"
              strokeWidth="1.2"
            />
            <path
              d="M12 4.5C13.8 7.5 14.5 10.2 12 13.5C9.5 10.2 10.2 7.5 12 4.5Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M12 13.5C15.2 11.4 17.8 11.5 19.2 13.8C16.4 15.6 14 15.4 12 13.5Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M12 13.5C8.8 11.4 6.2 11.5 4.8 13.8C7.6 15.6 10 15.4 12 13.5Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="17.2" r="1.2" fill="#B68D40" />
          </svg>
          <span className="font-display text-2xl font-semibold tracking-tight text-[#1F171A]">
            MudraVision
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#5C4E52]"
        >
          <a
            href="#workspace"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#6B1D2F] hover:underline hover:underline-offset-4"
          >
            Workspace
          </a>
          <a
            href="#gesture-lab"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#6B1D2F] hover:underline hover:underline-offset-4"
          >
            Gesture Lab
          </a>
          <a
            href="#inspector"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#6B1D2F] hover:underline hover:underline-offset-4"
          >
            Telemetry
          </a>
          <a
            href="#setup-guide"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#6B1D2F] hover:underline hover:underline-offset-4"
          >
            Setup Guide
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          {isCameraActive ? (
            <button
              type="button"
              onClick={onStopCamera}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#6B1D2F] bg-[#FBF9F4] px-4 py-2 text-sm font-medium text-[#6B1D2F] transition-colors duration-150 hover:bg-[#6B1D2F]/8 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1D2F]"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop Camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartCamera}
              disabled={!canStart}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6B1D2F] px-4 py-2 text-sm font-medium text-[#FBF9F4] transition-colors duration-150 hover:bg-[#4A1120] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6B1D2F]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>
                {isRequesting
                  ? 'Requesting...'
                  : modelStatus === 'loading'
                    ? 'Loading Model...'
                    : 'Start Camera'}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
