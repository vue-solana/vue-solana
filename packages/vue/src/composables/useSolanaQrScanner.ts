import { onUnmounted, ref, shallowRef } from "vue";
import { parseURL } from "@vue-solana/core/solana-pay";

interface BarcodeDetectorLike {
  detect: (
    source: HTMLVideoElement,
  ) => Promise<Array<{ rawValue?: string; raw?: string; value?: string }>>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

/**
 * A frame decoder used as the JavaScript fallback. It receives the centre
 * square of the video frame as RGBA bytes. Returning `null` (or `undefined`,
 * or an empty string) means "no code in this frame"; async decoders are
 * awaited, which suits WASM bindings. A decoder that throws, rejects, or takes
 * more than two seconds is treated the same way.
 */
export type SolanaQrDecoder = (
  imageData: Uint8ClampedArray,
  width: number,
  height: number,
) => string | null | undefined | Promise<string | null | undefined>;

export interface SolanaQrScannerOptions {
  /**
   * Custom decoder tried after the browser `BarcodeDetector` and before the
   * built-in `jsqr` decoder. It runs once per decode size, so a decoder that
   * cannot read a frame is called up to twice per scan. Pass
   * `useBuiltInDecoder: false` to replace `jsqr` entirely and avoid fetching
   * it. Pass `null` in a `start()` call to ignore a decoder set on
   * `useSolanaQrScanner()`.
   */
  decoder?: SolanaQrDecoder | null;
  /**
   * Whether to lazily load the built-in `jsqr` decoder on `start()`. Defaults
   * to `true`. Set to `false` when a custom `decoder` should replace it, or to
   * keep the scanner from ever fetching `jsqr`.
   */
  useBuiltInDecoder?: boolean;
}

export interface SolanaQrScannerStartOptions extends SolanaQrScannerOptions {
  video?: HTMLVideoElement;
  scanIntervalMs?: number;
}

/**
 * Sides, in pixels, the frame is scaled to for the JavaScript decoder, tried in
 * order until one decodes. Downscaling averages out camera sensor noise that
 * defeats jsQR's binarizer: on noisy, slightly blurred frames of a 61-module
 * payment code, 360px then 480px decoded 2.7x as many frames as a single
 * 720px pass, for about a third of the CPU time per frame.
 */
const DECODE_SIZES = [360, 480];

/**
 * A decoder that has not settled after this budget counts as "no code in this
 * frame". A hung WASM decoder would otherwise stall the chained-timeout scan
 * loop forever with `scanning` stuck on.
 */
const DECODER_TIMEOUT_MS = 2000;

/**
 * The browser's own detector, when it claims QR support. It is missing on iOS
 * and Firefox, and on some Android phones (seen on a Galaxy A50 in Chrome) it
 * exists, claims `qr_code`, and still never finds a code, so it is only ever a
 * fast path in front of the JavaScript decoder.
 */
async function createQrCodeDetector(): Promise<BarcodeDetectorLike | null> {
  const BarcodeDetectorCtor = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor })
    .BarcodeDetector;

  if (!BarcodeDetectorCtor) {
    return null;
  }

  try {
    const formats = await BarcodeDetectorCtor.getSupportedFormats?.();

    if (formats && !formats.includes("qr_code")) {
      return null;
    }

    return new BarcodeDetectorCtor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

/** Loaded on `start()`, so apps that never open the scanner never fetch it. */
async function loadQrDecoder(): Promise<SolanaQrDecoder | null> {
  try {
    const mod = await import("jsqr");
    const jsQR = (mod.default ?? mod) as unknown as typeof mod.default;

    if (typeof jsQR !== "function") {
      return null;
    }

    return (data, width, height) =>
      jsQR(data, width, height, { inversionAttempts: "dontInvert" })?.data || null;
  } catch {
    return null;
  }
}

/**
 * Some Android cameras open with a fixed or single-shot focus, so a code held
 * close to the lens stays blurred and no decoder can read it. Ask for
 * continuous autofocus where the track reports it; elsewhere this is a no-op.
 */
async function enableContinuousFocus(stream: MediaStream) {
  const [track] = stream.getVideoTracks?.() ?? [];
  const capabilities = track?.getCapabilities?.() as { focusMode?: string[] } | undefined;

  if (!track || !capabilities?.focusMode?.includes("continuous")) {
    return;
  }

  try {
    await track.applyConstraints({
      advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
    });
  } catch {
    // The stream still works with the camera's default focus.
  }
}

export function useSolanaQrScanner(defaults: SolanaQrScannerOptions = {}) {
  const scanning = ref(false);
  const result = shallowRef<string | null>(null);
  const parsed = shallowRef<unknown>(null);
  const error = ref<unknown>(null);

  let mediaStream: MediaStream | null = null;
  let videoElement: HTMLVideoElement | null = null;
  let scanTimer: ReturnType<typeof setTimeout> | null = null;
  let barcodeDetector: BarcodeDetectorLike | null = null;
  let frameDecoders: SolanaQrDecoder[] = [];
  let frameCanvas: HTMLCanvasElement | null = null;
  let stopped = false;
  // Bumped by `start()` and `stop()`, so a frame still decoding for an older
  // session can never deliver a result or reschedule the loop.
  let session = 0;

  function isSessionActive(currentSession: number) {
    return !stopped && session === currentSession;
  }

  function stopTracks() {
    if (mediaStream) {
      for (const track of mediaStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      mediaStream = null;
    }
  }

  function clearTimer() {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = null;
    }
  }

  async function scanFromText(text: string) {
    try {
      result.value = text;
      parsed.value = parseURL(text);
      error.value = null;
      return parsed.value;
    } catch (e) {
      error.value = e;
      throw e;
    }
  }

  async function detectWithBrowser(video: HTMLVideoElement): Promise<string | null> {
    if (!barcodeDetector) {
      return null;
    }

    try {
      const codes = await barcodeDetector.detect(video);
      return codes[0]?.rawValue || codes[0]?.raw || codes[0]?.value || null;
    } catch {
      return null;
    }
  }

  /**
   * Runs one decoder with a time budget and normalizes any failure (thrown,
   * rejected, or too slow) to "no result for this frame", so a misbehaving
   * custom decoder never stops the scan loop.
   */
  async function runDecoder(
    decoder: SolanaQrDecoder,
    imageData: Uint8ClampedArray,
    width: number,
    height: number,
  ): Promise<string | null> {
    let timer: ReturnType<typeof setTimeout> | null = null;

    try {
      // Catch a rejection even when the timeout wins the race, so a slow
      // decoder that later fails does not become an unhandled rejection.
      const decoded = Promise.resolve(decoder(imageData, width, height)).catch(() => null);
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), DECODER_TIMEOUT_MS);
      });

      return (await Promise.race([decoded, timeout])) || null;
    } catch {
      // Synchronous throw from the decoder.
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Decodes the centre square of the frame, which is what a square, cropped
   * preview shows, at each of `DECODE_SIZES` until one reads a code. Every
   * decoder sees the same bytes for a given size, so custom decoders add no
   * extra canvas work. The session is re-checked between sizes and decoders so
   * a stopped or restarted scanner stops decoding immediately.
   */
  async function decodeFrame(
    video: HTMLVideoElement,
    currentSession: number,
  ): Promise<string | null> {
    const side = Math.min(video.videoWidth, video.videoHeight);

    if (!frameDecoders.length || !side) {
      return null;
    }

    frameCanvas ??= document.createElement("canvas");

    for (const size of new Set(DECODE_SIZES.map((decodeSize) => Math.min(side, decodeSize)))) {
      if (!isSessionActive(currentSession)) {
        return null;
      }

      frameCanvas.width = size;
      frameCanvas.height = size;
      const context = frameCanvas.getContext("2d", { willReadFrequently: true });

      if (!context) {
        return null;
      }

      context.drawImage(
        video,
        (video.videoWidth - side) / 2,
        (video.videoHeight - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );

      const imageData = context.getImageData(0, 0, size, size).data;

      for (const decoder of frameDecoders) {
        if (!isSessionActive(currentSession)) {
          return null;
        }

        const text = await runDecoder(decoder, imageData, size, size);

        if (text) {
          return text;
        }
      }
    }

    return null;
  }

  /** Returns true once a valid Solana Pay URL was read. */
  async function scanFrame(currentSession: number): Promise<boolean> {
    // Detecting on a video without a decoded frame throws or finds nothing.
    if (!videoElement || videoElement.readyState < 2) {
      return false;
    }

    const text =
      (await detectWithBrowser(videoElement)) ?? (await decodeFrame(videoElement, currentSession));

    // A slow async detector or decoder can resolve after the user stopped or
    // restarted the scanner.
    if (!text || !isSessionActive(currentSession)) {
      return false;
    }

    try {
      await scanFromText(text);
      return true;
    } catch {
      // Not a Solana Pay URL: `scanFromText()` set `error`; keep scanning.
      return false;
    }
  }

  /**
   * Opens the camera and starts the scan loop. Calling it while already
   * scanning is a no-op, so call `stop()` first to change any option.
   */
  async function start(options: SolanaQrScannerStartOptions = {}) {
    if (typeof window === "undefined") {
      const err = new Error("Scanner can only run in the browser");
      error.value = err;
      throw err;
    }
    if (scanning.value) return;
    stopped = false;
    const currentSession = ++session;
    error.value = null;
    videoElement = options.video ?? null;
    const intervalMs = options.scanIntervalMs ?? 500;
    // `null` is an explicit "no custom decoder", overriding a composable default.
    const customDecoder = options.decoder === undefined ? defaults.decoder : options.decoder;
    const useBuiltInDecoder = options.useBuiltInDecoder ?? defaults.useBuiltInDecoder ?? true;

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error("Camera not available");
      }

      const [detector, builtInDecoder] = await Promise.all([
        createQrCodeDetector(),
        useBuiltInDecoder ? loadQrDecoder() : Promise.resolve(null),
      ]);
      barcodeDetector = detector;
      frameDecoders = [customDecoder, builtInDecoder].filter(
        (decoder): decoder is SolanaQrDecoder => typeof decoder === "function",
      );

      if (!barcodeDetector && !frameDecoders.length) {
        throw new Error("This browser cannot detect QR codes. Paste the payment URL instead.");
      }

      // The default 640x480 stream is too coarse for a dense payment QR code
      // held at arm's length.
      mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      await enableContinuousFocus(mediaStream);
      if (videoElement) {
        videoElement.srcObject = mediaStream;
        await videoElement.play().catch(() => {});
      }

      scanning.value = true;
      clearTimer();

      // Chained timeouts rather than an interval, so a slow decode never
      // overlaps the next one.
      const scheduleScan = () => {
        scanTimer = setTimeout(async () => {
          if (!isSessionActive(currentSession) || !scanning.value) return;

          if (await scanFrame(currentSession)) {
            // A stale frame must not stop the session that replaced it.
            if (isSessionActive(currentSession)) {
              stop();
            }
            return;
          }

          if (isSessionActive(currentSession) && scanning.value) {
            scheduleScan();
          }
        }, intervalMs);
      };
      scheduleScan();
    } catch (e) {
      error.value = e;
      stopTracks();
      clearTimer();
      scanning.value = false;
      throw e;
    }
  }

  function stop() {
    // Invalidate any frame still decoding for this session.
    session += 1;
    stopped = true;
    scanning.value = false;
    clearTimer();
    stopTracks();
    if (videoElement) {
      try {
        videoElement.srcObject = null;
      } catch {
        // ignore
      }
    }
  }

  function reset() {
    stop();
    result.value = null;
    parsed.value = null;
    error.value = null;
    barcodeDetector = null;
    frameDecoders = [];
    videoElement = null;
  }

  onUnmounted(() => {
    stop();
  });

  return { scanning, result, parsed, error, scanFromText, start, stop, reset };
}
