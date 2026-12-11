import type { SolanaWallet } from "@vue-solana/core";
import { mount } from "@vue/test-utils";
import { h, provide, ref, shallowRef, type Component } from "vue";
import { solanaInjectionKey, type VueSolanaContext } from "./src/injection";

export function createMockSolanaContext(
  overrides: Partial<VueSolanaContext> = {},
): VueSolanaContext {
  const context: VueSolanaContext = {
    cluster: "devnet",
    endpoint: "https://api.devnet.solana.com",
    endpoints: ["https://api.devnet.solana.com"],
    wsEndpoint: "wss://api.devnet.solana.com",
    client: {
      rpc: {},
    } as unknown as VueSolanaContext["client"],
    wallet: shallowRef<SolanaWallet | null>(null),
    wallets: shallowRef([]),
    selectedWallet: shallowRef(null),
    status: ref("idle"),
    error: ref(null),
    latestBlockhash: ref(null),
    checkConnection: async () => {},
    setWallet(wallet) {
      context.wallet.value = wallet;
    },
    refreshWallets() {},
    selectWallet(wallet) {
      context.selectedWallet.value = wallet;
    },
    async retryAutoConnect() {
      return false;
    },
    ...overrides,
  };

  return context;
}

export function mountWithSolana(component: Component, context = createMockSolanaContext()) {
  return mount({
    setup() {
      provide(solanaInjectionKey, context);

      return () => h(component);
    },
  });
}
