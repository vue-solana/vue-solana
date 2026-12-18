import {
  createTransactionMessage,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Blockhash,
} from "@vue-solana/core/kit";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";
import { solanaInjectionKey } from "../injection";
import { useSendPolicy } from "./useSendPolicy";

const PAYER = "11111111111111111111111111111111" as Address;
const BLOCKHASH = "11111111111111111111111111111111" as Blockhash;

function makeMessage() {
  const withFeePayer = setTransactionMessageFeePayer(
    PAYER,
    createTransactionMessage({ version: 0 }),
  );
  return setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: BLOCKHASH, lastValidBlockHeight: 100n },
    withFeePayer,
  );
}

function mountWithContext(
  setup: () => unknown,
  rpc: Record<string, unknown> = { simulateTransaction: vi.fn() },
) {
  const context = { client: { rpc } };
  const Component = defineComponent({ setup, render: () => h("div") });
  return mount(Component, {
    global: { provide: { [solanaInjectionKey as symbol]: context as never } },
  });
}

describe("useSendPolicy", () => {
  it("resolves policy for a message and exposes notes", async () => {
    const message = ref(makeMessage());
    let api: ReturnType<typeof useSendPolicy> | undefined;
    mountWithContext(() => {
      api = useSendPolicy(
        message,
        { fee: null, confirmation: "finalized" },
        { currentBlockHeight: ref(90n) },
      );
      return api;
    });
    await api!.apply();
    expect(api!.confirmation.value).toBe("finalized");
    expect(api!.lifetime.value?.status).toBe("fresh");
    expect(api!.budget.value).toBeNull();
    expect(api!.notes.value.join(" ")).toContain("Fee adjustment skipped");
  });

  it("resets when message becomes null", async () => {
    const message = ref(makeMessage() as ReturnType<typeof makeMessage> | null);
    let api: ReturnType<typeof useSendPolicy> | undefined;
    mountWithContext(() => {
      api = useSendPolicy(message, { fee: null }, { currentBlockHeight: 90n });
      return api;
    });
    await api!.apply();
    expect(api!.status.value).toBe("resolved");
    message.value = null;
    await nextTick();
    await Promise.resolve();
    expect(api!.status.value).toBe("idle");
    expect(api!.message.value).toBeNull();
  });

  it("does not require simulateTransaction when fee is skipped", async () => {
    const message = ref(makeMessage());
    let api: ReturnType<typeof useSendPolicy> | undefined;
    mountWithContext(() => {
      api = useSendPolicy(message, { fee: null }, { currentBlockHeight: 90n });
      return api;
    }, {});
    await api!.apply();
    expect(api!.status.value).toBe("resolved");
  });
});
