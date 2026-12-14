export function SetupTroubleshootingSection() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
          On-Device Architecture
        </p>
        <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
          Local Development Setup
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#9AA4B2]">
          MudraVision executes entirely on-device inside your browser using
          MediaPipe&apos;s WebAssembly runtime and WebGL2 GPU acceleration. No
          API key is required, and no camera frames are transmitted externally.
        </p>

        <pre className="mt-4 overflow-x-auto rounded-lg border border-white/10 bg-black/50 p-4 font-mono text-xs leading-relaxed text-[#4FFFB0]">
{`npm install
npm run dev
npm test
# Open http://localhost:3000 in Chrome, Edge, or Safari`}
        </pre>

        <dl className="mt-4 divide-y divide-white/10 border-t border-white/10 text-sm">
          <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
            <dt className="font-medium text-[#F3F5F8]">WASM Runtime</dt>
            <dd className="font-mono text-xs text-[#9AA4B2]">
              /mediapipe-wasm (bundled locally)
            </dd>
          </div>
          <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
            <dt className="font-medium text-[#F3F5F8]">Model Task Asset</dt>
            <dd className="font-mono text-xs text-[#9AA4B2]">
              hand_landmarker.task (float16)
            </dd>
          </div>
          <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
            <dt className="font-medium text-[#F3F5F8]">Running Mode</dt>
            <dd className="font-mono text-xs text-[#9AA4B2]">
              VIDEO · max 2 hands · 21 joints/hand
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
          Diagnostics Guide
        </p>
        <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
          Webcam &amp; Tracking Troubleshooting
        </h3>

        <div className="mt-4 divide-y divide-white/10 text-sm">
          <div className="pb-3.5">
            <h4 className="font-semibold text-[#F3F5F8]">
              Camera permission blocked or unavailable
            </h4>
            <p className="mt-1 leading-relaxed text-[#9AA4B2]">
              Browsers require <span className="font-mono text-xs">HTTPS</span>{' '}
              or <span className="font-mono text-xs">localhost</span> to access{' '}
              <span className="font-mono text-xs">getUserMedia</span>. If
              previously denied, allow Camera access in your browser site
              settings and retry.
            </p>
          </div>

          <div className="py-3.5">
            <h4 className="font-semibold text-[#F3F5F8]">
              Camera in use by another process
            </h4>
            <p className="mt-1 leading-relaxed text-[#9AA4B2]">
              Close other browser tabs or video conferencing apps holding the
              webcam handle, then click Start Camera again.
            </p>
          </div>

          <div className="py-3.5">
            <h4 className="font-semibold text-[#F3F5F8]">
              Model falls back to CPU delegate or low FPS
            </h4>
            <p className="mt-1 leading-relaxed text-[#9AA4B2]">
              When WebGL2 is unavailable, MudraVision falls back to the CPU
              delegate. Enable hardware acceleration in browser settings for
              30+ FPS inference.
            </p>
          </div>

          <div className="pt-3.5">
            <h4 className="font-semibold text-[#F3F5F8]">
              Landmark jitter during rapid postures
            </h4>
            <p className="mt-1 leading-relaxed text-[#9AA4B2]">
              Keep even front lighting, keep hands inside the frame, and tune
              the smoothing window or stabilization duration in Settings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
