import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSolanaQrScanner } from "./useSolanaQrScanner";

const decoder = vi.hoisted(() => ({
  available: true,
  value: null as string | null,
  jsQR: vi.fn(),
  loads: 0,
}));

vi.mock("jsqr", () => {
  decoder.loads += 1;

  return {
    get default() {
      return decoder.available ? decoder.jsQR : undefined;
    },
  };
});

vi.mock("@vue-solana/core/solana-pay", () => ({
  parseURL: vi.fn((s: string) => {
    if (s.includes("invalid")) throw new Error("invalid");
    return { recipient: "addr" };
  }),
}));

describe("useSolanaQrScanner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("initializes with default state", () => {
    const { scanning, result, parsed } = useSolanaQrScanner();
    expect(scanning.value).toBe(false);
    expect(result.value).toBeNull();
    expect(parsed.value).toBeNull();
  });

  it("scans from text", async () => {
    const { scanFromText, result, parsed } = useSolanaQrScanner();
    const res = await scanFromText("solana:addr");
    expect(result.value).toBe("solana:addr");
    expect(parsed.value).toEqual({ recipient: "addr" });
    expect(res).toEqual({ recipient: "addr" });
  });

  it("resets state", () => {
    const { reset, result, parsed, scanning } = useSolanaQrScanner();
    result.value = "test";
    parsed.value = {};
    scanning.value = true;
    reset();
    expect(result.value).toBeNull();
    expect(parsed.value).toBeNull();
    expect(scanning.value).toBe(false);
  });
});

