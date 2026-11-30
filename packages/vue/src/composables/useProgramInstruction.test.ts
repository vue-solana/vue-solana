// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { effectScope } from "vue";
import {
  address,
  type InstructionPlanInput,
  type Signature,
  type SuccessfulSingleTransactionPlanResult,
} from "@vue-solana/core/kit";
import { MissingClientCapabilityError } from "./useClientCapability";
import { useProgramInstruction } from "./useProgramInstruction";

const { clientMock } = vi.hoisted(() => ({
  clientMock: {
    payer: { address: "payer-address" },
    rpc: {},
  } as Record<string, unknown>,
}));

vi.mock("./useSolanaClient", () => ({
  useSolanaClient: () => ({ client: clientMock, rpc: clientMock.rpc }),
}));

function result(signature: string): SuccessfulSingleTransactionPlanResult {
  return {
    context: { signature: signature as Signature },
    kind: "single",
    planType: "transactionPlanResult",
    plannedMessage: {},
    status: "successful",
  } as unknown as SuccessfulSingleTransactionPlanResult;
}

function deferred<T>() {
  let reject!: (reason: unknown) => void;
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, reject, resolve };
}

function setupInScope<TResult>(setup: () => TResult) {
  let result: TResult | undefined;
  const scope = effectScope();
  scope.run(() => {
    result = setup();
  });
  if (!result) {
    throw new Error("setup did not initialize a result");
  }
  return { result, scope };
}

function installSend() {
  const sendTransaction = vi.fn();
  const getSignatureStatuses = vi.fn(() => ({
    send: () =>
      Promise.resolve({
        context: { slot: 12n },
        value: [{ slot: 11n, confirmations: 2n, err: null, confirmationStatus: "confirmed" }],
      }),
  }));
  clientMock.sendTransaction = sendTransaction;
  clientMock.rpc = { getSignatureStatuses };
  return { getSignatureStatuses, sendTransaction };
}

const instruction = {
  programAddress: address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"),
  data: new Uint8Array([1]),
  accounts: [],
} as unknown as InstructionPlanInput;

describe("useProgramInstruction", () => {
  it("builds an instruction from reactive args and sends only on send()", async () => {
    const { sendTransaction } = installSend();
    sendTransaction.mockResolvedValue(result("signature-one"));
    const create = vi.fn(() => instruction);
    const { result: hook } = setupInScope(() =>
      useProgramInstruction({ args: { amount: 3 }, create }),
    );

    expect(create).not.toHaveBeenCalled();
    expect(sendTransaction).not.toHaveBeenCalled();
    expect(hook.status.value).toBe("idle");

    const sent = await hook.send();

    expect(create).toHaveBeenCalledWith({ amount: 3 });
    expect(sendTransaction).toHaveBeenCalledWith(instruction, {
      abortSignal: expect.any(AbortSignal),
    });
    expect(sent.signature).toBe("signature-one");
    expect(hook.data.value?.signature).toBe("signature-one");
    expect(hook.status.value).toBe("confirmed");
  });

  it("supersedes an in-flight send and normalizes errors", async () => {
    const { sendTransaction } = installSend();
    const first = deferred<SuccessfulSingleTransactionPlanResult>();
    const second = result("signature-two");
    sendTransaction.mockReturnValueOnce(first.promise).mockResolvedValueOnce(second);
    const { result: hook } = setupInScope(() =>
      useProgramInstruction({ args: {}, create: () => instruction }),
    );

    const pending = hook.send();
    expect(hook.status.value).toBe("pending");
    const fresh = await hook.send();

    first.resolve(result("signature-stale"));
    // Superseded executions settle with their own result but never write state.
    await expect(pending).resolves.toMatchObject({ signature: "signature-stale" });
    expect(fresh.signature).toBe("signature-two");
    expect(hook.data.value?.signature).toBe("signature-two");
    expect(hook.status.value).toBe("confirmed");
  });

  it("refresh() reads confirmation status and normalizes transport failures", async () => {
    const { getSignatureStatuses, sendTransaction } = installSend();
    sendTransaction.mockResolvedValue(result("signature-three"));
    const { result: hook } = setupInScope(() =>
      useProgramInstruction({ args: {}, create: () => instruction }),
    );

    expect(await hook.refresh()).toBeNull();
    await hook.send();

    const confirmation = await hook.refresh();

    expect(getSignatureStatuses).toHaveBeenCalledWith(["signature-three"], {
      searchTransactionHistory: true,
    });
    expect(confirmation).toMatchObject({
      slot: 11,
      confirmations: 2,
      confirmationStatus: "confirmed",
    });
    expect(hook.confirmation.value).toEqual(confirmation);

    getSignatureStatuses.mockImplementationOnce(() => ({
      send: () => Promise.reject(new Error("offline")),
    }));
    await expect(hook.refresh()).rejects.toMatchObject({ code: "RPC_FAILURE" });
    expect(hook.error.value).toMatchObject({ code: "RPC_FAILURE" });
    expect(hook.status.value).toBe("error");

    await expect(hook.refresh()).resolves.toMatchObject({ confirmationStatus: "confirmed" });
    expect(hook.error.value).toBeNull();
    expect(hook.status.value).toBe("confirmed");
  });

  it("keeps a newer send's state when an earlier refresh fails", async () => {
    const { getSignatureStatuses, sendTransaction } = installSend();
    const pending = deferred<never>();
    getSignatureStatuses.mockImplementationOnce(() => ({ send: () => pending.promise }));
    sendTransaction
      .mockResolvedValueOnce(result("signature-four"))
      .mockResolvedValueOnce(result("signature-five"));
    const { result: hook } = setupInScope(() =>
      useProgramInstruction({ args: {}, create: () => instruction }),
    );

    await hook.send();
    const staleRefresh = hook.refresh();
    await hook.send();

    pending.reject(new Error("offline"));
    await expect(staleRefresh).rejects.toMatchObject({ code: "RPC_FAILURE" });
    expect(hook.error.value).toBeNull();
    expect(hook.status.value).toBe("confirmed");
    expect(hook.data.value?.signature).toBe("signature-five");
  });

  it("reports invalid inputs with INVALID_INPUT", async () => {
    installSend();
    const { result: hook } = setupInScope(() => useProgramInstruction(null));

    await expect(hook.send()).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(() =>
      setupInScope(() =>
        useProgramInstruction({
          args: {},
          create: () => {
            throw new Error("bad args");
          },
        }),
      ),
    ).not.toThrow();
    const failing = setupInScope(() =>
      useProgramInstruction({
        args: {},
        create: () => {
          throw new Error("bad args");
        },
      }),
    );
    await expect(failing.result.send()).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("fails fast without a send capability", () => {
    delete clientMock.sendTransaction;
    delete clientMock.payer;
    expect(() =>
      setupInScope(() => useProgramInstruction({ args: {}, create: () => instruction })),
    ).toThrow(MissingClientCapabilityError);
  });

  it("requires a payer only when send() is called", async () => {
    const { sendTransaction } = installSend();
    delete clientMock.payer;
    const { result: hook } = setupInScope(() =>
      useProgramInstruction({ args: {}, create: () => instruction }),
    );

    expect(hook.status.value).toBe("idle");
    await expect(hook.send()).rejects.toBeInstanceOf(MissingClientCapabilityError);
    expect(sendTransaction).not.toHaveBeenCalled();
  });
});
