import { expect, type Page } from "@playwright/test";

const MOCK_BLOCKHASH = "5v2p4R5H6J7K8L9M1N2P3Q4R5S6T7U8V9W1X2Y3Z4a5b";
export const MOCK_SIGNATURE =
  "2Ana1pUpv2ZbMVkwF5FXapYeBEjdxDatLn7nvJkhgTSXbs59SyZSx866bXirPgj8QQVB57uxHJBG1YFvkRbFj4T";
const MOCK_HISTORY_SIGNATURE_2 =
  "2Ana1pUpv2ZbMVkwF5FXapYeBEjdxDatLn7nvJkhgTSXbs59SyZSx866bXirPgj8QQVB57uxHJBG1YFvkRbFj4U";
const MOCK_WALLET_ADDRESS = "11111111111111111111111111111111";
const TOKEN_PROGRAM_ADDRESS = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

const PORTFOLIO_OWNER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const MALFORMED_PORTFOLIO_OWNER = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const PORTFOLIO_MINT_A = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const PORTFOLIO_MINT_B = "So11111111111111111111111111111111111111112";
const PORTFOLIO_ACCOUNT_A1 = "BHUdKjNQLK7XxxYggCSbcrUBvc9LCBveAqDN2cM3b5b2";
const PORTFOLIO_ACCOUNT_A2 = "Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9SEiFPUQpX";
const PORTFOLIO_ACCOUNT_B = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";

export function isRealRpcRun() {
  return process.env.E2E_REAL_RPC === "true";
}

/**
 * Waits until the app's RPC connection check reports "connected".
 *
 * The app runs its connection check once at mount; a single transient devnet
 * failure leaves the status stuck at "error" until the check is re-run. On
 * real-network runs this helper re-triggers the check until devnet answers,
 * so one blip doesn't fail the suite. A no-op against the RPC mocks.
 */
export async function waitForRpcConnected(page: Page) {
  const status = page.getByTestId("rpc-status");
  const checkRpcButton = page.getByTestId("check-rpc");
  const maxAttempts = isRealRpcRun() ? 8 : 3;
  const attemptTimeout = isRealRpcRun() ? 5_000 : 8_000;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if ((await status.textContent()) === "connected") {
      return;
    }

    await checkRpcButton.click();

    try {
      await expect(status).toHaveText("connected", { timeout: attemptTimeout });
      return;
    } catch {
      // Transient failure; the re-check below absorbs it.
    }
  }

  await expect(status).toHaveText("connected", { timeout: 15_000 });
}

interface RpcMockHarness {
  methodCalls(): readonly string[];
}

// No per-page memo: Playwright runs only the LAST matching `page.route` handler
// unless it calls `fallback()`, so re-registering replaces the previous handler
// rather than stacking, and nothing reads a previously-returned harness.
export async function mockSolanaRpc(page: Page): Promise<RpcMockHarness> {
  const methodCalls: string[] = [];

  await page.route("https://api.devnet.solana.com/**", async (route) => {
    const request = route.request();

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders() });
      return;
    }

    const body = request.postDataJSON() as
      | { id?: string | number; method?: string; params?: unknown }
      | undefined;

    if (body?.method) {
      methodCalls.push(body.method);
    }

    const response = createRpcResponse(body?.id ?? 1, body?.method, body?.params);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: corsHeaders(),
      body: JSON.stringify(response),
    });
  });

  return { methodCalls: () => methodCalls };
}

export const FAILED_DIAGNOSTICS_ERROR = { InstructionError: [0, { Custom: 7 }] };

/**
 * Fixture for the diagnostics panel: the wallet's newest history item and the
 * simulated transaction both fail with the same raw RPC instruction error.
 * Everything else uses the standard mock so the rest of the dashboard stays
 * deterministic.
 */