describe("useSolanaQrScanner camera path", () => {
  const track = { stop: vi.fn() };
  const getUserMedia = vi.fn();
  const video = {
    readyState: 4,
    videoWidth: 1280,
    videoHeight: 720,
    srcObject: null as unknown,
    play: vi.fn(),
  };
  const drawImage = vi.fn();
  let detected: Array<{ rawValue: string }>;
  let supportedFormats: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    detected = [];
    supportedFormats = ["qr_code"];
    decoder.available = true;
    decoder.value = null;
    decoder.jsQR.mockImplementation(() => (decoder.value ? { data: decoder.value } : null));
    getUserMedia.mockResolvedValue({ getTracks: () => [track] });
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
      tag === "canvas"
        ? ({
            getContext: () => ({
              drawImage,
              getImageData: (_x: number, _y: number, width: number, height: number) => ({
                data: new Uint8ClampedArray(width * height * 4),
              }),
            }),
          } as unknown as HTMLCanvasElement)
        : createElement(tag),
    );
    video.play.mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal(
      "BarcodeDetector",
      class {
        static getSupportedFormats = async () => supportedFormats;
        detect = async () => detected;
      },
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function startScanner() {
    const scanner = useSolanaQrScanner();
    const started = scanner.start({ video: video as unknown as HTMLVideoElement });
    return { scanner, started };
  }

  it("stops the camera once a payment URL is read", async () => {
    const { scanner, started } = startScanner();
    await started;
    expect(scanner.scanning.value).toBe(true);

    await vi.advanceTimersByTimeAsync(500);
    expect(scanner.parsed.value).toBeNull();

    detected = [{ rawValue: "solana:addr" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
    expect(track.stop).toHaveBeenCalled();
  });

  it("reports a QR code that is not a payment URL and keeps scanning", async () => {
    const { scanner, started } = startScanner();
    await started;

    detected = [{ rawValue: "https://invalid.example" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.error.value).toBeInstanceOf(Error);
    expect(scanner.scanning.value).toBe(true);

    detected = [{ rawValue: "solana:addr" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.error.value).toBeNull();
    expect(scanner.scanning.value).toBe(false);
  });

  it("asks for a camera resolution that can read dense codes", async () => {
    await startScanner().started;

    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  });

  it("asks for continuous autofocus when the camera supports it", async () => {
    const applyConstraints = vi.fn().mockResolvedValue(undefined);
    const videoTrack = {
      stop: vi.fn(),
      getCapabilities: () => ({ focusMode: ["manual", "single-shot", "continuous"] }),
      applyConstraints,
    };
    getUserMedia.mockResolvedValue({
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    });

    await startScanner().started;

    expect(applyConstraints).toHaveBeenCalledWith({ advanced: [{ focusMode: "continuous" }] });
  });

  it("keeps scanning when the camera rejects the focus constraint", async () => {
    const videoTrack = {
      stop: vi.fn(),
      getCapabilities: () => ({ focusMode: ["continuous"] }),
      applyConstraints: vi.fn().mockRejectedValue(new Error("OverconstrainedError")),
    };
    getUserMedia.mockResolvedValue({
      getTracks: () => [videoTrack],
      getVideoTracks: () => [videoTrack],
    });

    const { scanner, started } = startScanner();
    await started;

    expect(scanner.error.value).toBeNull();
    expect(scanner.scanning.value).toBe(true);
  });

  it("decodes the frame itself when the browser detector finds nothing", async () => {
    const { scanner, started } = startScanner();
    await started;

    decoder.value = "solana:addr";
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
    // The centre square of the 1280x720 frame, scaled down to 360 px a side.
    expect(drawImage).toHaveBeenCalledWith(video, 280, 0, 720, 720, 0, 0, 360, 360);
    expect(decoder.jsQR).toHaveBeenCalledWith(expect.any(Uint8ClampedArray), 360, 360, {
      inversionAttempts: "dontInvert",
    });
  });

  it("retries the frame at a larger size before waiting for the next one", async () => {
    const { scanner, started } = startScanner();
    await started;

    decoder.jsQR.mockImplementation((_data: Uint8ClampedArray, width: number) =>
      width === 480 ? { data: "solana:addr" } : null,
    );
    await vi.advanceTimersByTimeAsync(500);

    expect(decoder.jsQR.mock.calls.map(([, width]) => width)).toEqual([360, 480]);
    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it.each([
    ["has no BarcodeDetector", () => vi.stubGlobal("BarcodeDetector", undefined)],
    ["cannot detect QR codes", () => (supportedFormats = ["ean_13"])],
  ])("scans with the JavaScript decoder when the browser %s", async (_, setup) => {
    setup();
    const { scanner, started } = startScanner();
    await started;

    decoder.value = "solana:addr";
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it("uses a custom decoder when the browser detector finds nothing", async () => {
    const custom = vi.fn(() => "solana:addr");
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(custom).toHaveBeenCalledWith(expect.any(Uint8ClampedArray), 360, 360);
    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
  });

  it("awaits async custom decoders", async () => {
    const custom = vi.fn(async () => "solana:addr");
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it("keeps scanning when a custom decoder rejects", async () => {
    const custom = vi.fn().mockRejectedValue(new Error("decoder failed"));
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.error.value).toBeNull();
    expect(scanner.scanning.value).toBe(true);

    detected = [{ rawValue: "solana:addr" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
  });

  it("reports a non-payment code from a custom decoder and keeps scanning", async () => {
    const custom = vi.fn(() => "https://invalid.example");
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.error.value).toBeInstanceOf(Error);
    expect(scanner.scanning.value).toBe(true);
  });

  it("tries the built-in decoder after a custom decoder returns nothing", async () => {
    const custom = vi.fn(() => null);
    const scanner = useSolanaQrScanner();

    await scanner.start({ video: video as unknown as HTMLVideoElement, decoder: custom });
    await vi.advanceTimersByTimeAsync(500);

    expect(custom).toHaveBeenCalled();
    expect(decoder.jsQR).toHaveBeenCalled();
  });

  it("uses decoder defaults from useSolanaQrScanner and lets start() override them", async () => {
    const composableDecoder = vi.fn(() => "solana:composable");
    const startDecoder = vi.fn(() => "solana:addr");
    const scanner = useSolanaQrScanner({
      decoder: composableDecoder,
      useBuiltInDecoder: false,
    });

    await scanner.start({ video: video as unknown as HTMLVideoElement, decoder: startDecoder });
    await vi.advanceTimersByTimeAsync(500);

    expect(startDecoder).toHaveBeenCalled();
    expect(composableDecoder).not.toHaveBeenCalled();
    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it("discards a decoder result that resolves after a restart", async () => {
    let resolveSlow: (value: string | null) => void = () => {};
    const slow = new Promise<string | null>((resolve) => {
      resolveSlow = resolve;
    });
    const scanner = useSolanaQrScanner({ useBuiltInDecoder: false });

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: () => slow,
    });
    await vi.advanceTimersByTimeAsync(500);

    scanner.stop();
    await scanner.start({ video: video as unknown as HTMLVideoElement });

    resolveSlow("solana:stale");
    await vi.advanceTimersByTimeAsync(0);

    // The stale frame neither reports a result nor stops the new session.
    expect(scanner.result.value).toBeNull();
    expect(scanner.scanning.value).toBe(true);

    detected = [{ rawValue: "solana:addr" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
  });

  it("keeps scanning when a custom decoder never settles", async () => {
    const custom = vi.fn(() => new Promise<string | null>(() => {}));
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.scanning.value).toBe(true);
    expect(scanner.error.value).toBeNull();

    // The 2s decoder budget elapses for each decode size (360 then 480), so
    // the frame is written off and the loop reschedules instead of hanging.
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(2000);

    detected = [{ rawValue: "solana:addr" }];
    await vi.advanceTimersByTimeAsync(500);

    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
    expect(scanner.scanning.value).toBe(false);
  });

  it("tries the custom decoder at the larger decode size when the smaller one misses", async () => {
    const custom = vi.fn((_data: Uint8ClampedArray, size: number) =>
      size === 360 ? null : "solana:addr",
    );
    const scanner = useSolanaQrScanner();

    await scanner.start({
      video: video as unknown as HTMLVideoElement,
      decoder: custom,
      useBuiltInDecoder: false,
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(custom).toHaveBeenNthCalledWith(1, expect.any(Uint8ClampedArray), 360, 360);
    expect(custom).toHaveBeenNthCalledWith(2, expect.any(Uint8ClampedArray), 480, 480);
    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it("treats an empty or undefined decoder result as no code", async () => {
    for (const value of ["", undefined] as const) {
      vi.clearAllMocks();
      const custom = vi.fn(() => value);
      const scanner = useSolanaQrScanner();

      await scanner.start({ video: video as unknown as HTMLVideoElement, decoder: custom });
      await vi.advanceTimersByTimeAsync(500);

      expect(decoder.jsQR).toHaveBeenCalled();
      expect(scanner.parsed.value).toBeNull();
      scanner.stop();
    }
  });

  it("lets start() disable a decoder set on the composable", async () => {
    const composableDecoder = vi.fn(() => "solana:composable");
    const scanner = useSolanaQrScanner({ decoder: composableDecoder });

    await scanner.start({ video: video as unknown as HTMLVideoElement, decoder: null });
    await vi.advanceTimersByTimeAsync(500);

    expect(composableDecoder).not.toHaveBeenCalled();
    expect(decoder.jsQR).toHaveBeenCalled();
  });

  it("does not load jsqr when the built-in decoder is disabled", async () => {
    vi.resetModules();
    decoder.loads = 0;

    // Fresh module graph, so the load counter reflects this start() only.
    const { useSolanaQrScanner: useFreshScanner } = await import("./useSolanaQrScanner");
    const scanner = useFreshScanner({
      decoder: () => "solana:addr",
      useBuiltInDecoder: false,
    });

    await scanner.start({ video: video as unknown as HTMLVideoElement });
    await vi.advanceTimersByTimeAsync(500);

    expect(decoder.loads).toBe(0);
    expect(decoder.jsQR).not.toHaveBeenCalled();
    expect(scanner.parsed.value).toEqual({ recipient: "addr" });
  });

  it("rejects without opening the camera when the only decoder is disabled", async () => {
    vi.stubGlobal("BarcodeDetector", undefined);
    const scanner = useSolanaQrScanner({ useBuiltInDecoder: false });

    await expect(scanner.start({ video: video as unknown as HTMLVideoElement })).rejects.toThrow(
      /cannot detect QR codes/,
    );
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(scanner.scanning.value).toBe(false);
  });

  it("rejects without opening the camera when no detector or decoder is available", async () => {
    vi.stubGlobal("BarcodeDetector", undefined);
    decoder.available = false;
    const { scanner, started } = startScanner();

    await expect(started).rejects.toThrow(/cannot detect QR codes/);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(scanner.scanning.value).toBe(false);
  });
});
