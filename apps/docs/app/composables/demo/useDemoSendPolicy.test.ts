// @vitest-environment node
import { getCompiledTransactionMessageDecoder, getTransactionDecoder } from "@vue-solana/nuxt/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, shallowRef } from "vue";
import { useDemoSendPolicy } from "./useDemoSendPolicy";

const MOCK_BLOCKHASH = "5v2p4R5H6J7K8L9M1N2P3Q4R5S6T7U8V9W1X2Y3Z4a5b";
const MOCK_BLOCK_HEIGHT = 300_000n;
const DEMO_FEE_PAYER_ADDRESS = "dv3qDFk1DTF36Z62bNvrCXe9sKATA6xvVy6A798xxAS";

const simulationData = shallowRef<unknown>(null);
const simulationError = shallowRef<unknown>(null);
const sendPolicyError = shallowRef<unknown>(null);
const execute = vi.fn();
const getLatestBlockhashSend = vi.fn();
const getBlockHeightSend = vi.fn();
const sendTransactionSend = vi.fn();
const apply = vi.fn(async () => null);
const reset = vi.fn();

let messageSource: (() => unknown) | undefined;
let policyOptions:
  | {
      simulationResult?: () => unknown;
      currentBlockHeight?: () => unknown;
    }
  | undefined;
let policyArg: Record<string, unknown> | undefined;

vi.stubGlobal("useSolanaClient", () => ({
  client: {
    rpc: {
      getLatestBlockhash: () => ({ send: getLatestBlockhashSend }),
      getBlockHeight: () => ({ send: getBlockHeightSend }),
      sendTransaction: () => ({ send: sendTransactionSend }),
    },
  },
}));

vi.stubGlobal("useSolanaSimulateTransaction", () => ({
  data: simulationData,
  error: simulationError,
  execute,
  loading: computed(() => false),
  reset: vi.fn(),
  status: shallowRef("idle"),
}));

vi.stubGlobal(
  "useSolanaSendPolicy",
  (
    source: () => unknown,
    policy: Record<string, unknown>,
    options?: {
      simulationResult?: () => unknown;
      currentBlockHeight?: () => unknown;
    },
  ) => {
    messageSource = source;
    policyArg = policy;
    policyOptions = options;

    return {
      apply,
      budget: shallowRef(null),
      confirmation: shallowRef(null),
      error: sendPolicyError,
      lifetime: shallowRef(null),
      loading: computed(() => false),
      message: shallowRef(null),
      notes: shallowRef([]),
      refresh: apply,
      reset,
      status: shallowRef("idle"),
    };
  },
);

describe("useDemoSendPolicy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    simulationData.value = null;
    simulationError.value = null;
    sendPolicyError.value = null;
    messageSource = undefined;
    policyOptions = undefined;
    policyArg = undefined;

    getLatestBlockhashSend.mockResolvedValue({
      value: { blockhash: MOCK_BLOCKHASH, lastValidBlockHeight: 654_321n },
    });
    getBlockHeightSend.mockResolvedValue(MOCK_BLOCK_HEIGHT);
    execute.mockImplementation(async () => {
      simulationData.value = {
        err: null,
        fee: 5_000n,
        logs: [],
        unitsConsumed: 150n,
        balanceChanges: [],
      };
      return simulationData.value;
    });
  });

  it("simulates once, then resolves a policy without sending", async () => {
    const demo = useDemoSendPolicy();

    await demo.runSendPolicy();

    expect(getLatestBlockhashSend).toHaveBeenCalledTimes(1);
    expect(getBlockHeightSend).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(expect.any(Uint8Array), { sigVerify: false });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(sendTransactionSend).not.toHaveBeenCalled();

    const transactionBytes = execute.mock.calls[0]?.[0] as Uint8Array;
    const transaction = getTransactionDecoder().decode(transactionBytes);
    const message = getCompiledTransactionMessageDecoder().decode(transaction.messageBytes);
    expect(message.staticAccounts[0]).toBe(DEMO_FEE_PAYER_ADDRESS);

    expect(typeof messageSource).toBe("function");
    expect(messageSource?.()).toMatchObject({ version: 0 });
    expect(policyArg).toMatchObject({ confirmation: "confirmed" });
    expect(policyArg?.fee).toMatchObject({ mode: "standard", maxLamports: 10_000n });
    expect(policyOptions?.simulationResult?.()).toEqual(simulationData.value);
    expect(policyOptions?.currentBlockHeight?.()).toBe(MOCK_BLOCK_HEIGHT);
  });

  it("surfaces policy and simulation errors", () => {
    const demo = useDemoSendPolicy();

    expect(demo.sendPolicyError.value).toBeNull();

    sendPolicyError.value = new Error("policy failed");
    expect(demo.sendPolicyError.value).toBe("policy failed");

    sendPolicyError.value = null;
    simulationError.value = new Error("simulation failed");
    expect(demo.sendPolicyError.value).toBe("simulation failed");
  });
});