export async function mockFailedTransactionRpc(
  page: Page,
): Promise<Pick<SubscriptionHarness, "rpcMethodCalls">> {
  const methodCalls: string[] = [];

  await page.route("https://api.devnet.solana.com/**", async (route) => {
    const request = route.request();

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders() });
      return;
    }

    const body = request.postDataJSON() as
      | { id?: string | number; method?: string; params?: unknown }
      | undefined;
    const id = body?.id ?? 1;

    if (body?.method) {
      methodCalls.push(body.method);
    }

    let response: unknown = createRpcResponse(id, body?.method, body?.params);

    if (body?.method === "simulateTransaction") {
      response = {
        jsonrpc: "2.0",
        id,
        result: {
          context: { slot: 123457 },
          value: {
            err: FAILED_DIAGNOSTICS_ERROR,
            fee: 5000,
            loadedAccountsDataSize: 0,
            loadedAddresses: { readonly: [], writable: [] },
            logs: [
              "Program MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr invoke [1]",
              "Program failed: compute budget exceeded",
            ],
            postBalances: [1000000000],
            postTokenBalances: null,
            preBalances: [1000000000],
            preTokenBalances: null,
            replacementBlockhash: {
              blockhash: MOCK_BLOCKHASH,
              lastValidBlockHeight: 654321,
            },
            returnData: null,
            unitsConsumed: 150,
          },
        },
      };
    }

    if (body?.method === "getSignaturesForAddress") {
      const params = body?.params;
      const [addressArgument, config] = Array.isArray(params)
        ? [params[0], params[1]]
        : [
            (params as { address?: unknown } | undefined)?.address,
            (params as { config?: Record<string, unknown> } | undefined)?.config,
          ];
      const before = (config as { before?: unknown } | undefined)?.before;

      if (addressArgument === MOCK_WALLET_ADDRESS && !before) {
        response = {
          jsonrpc: "2.0",
          id,
          result: [
            {
              signature: MOCK_SIGNATURE,
              slot: 123456,
              blockTime: 1_700_000_000,
              err: FAILED_DIAGNOSTICS_ERROR,
              memo: "failed transfer",
              confirmationStatus: "finalized",
            },
          ],
        };
      }
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: corsHeaders(),
      body: JSON.stringify(response),
    });
  });

  return { rpcMethodCalls: () => methodCalls };
}

/**
 * Fixture for the token portfolio panel: one owner has three classic SPL token
 * accounts across two mints (including a zero balance), and a second owner has
 * a malformed parsed account so the normalized `RPC_FAILURE` is visible. Mint
 * decimals are supplied through both `getMultipleAccounts` and `getAccountInfo`
 * so the mock covers the RPC reads the portfolio helper and its lower-level
 * token-account sibling make.
 */
export async function mockTokenPortfolioRpc(
  page: Page,
): Promise<Pick<SubscriptionHarness, "rpcMethodCalls">> {
  const methodCalls: string[] = [];

  await page.route("https://api.devnet.solana.com/**", async (route) => {
    const request = route.request();

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders() });
      return;
    }

    const body = request.postDataJSON() as
      | { id?: string | number; method?: string; params?: unknown }
      | undefined;
    const id = body?.id ?? 1;

    if (body?.method) {
      methodCalls.push(body.method);
    }

    const params = Array.isArray(body?.params) ? body.params : [];
    let response: unknown = createRpcResponse(id, body?.method, body?.params);

    if (body?.method === "getTokenAccountsByOwner") {
      const owner = params[0];
      const filter = (params[1] ?? {}) as { programId?: unknown };
      // Only answer for the classic SPL program the portfolio asks for. A
      // wrong programId (including Token-2022) must read as an empty result so
      // the e2e spec cannot pass with an incorrect filter.
      const classicProgram = filter.programId === TOKEN_PROGRAM_ADDRESS;
      const value =
        owner === PORTFOLIO_OWNER && classicProgram
          ? [
              parsedTokenAccount(PORTFOLIO_ACCOUNT_A1, PORTFOLIO_MINT_A, "1500000", 6),
              parsedTokenAccount(PORTFOLIO_ACCOUNT_A2, PORTFOLIO_MINT_A, "250000", 6),
              parsedTokenAccount(PORTFOLIO_ACCOUNT_B, PORTFOLIO_MINT_B, "0", 9),
            ]
          : owner === MALFORMED_PORTFOLIO_OWNER && classicProgram
            ? [parsedTokenAccount(PORTFOLIO_ACCOUNT_A1, PORTFOLIO_MINT_A, "not-a-number", 6)]
            : [];

      response = {
        jsonrpc: "2.0",
        id,
        result: { context: { slot: 123456 }, value },
      };
    }

    if (body?.method === "getMultipleAccounts") {
      const addresses = Array.isArray(params[0]) ? (params[0] as unknown[]) : [];
      const decimalsByMint = new Map([
        [PORTFOLIO_MINT_A, 6],
        [PORTFOLIO_MINT_B, 9],
      ]);

      response = {
        jsonrpc: "2.0",
        id,
        result: {
          context: { slot: 123456 },
          // Unknown addresses are missing accounts, not usable mints.
          value: addresses.map((address) => {
            const decimals = decimalsByMint.get(String(address));

            return decimals === undefined ? null : parsedMintAccount(String(address), decimals);
          }),
        },
      };
    }

    if (body?.method === "getAccountInfo") {
      const address = params[0];
      const config = (params[1] ?? {}) as { encoding?: unknown };

      if (
        config.encoding === "jsonParsed" &&
        (address === PORTFOLIO_MINT_A || address === PORTFOLIO_MINT_B)
      ) {
        response = {
          jsonrpc: "2.0",
          id,
          result: {
            context: { slot: 123456 },
            value: parsedMintAccount(String(address), address === PORTFOLIO_MINT_B ? 9 : 6),
          },
        };
      }
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: corsHeaders(),
      body: JSON.stringify(response),
    });
  });

  return { rpcMethodCalls: () => methodCalls };
}

