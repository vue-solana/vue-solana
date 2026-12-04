import { ref, shallowRef } from "vue";
import {
  createQR,
  createQROptions,
  createStyledQRCode,
  type QROptions,
} from "@vue-solana/core/solana-pay";

export type { QROptions };

/**
 * Typed options for {@link useSolanaQrCode}.
 *
 * `size`, `background`, and the string form of `color` preserve the original
 * composable's shorthand. Every other field is a core `QROptions` field, so
 * styled features such as `logo` are available without rewriting the SVG.
 * `width` wins over `size` when both are supplied. Fields left out keep the
 * defaults `createQR()` applies, so the object form renders like the old
 * positional form.
 */
export interface SolanaQrCodeOptions extends Omit<QROptions, "color"> {
  /** Alias for `width`. */
  size?: number;
  /** Alias for `color.light`. */
  background?: string;
  /** A single module colour, or core's full dark/light colour pair. */
  color?: string | QROptions["color"];
}

function toQROptions(options: SolanaQrCodeOptions, url: string): QROptions {
  const { size, background, color, ...rest } = options;
  const defaults = createQROptions(url);
  const colors = typeof color === "string" ? { dark: color } : color;

  return {
    ...defaults,
    ...rest,
    width: rest.width ?? size ?? defaults.width,
    dotStyle: rest.dotStyle ?? defaults.dotStyle,
    cornerStyle: rest.cornerStyle ?? defaults.cornerStyle,
    color: {
      dark: colors?.dark ?? defaults.color?.dark,
      light: background ?? colors?.light ?? defaults.color?.light,
    },
  };
}

export function useSolanaQrCode() {
  const url = shallowRef<string | null>(null);
  const svg = shallowRef<string | null>(null);
  const loading = ref(false);
  const error = ref<unknown>(null);

  async function generate(input: string | URL, options?: SolanaQrCodeOptions): Promise<string>;
  /** @deprecated Pass a typed options object instead. */
  async function generate(
    input: string | URL,
    size?: number,
    background?: string,
    color?: string,
  ): Promise<string>;
  async function generate(
    input: string | URL,
    optionsOrSize?: SolanaQrCodeOptions | number,
    background?: string,
    color?: string,
  ): Promise<string> {
    loading.value = true;
    error.value = null;

    try {
      url.value = typeof input === "string" ? input : input.toString();

      let result: string;
      if (optionsOrSize !== null && typeof optionsOrSize === "object") {
        result = await createStyledQRCode(url.value, toQROptions(optionsOrSize, url.value));
      } else if (optionsOrSize === undefined || optionsOrSize === null) {
        result = await createQR(url.value);
      } else {
        result = await createQR(url.value, optionsOrSize, background, color);
      }

      svg.value = result;
      return result;
    } catch (e) {
      error.value = e;
      throw e;
    } finally {
      loading.value = false;
    }
  }

  function reset() {
    url.value = null;
    svg.value = null;
    error.value = null;
  }

  return { url, svg, generate, reset, loading, error };
}
