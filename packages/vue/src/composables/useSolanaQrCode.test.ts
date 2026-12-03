import { describe, it, expect, vi, beforeEach } from "vitest";
import { useSolanaQrCode, type SolanaQrCodeOptions } from "./useSolanaQrCode";
import { createQR, createStyledQRCode } from "@vue-solana/core/solana-pay";

vi.mock("@vue-solana/core/solana-pay", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/solana-pay")>();
  return {
    ...actual,
    createQR: vi.fn(),
    createStyledQRCode: vi.fn(),
  };
});

const mockQR = vi.mocked(createQR);
const mockStyledQR = vi.mocked(createStyledQRCode);

describe("useSolanaQrCode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQR.mockResolvedValue("<svg>test</svg>");
    mockStyledQR.mockResolvedValue("<svg>test</svg>");
  });

  it("initializes with default state", () => {
    const { svg, loading } = useSolanaQrCode();
    expect(svg.value).toBeNull();
    expect(loading.value).toBe(false);
  });

  it("generates QR code", async () => {
    const { generate, svg, url } = useSolanaQrCode();
    const result = await generate("solana:abc123");

    expect(mockQR).toHaveBeenCalledWith("solana:abc123");
    expect(svg.value).toBe("<svg>test</svg>");
    expect(url.value).toBe("solana:abc123");
    expect(result).toBe("<svg>test</svg>");
  });

  it("keeps the legacy positional call shape", async () => {
    const { generate } = useSolanaQrCode();

    await generate(new URL("solana:abc123"), 320, "#fff", "#111");

    expect(mockQR).toHaveBeenCalledWith("solana:abc123", 320, "#fff", "#111");
  });

  it("forwards typed shorthand options and keeps createQR defaults", async () => {
    const { generate } = useSolanaQrCode();

    await generate("solana:abc123", {
      size: 320,
      background: "#fff",
      color: "#111",
    });

    expect(mockStyledQR).toHaveBeenCalledWith("solana:abc123", {
      width: 320,
      margin: 2,
      color: { dark: "#111", light: "#fff" },
      errorCorrectionLevel: "Q",
      dotStyle: "rounded",
      cornerStyle: "extra-rounded",
    });
  });

  it("exposes styled core options including a logo", async () => {
    const { generate } = useSolanaQrCode();

    await generate("solana:abc123", {
      width: 400,
      margin: 4,
      color: { dark: "#111", light: "#fafafa" },
      errorCorrectionLevel: "H",
      logo: "https://example.com/logo.svg",
      logoSize: 64,
      logoBackgroundColor: "#ffffff",
      logoMargin: 12,
    });

    expect(mockStyledQR).toHaveBeenCalledWith("solana:abc123", {
      width: 400,
      margin: 4,
      color: { dark: "#111", light: "#fafafa" },
      errorCorrectionLevel: "H",
      dotStyle: "rounded",
      cornerStyle: "extra-rounded",
      logo: "https://example.com/logo.svg",
      logoSize: 64,
      logoBackgroundColor: "#ffffff",
      logoMargin: 12,
    });
  });

  it("lets explicit dot and corner styles override the defaults", async () => {
    const { generate } = useSolanaQrCode();

    await generate("solana:abc123", {
      dotStyle: "dots",
      cornerStyle: "square",
    });

    expect(mockStyledQR).toHaveBeenCalledWith(
      "solana:abc123",
      expect.objectContaining({ dotStyle: "dots", cornerStyle: "square" }),
    );
  });

  it("treats a null options object as no options", async () => {
    const { generate } = useSolanaQrCode();

    await generate("solana:abc123", null as unknown as SolanaQrCodeOptions);

    expect(mockQR).toHaveBeenCalledWith("solana:abc123");
  });

  it("resets state", () => {
    const { reset, svg, url } = useSolanaQrCode();
    svg.value = "<svg></svg>";
    url.value = "test";
    reset();
    expect(svg.value).toBeNull();
    expect(url.value).toBeNull();
  });
});