function parsedTokenAccount(
  pubkey: string,
  mint: string,
  amount: string,
  decimals: number,
): Record<string, unknown> {
  return {
    pubkey,
    account: {
      data: {
        parsed: {
          info: {
            isNative: false,
            mint,
            owner: PORTFOLIO_OWNER,
            state: "initialized",
            tokenAmount: { amount, decimals, uiAmount: Number(amount) / 10 ** decimals },
          },
          type: "account",
        },
        program: "spl-token",
        space: 165,
      },
      executable: false,
      lamports: 2_039_280,
      owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      rentEpoch: "18446744073709551615",
      space: 165,
    },
  };
}

function parsedMintAccount(address: string, decimals: number): Record<string, unknown> {
  return {
    pubkey: address,
    data: {
      parsed: {
        info: { decimals, mintAuthority: PORTFOLIO_OWNER, supply: "1000000000" },
        type: "mint",
      },
      program: "spl-token",
      space: 82,
    },
    executable: false,
    lamports: 1_000_000,
    owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    rentEpoch: "18446744073709551615",
    space: 82,
  };
}

/**
 * Drives notifications into open mocked subscription sockets.
 */
export interface SubscriptionHarness {
  rpcMethodCalls(): readonly string[];
  /**
   * Push an `accountNotification` (lamports changed) to every open account
   * subscription, as if the tracked account just received SOL.
   */
  pushAccountNotification(lamports: number, slot: number): void;
  /**
   * Push an `accountNotification` carrying arbitrary base64 account data to
   * every open account subscription.
   */
  pushAccountDataNotification(data: string, slot: number): void;
  /**
   * Push a `logsNotification` with program log lines to every open logs
   * subscription.
   */
  pushLogsNotification(logs: string[], signature: string, slot: number): void;
  /**
   * Push a `slotNotification` to every open slot subscription.
   */
  pushSlotNotification(slot: number, root: number): void;
  /**
   * Number of sockets with at least one active subscription.
   */
  openSubscriptionCount(): number;
}

/**
 * Mocks the devnet websocket subscription endpoint used by `useSubscription`
 * and the stream half of `useTrackedData` (Kit RPC subscriptions protocol).
 *
 * Wire protocol: the client sends `{jsonrpc, id, method: "<method>Subscribe",
 * params}` and the server answers `{jsonrpc, id, result: <subscriptionId>}`;
 * updates arrive as `{jsonrpc, method: "<method>Notification", params:
 * {subscription, result}}`. Kit's `{method: "ping"}` keepalives carry no id
 * and are ignored.
 */
