import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanCallbackUrl,
  hasIosWalletCallbackParams,
  IOS_WALLET_ALL_CALLBACK_PARAM_NAMES,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
  IOS_WALLET_REQUEST_ID_PARAM,
  isSolanaIosBrowserWalletSupported,
  waitForRedirect,
} from "./browser";
import { mockNavigator, resetIosWalletTestEnvironment } from "./test-utils";
import { SolanaError } from "../errors";

describe("iOS wallet browser support", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("detects iOS browser runtimes", () => {
    mockNavigator({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      platform: "iPhone",
      maxTouchPoints: 5,
    });

    expect(isSolanaIosBrowserWalletSupported()).toBe(true);
  });

  it("prefers User-Agent Client Hints when available", () => {
    mockNavigator({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      platform: "MacIntel",
      maxTouchPoints: 0,
      userAgentData: {
        platform: "iOS",
      },
    });

    expect(isSolanaIosBrowserWalletSupported()).toBe(true);
  });

  it("does not report support for Android browsers", () => {
    mockNavigator({
      userAgent:
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      platform: "Linux armv8l",
      maxTouchPoints: 5,
    });

    expect(isSolanaIosBrowserWalletSupported()).toBe(false);
  });
});

describe("iOS wallet callback URL inspection", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("exports the supported callback parameter names", () => {
    expect(IOS_WALLET_CALLBACK_PARAM_NAMES).toEqual([
      "data",
      "nonce",
      "errorCode",
      "errorMessage",
      "phantom_encryption_public_key",
      "solflare_encryption_public_key",
      "wallet_encryption_public_key",
    ]);
    expect(IOS_WALLET_REQUEST_ID_PARAM).toBe("vue_solana_ios_request_id");
    expect(IOS_WALLET_ALL_CALLBACK_PARAM_NAMES).toEqual([
      ...IOS_WALLET_CALLBACK_PARAM_NAMES,
      IOS_WALLET_REQUEST_ID_PARAM,
    ]);
  });

  it.each(IOS_WALLET_ALL_CALLBACK_PARAM_NAMES)(
    "detects the current %s callback parameter",
    (param) => {
      history.replaceState(null, "", `/?${param}=value`);

      expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(true);
    },
  );

  it("ignores unrelated query parameters", () => {
    history.replaceState(null, "", "/?state=keep&error=not-an-ios-wallet-error");

    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);
  });

  it("clears every callback parameter while preserving unrelated parameters", () => {
    const url = new URL(
      "http://localhost:3000/?data=payload&errorCode=NO_WALLET&vue_solana_ios_request_id=id&state=keep",
    );

    cleanCallbackUrl(url, true);

    expect([...url.searchParams.keys()]).toEqual(["state"]);
    expect(window.location.search).toBe("?state=keep");
  });

  it("leaves the URL untouched when clearing is not requested", () => {
    const url = new URL("http://localhost:3000/?data=payload&state=keep");

    cleanCallbackUrl(url);

    expect([...url.searchParams.keys()]).toEqual(["data", "state"]);
    expect(window.location.search).toBe("");
  });
});

describe("waitForRedirect", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetIosWalletTestEnvironment();
  });

  it("rejects with REDIRECT_TIMEOUT instead of hanging forever", async () => {
    vi.useFakeTimers();

    const rejection = waitForRedirect().then(
      () => {
        throw new Error("Expected waitForRedirect to reject.");
      },
      (cause: unknown) => cause,
    );

    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

    const error = await rejection;

    expect(error).toBeInstanceOf(SolanaError);
    expect(error).toMatchObject({ code: "REDIRECT_TIMEOUT" });
  });

  it("honors a caller timeout", async () => {
    vi.useFakeTimers();

    const rejection = waitForRedirect({ timeoutMs: 100 }).then(
      () => {
        throw new Error("Expected waitForRedirect to reject.");
      },
      (cause: unknown) => cause,
    );

    await vi.advanceTimersByTimeAsync(100);

    await expect(rejection).resolves.toMatchObject({ code: "REDIRECT_TIMEOUT" });
  });

  it("rejects with the abort reason when the caller aborts", async () => {
    const controller = new AbortController();
    const pending = waitForRedirect({ signal: controller.signal });
    const rejection = expect(pending).rejects.toMatchObject({ name: "AbortError" });

    controller.abort();
    await rejection;
  });

  it("rejects, rather than throwing, when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();

    // `.catch()` must see every abort path: a synchronous throw here would
    // escape an app's promise chain.
    await expect(waitForRedirect({ signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("throws INVALID_INPUT for invalid timeouts", () => {
    expect(() => waitForRedirect({ timeoutMs: Number.NaN })).toThrowError(SolanaError);

    try {
      waitForRedirect({ timeoutMs: -1 });
      throw new Error("Expected waitForRedirect to throw.");
    } catch (error) {
      expect((error as SolanaError).code).toBe("INVALID_INPUT");
    }
  });
});