export async function mockSolanaSubscriptions(page: Page): Promise<SubscriptionHarness> {
  const rpc = await mockSolanaRpc(page);

  interface OpenSocket {
    send(message: string): unknown;
    subscriptions: Map<number, string>;
  }

  const openSockets: OpenSocket[] = [];
  let nextSubscriptionId = 1;

  await page.routeWebSocket("wss://api.devnet.solana.com/**", (ws) => {
    const socket: OpenSocket = { send: (message) => ws.send(message), subscriptions: new Map() };
    openSockets.push(socket);

    ws.onClose(() => {
      const index = openSockets.indexOf(socket);

      if (index >= 0) {
        openSockets.splice(index, 1);
      }
    });

    ws.onMessage((message) => {
      let parsed: { id?: number | string; method?: string; params?: unknown };

      try {
        parsed = JSON.parse(message as string) as typeof parsed;
      } catch {
        return;
      }

      const method = parsed.method;

      if (!method?.endsWith("Subscribe")) {
        // Keepalive pings and non-subscribe frames are ignored.
        return;
      }

      const id = parsed.id ?? 0;
      const subscriptionId = nextSubscriptionId++;
      socket.subscriptions.set(subscriptionId, method);
      ws.send(JSON.stringify({ jsonrpc: "2.0", id, result: subscriptionId }));

      if (method === "slotSubscribe") {
        // Deliver an immediate slot notification so `useSubscription` shows
        // data without a test-driven push.
        const slot = 24_000 + subscriptionId;
        sendNotification(ws, "slotNotification", subscriptionId, {
          slot,
          root: slot - 2,
          parent: slot - 1,
        });
      }
    });
  });

  function push(method: string, subscribedTo: string, result: unknown) {
    for (const socket of openSockets) {
      for (const [subscriptionId, name] of socket.subscriptions) {
        if (name === subscribedTo) {
          sendNotification(socket, method, subscriptionId, result);
        }
      }
    }
  }

  return {
    rpcMethodCalls: rpc.methodCalls,
    pushAccountNotification(lamports: number, slot: number) {
      push("accountNotification", "accountSubscribe", {
        context: { slot },
        value: {
          lamports: String(lamports),
          // base64-encoded empty data (accountNotifications was requested with
          // the base64 encoding in the example panels).
          data: ["", "base64"],
          owner: "11111111111111111111111111111111",
          executable: false,
          rentEpoch: "18446744073709551615",
          space: 0,
        },
      });
    },
    pushAccountDataNotification(data: string, slot: number) {
      push("accountNotification", "accountSubscribe", {
        context: { slot },
        value: {
          lamports: String(42_000_000_000),
          data: [data, "base64"],
          owner: "11111111111111111111111111111111",
          executable: false,
          rentEpoch: "18446744073709551615",
          space: 0,
        },
      });
    },
    pushLogsNotification(logs: string[], signature: string, slot: number) {
      push("logsNotification", "logsSubscribe", {
        context: { slot },
        value: { err: null, logs, signature },
      });
    },
    pushSlotNotification(slot: number, root: number) {
      push("slotNotification", "slotSubscribe", { slot, root, parent: root });
    },
    openSubscriptionCount() {
      return openSockets.filter((socket) => socket.subscriptions.size > 0).length;
    },
  };
}

function sendNotification(
  ws: { send(message: string): unknown },
  method: string,
  subscriptionId: number,
  result: unknown,
) {
  ws.send(
    JSON.stringify({
      jsonrpc: "2.0",
      method,
      params: { subscription: subscriptionId, result },
    }),
  );
}

export async function expectNoPageErrors(page: Page, run: () => Promise<void>) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") {
      return;
    }

    const text = message.text();

    if (isRealRpcRun()) {
      // On real-network runs a transient devnet failure logs a connection
      // error before `waitForRpcConnected` retries to success; just re-running
      // the check proves connectivity, so those logs are ignored.
      if (text.includes("[Vue Solana] Connection failed")) {
        return;
      }

      // Public devnet rate-limits CI runners (429) and drops websocket
      // handshakes; the app's own retry logic absorbs these, so treat them as
      // environmental noise rather than application errors.
      if (
        text.includes("429") ||
        text.includes("ERR_ABORTED") ||
        (text.includes("Failed to load resource") && text.includes("api.devnet.solana.com")) ||
        text.includes("WebSocket connection to 'wss://api.devnet.solana.com/")
      ) {
        return;
      }
    }

    consoleErrors.push(text);
  });

  await run();

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
}

function createRpcResponse(id: string | number, method?: string, params?: unknown) {
  if (method === "getLatestBlockhash") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        context: { slot: 123456 },
        value: {
          blockhash: MOCK_BLOCKHASH,
          lastValidBlockHeight: 654321,
        },
      },
    };
  }

  if (method === "getEpochInfo") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        absoluteSlot: 123456,
        blockHeight: 120000,
        epoch: 500,
        slotIndex: 1000,
        slotsInEpoch: 432000,
        transactionCount: null,
      },
    };
  }

  if (method === "getBalance") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        context: { slot: 123456 },
        value: 1000000000,
      },
    };
  }

  if (method === "getVersion") {
    return {
      jsonrpc: "2.0",
      id,
      result: { "solana-core": "2.1.0", "feature-set": 3695458837 },
    };
  }

  if (method === "getAccountInfo") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        context: { slot: 123456 },
        value: {
          lamports: 42_000_000_000,
          data: ["", "base64"],
          owner: "11111111111111111111111111111111",
          executable: false,
          rentEpoch: "18446744073709551615",
          space: 0,
        },
      },
    };
  }

  if (method === "simulateTransaction") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        context: { slot: 123457 },
        value: {
          err: null,
          fee: 5000,
          loadedAccountsDataSize: 0,
          loadedAddresses: { readonly: [], writable: [] },
          logs: ["Program Memo invoke [1]"],
          postBalances: [1000000000],
          postTokenBalances: null,
          preBalances: [1000000000],
          preTokenBalances: null,
          replacementBlockhash: {
            blockhash: MOCK_BLOCKHASH,
            lastValidBlockHeight: 654321,
          },
          returnData: null,
          unitsConsumed: 150,
        },
      },
    };
  }

  if (method === "sendTransaction" || method === "requestAirdrop") {
    return { jsonrpc: "2.0", id, result: MOCK_SIGNATURE };
  }

  if (method === "getSignaturesForAddress") {
    const [addressArgument, config] = Array.isArray(params)
      ? [params[0], params[1]]
      : [
          (params as { address?: unknown } | undefined)?.address,
          (params as { config?: Record<string, unknown> } | undefined)?.config,
        ];
    const before = (config as { before?: unknown } | undefined)?.before;

    // The activity panel reads the mock wallet address one signature at a
    // time. Solana Pay polls this method with a generated reference instead;
    // an empty array remains "no payment yet" for that flow.
    if (addressArgument === MOCK_WALLET_ADDRESS) {
      const signature =
        before === MOCK_SIGNATURE ? MOCK_HISTORY_SIGNATURE_2 : before ? null : MOCK_SIGNATURE;

      if (signature) {
        return {
          jsonrpc: "2.0",
          id,
          result: [
            {
              signature,
              slot: 123456,
              blockTime: 1_700_000_000,
              err: null,
              memo: "history memo",
              confirmationStatus: "finalized",
            },
          ],
        };
      }
    }

    return { jsonrpc: "2.0", id, result: [] };
  }

  if (method === "getTransaction") {
    return { jsonrpc: "2.0", id, result: null };
  }

  if (method === "getSignatureStatuses") {
    const signatures =
      Array.isArray(params) && Array.isArray(params[0]) ? (params[0] as unknown[]) : [];

    return {
      jsonrpc: "2.0",
      id,
      result: {
        context: { slot: 123457 },
        value: signatures.map(() => ({
          slot: 123457,
          confirmations: 1,
          err: null,
          confirmationStatus: "finalized",
          status: { Ok: null },
        })),
      },
    };
  }

  return { jsonrpc: "2.0", id, result: null };
}

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}
