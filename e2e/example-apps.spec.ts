import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  expectNoPageErrors,
  isRealRpcRun,
  MOCK_SIGNATURE,
  mockFailedTransactionRpc,
  mockSolanaSubscriptions,
  mockTokenPortfolioRpc,
  waitForRpcConnected,
} from "./helpers";

const appNames: Record<string, string> = {
  "vue-vite": "Vue Solana Example App",
  nuxt: "Nuxt Solana Test App",
};

const HISTORY_PLACEHOLDER_ADDRESS = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";

// Mock the websocket too: the dashboard's live-data panels subscribe on load,
// and an unmocked socket reaches real devnet, whose 503s on CI fail
// `expectNoPageErrors`. Specs that need the harness re-register before
// `page.goto`, and the most recent `routeWebSocket` handler wins.
test.beforeEach(async ({ page }) => {
  if (!isRealRpcRun()) {
    await mockSolanaSubscriptions(page);
  }
});

test("loads the example dashboard and RPC state", async ({ page }, testInfo) => {
  if (isRealRpcRun()) {
    test.setTimeout(60_000);
  }

  await expectNoPageErrors(page, async () => {
    await page.goto("/");
    await expect(page.getByTestId("hero")).toContainText(appNames[testInfo.project.name]);
    await expect(page.getByTestId("plugin-installed")).toHaveText("Yes");
    await expect(page.getByTestId("rpc-cluster")).toHaveText("devnet");
    await expect(page.getByTestId("rpc-endpoint")).toHaveText("https://api.devnet.solana.com");
    await waitForRpcConnected(page);
    await expect(page.getByTestId("rpc-latest-blockhash")).not.toHaveText("Not loaded yet");
  });
});

test("runs direct RPC and balance interactions", async ({ page }) => {
  await page.goto("/");

  await waitForRpcConnected(page);

  await page.getByTestId("load-blockhash").click();
  await expect(page.getByTestId("blockhash-result")).toContainText("Blockhash:");

  await page.getByTestId("refresh-balance").click();

  if (isRealRpcRun()) {
    await expect(page.getByTestId("balance-lamports")).toHaveText(/^\s*Lamports: \d+$/);
    await expect(page.getByTestId("balance-sol")).toContainText("SOL:");
  } else {
    await expect(page.getByTestId("balance-lamports")).toHaveText("Lamports: 1000000000");
    await expect(page.getByTestId("balance-sol")).toHaveText("SOL: 1 SOL");
  }
});

test("keeps wallet and transfer flows safe without a browser wallet", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("wallet-message")).toHaveText(
    "Wallet discovery has not been loaded yet.",
  );
  await expect(page.getByTestId("wallet-count")).toHaveText("0");
  await expect(page.getByTestId("wallet-configured")).toHaveText("No");
  await expect(page.getByTestId("wallet-public-key")).toHaveText("Not connected");
  await expect(page.getByTestId("message-capability")).toHaveText("No");
  await expect(page.getByTestId("sign-message")).toBeDisabled();
  await expect(page.getByTestId("message-disabled-reason")).toHaveText(
    "Select a discovered wallet first.",
  );
  await expect(page.getByTestId("connect-wallet")).toBeDisabled();
  await expect(page.getByTestId("send-transfer")).toBeDisabled();
  await expect(page.getByTestId("transfer-disabled-reason")).toHaveText(
    "Select a discovered wallet first.",
  );

  await page.getByTestId("load-wallets").click();
  await expect(page.getByTestId("wallet-message")).toContainText("No wallets detected.");
  await expect(page.getByTestId("wallet-count")).toHaveText("0");
});

test("restores a wallet left connected after a reload, and forgets it after disconnect", async ({
  page,
}) => {
  await registerMockWallets(page);
  await page.goto("/");

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText(
    "11111111111111111111111111111111",
  );

  // `autoConnect` is off in the example apps: the session the user left
  // connected is restored silently anyway.
  await page.reload();
  await expect(page.getByTestId("selected-wallet")).toHaveText("Mock Signer Wallet");
  await expect(page.getByTestId("wallet-public-key")).toHaveText(
    "11111111111111111111111111111111",
  );

  await page.getByTestId("disconnect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText("Not connected");

  await page.reload();
  await expect(page.getByTestId("selected-wallet")).toHaveText("Mock Signer Wallet");
  await expect(page.getByTestId("wallet-public-key")).toHaveText("Not connected");
});

test("discovers, selects, connects, signs, and disconnects a mocked Wallet Standard wallet", async ({
  page,
}) => {
  await registerMockWallets(page);
  await page.goto("/");

  await page.getByTestId("load-wallets").click();
  await expect(page.getByTestId("wallet-count")).toHaveText("2");

  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await expect(page.getByTestId("selected-wallet")).toHaveText("Mock Signer Wallet");
  await expect(page.getByTestId("wallet-configured")).toHaveText("Yes");

  await page.getByTestId("connect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("message-wallet-ready")).toHaveText("Yes");
  await expect(page.getByTestId("message-capability")).toHaveText("Yes");
  await expect(page.getByTestId("sign-message")).toBeEnabled();

  await page.getByTestId("sign-message").click();
  // The mock wallet signs with a real Ed25519 key so the adapter's client-side
  // verification passes, so the signature is 64 bytes of base64 rather than a
  // fixed byte string.
  await expect(page.getByTestId("message-signature")).toContainText(
    /Signature: [A-Za-z0-9+/]{86}==/,
  );
  await expect(page.getByTestId("signed-message")).toContainText("Signed message:");

  await page.getByTestId("disconnect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText("Not connected");
  await expect(page.getByTestId("message-wallet-ready")).toHaveText("No");
  await expect(page.getByTestId("sign-message")).toBeDisabled();
});

test("derives Kit wallet account signers and signs a message through the adapters", async ({
  page,
}) => {
  await registerMockWallets(page);
  await page.goto("/");

  await expect(page.getByTestId("kit-signer-address")).toHaveText("Not connected");
  await expect(page.getByTestId("kit-signer-sign")).toBeDisabled();
  await expect(page.getByTestId("kit-signer-disabled-reason")).toHaveText(
    "Select a discovered wallet first.",
  );

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();

  await expect(page.getByTestId("kit-signer-address")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("kit-transaction-signer-address")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("kit-sending-signer-address")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("kit-signer-chain")).toHaveText("solana:devnet");
  await expect(page.getByTestId("kit-signer-sign")).toBeEnabled();

  await page.getByTestId("kit-signer-sign").click();

  // Same client-side verification path as `useSignMessage`: the signature is
  // 64 real Ed25519 bytes from the mock wallet, base64-encoded.
  await expect(page.getByTestId("kit-signer-signature")).toContainText(
    /Signature: [A-Za-z0-9+/]{86}==/,
  );
  await expect(page.getByTestId("kit-signer-signature")).not.toContainText("No signature yet");
  await expect(page.getByTestId("kit-signer-signed-message")).toContainText("Signed message:");
});

test("renders unsupported message-signing capability for mocked wallets", async ({ page }) => {
  await registerMockWallets(page);
  await page.goto("/");

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Readonly Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();

  await expect(page.getByTestId("wallet-public-key")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("message-capability")).toHaveText("No");
  await expect(page.getByTestId("sign-message")).toBeDisabled();
  await expect(page.getByTestId("message-disabled-reason")).toHaveText(
    "Selected wallet does not support message signing.",
  );

  await page.getByTestId("disconnect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText("Not connected");
});

test("renders submitted-vs-confirmed transaction state", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("transfer-panel")).toContainText("waits for confirmed commitment");
  await expect(page.getByTestId("transfer-signature")).toHaveText("Signature: No signature yet");
  await expect(page.getByTestId("transfer-confirmation-state")).toHaveText("idle");
  await expect(page.getByTestId("transfer-explorer-link")).toHaveCount(0);
});

test("renders live request and slot subscription data", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Live panels are deterministic only against the RPC mocks");
  }

  const subscriptions = await mockSolanaSubscriptions(page);
  await page.goto("/");

  await expect(page.getByTestId("live-panels")).toBeVisible();

  // useRequest: seeded from mocked getBalance + getVersion.
  await expect(page.getByTestId("request-status")).toHaveText("success");
  await expect(page.getByTestId("request-data")).toContainText("1 SOL");
  await expect(page.getByTestId("request-data")).toContainText("solana-core 2.1.0");

  // useSubscription: slot notifications stream over the mocked websocket.
  await expect(page.getByTestId("subscription-status")).toHaveText("loaded");
  await expect(page.getByTestId("subscription-data")).toContainText("Slot 2400");

  const initialSlotText = await page.getByTestId("subscription-data").textContent();
  subscriptions.pushSlotNotification(24_042, 24_040);
  await expect(page.getByTestId("subscription-data")).toContainText("Slot 24042");
  expect(initialSlotText).not.toContain("24042");

  // Both apps mount the same panels, so the count is app-agnostic.
  expect(subscriptions.openSubscriptionCount()).toBeGreaterThanOrEqual(1);

  // Changing the address re-fires the request; the mock answers identically.
  await page.getByTestId("tracked-address").fill("11111111111111111111111111111111");
  await expect(page.getByTestId("request-status")).toHaveText("success");
  await expect(page.getByTestId("request-data")).toContainText("1 SOL");
});

test("seeds tracked data from the fetch and updates it from notifications", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Live panels are deterministic only against the RPC mocks");
  }

  const subscriptions = await mockSolanaSubscriptions(page);
  await page.goto("/");

  // useTrackedData: seeded by mocked getAccountInfo (42 SOL), then updated by
  // an accountNotification pushed over the mocked websocket.
  await expect(page.getByTestId("tracked-status")).toHaveText("loaded");
  await expect(page.getByTestId("tracked-data")).toContainText("Lamports 42000000000");
  await expect(page.getByTestId("tracked-data")).toContainText("slot 123456");

  subscriptions.pushAccountNotification(43_000_000_000, 123_457);
  await expect(page.getByTestId("tracked-data")).toContainText("Lamports 43000000000");
  await expect(page.getByTestId("tracked-data")).toContainText("slot 123457");
});

test("funds the client payer and sends single and batch transactions", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Client action coverage requires the deterministic RPC and socket mocks");
  }

  const rpc = await mockSolanaSubscriptions(page);

  await page.goto("/");

  // Each `createSolanaPlugin` install runs one connection check (one
  // `getLatestBlockhash`). Two installs mean two wallet subscriptions and two
  // health checks for a single app, so wait for the mocked check to settle and
  // pin the startup checks to exactly one — before any user interaction adds
  // more.
  await expect(page.getByTestId("rpc-status")).toHaveText("connected");
  expect(rpc.rpcMethodCalls().filter((call) => call === "getLatestBlockhash")).toHaveLength(1);

  await expect(page.getByTestId("payer-status")).toHaveText(/^funding required · /);
  await expect(page.getByTestId("payer-fund-result")).toHaveText("Payer not funded");

  await page.getByTestId("payer-fund-button").click();
  await expect(page.getByTestId("payer-status")).toHaveText(/^funded · /);
  await expect(page.getByTestId("payer-fund-result")).toHaveText(/^Payer funded · Signature /);

  await page.getByTestId("send-transaction-button").click();
  await expect(page.getByTestId("send-transaction-status")).toHaveText("sent");
  await expect(page.getByTestId("send-transaction-data")).toHaveText(/^Signature /);
  await expect(page.getByTestId("send-transaction-error")).toHaveCount(0);

  await page.getByTestId("send-transactions-button").click();
  await expect(page.getByTestId("send-transactions-status")).toHaveText("sent");
  await expect(page.getByTestId("send-transactions-data")).toHaveText(/^Signature /);
  await expect(page.getByTestId("send-transactions-error")).toHaveCount(0);

  const calls = rpc.rpcMethodCalls();
  const callCount = (method: string) => calls.filter((call) => call === method).length;

  expect(calls).toEqual(
    expect.arrayContaining([
      "requestAirdrop",
      "getEpochInfo",
      "getLatestBlockhash",
      "getSignatureStatuses",
      "sendTransaction",
      "simulateTransaction",
    ]),
  );
  expect(callCount("requestAirdrop")).toBe(1);
  expect(callCount("getEpochInfo")).toBeGreaterThanOrEqual(2);
  expect(callCount("getLatestBlockhash")).toBeGreaterThanOrEqual(2);
  expect(callCount("getSignatureStatuses")).toBeGreaterThanOrEqual(3);
  expect(callCount("sendTransaction")).toBeGreaterThanOrEqual(2);
  expect(callCount("simulateTransaction")).toBeGreaterThanOrEqual(2);
});

test("signs in with the mocked SIWS wallet and surfaces the account", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "SIWS panel requires the mock wallet");
  }

  await mockSolanaSubscriptions(page);
  await registerMockWallets(page);
  await page.goto("/");

  await expect(page.getByTestId("sign-in-status")).toHaveText("idle");
  await expect(page.getByTestId("sign-in-button")).toBeDisabled();

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();
  await expect(page.getByTestId("wallet-public-key")).toHaveText(
    "11111111111111111111111111111111",
  );

  await expect(page.getByTestId("sign-in-button")).toBeEnabled();
  await page.getByTestId("sign-in-button").click();

  await expect(page.getByTestId("sign-in-status")).toHaveText("signed-in");
  await expect(page.getByTestId("sign-in-result")).toContainText(
    "Signed in as 11111111111111111111111111111111",
  );
});

test("demonstrates stale-while-revalidate across SWR card remounts", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Live panels are deterministic only against the RPC mocks");
  }

  await mockSolanaSubscriptions(page);
  await page.goto("/");

  // First mount: fetching -> success with request #1.
  await expect(page.getByTestId("swr-status")).toHaveText("success");
  await expect(page.getByTestId("swr-data")).toContainText("Request #1");

  // Hide and re-show: the card remounts, shows the cached value immediately,
  // then revalidates into request #2.
  await page.getByTestId("swr-toggle").click();
  await expect(page.getByTestId("swr-data")).toHaveText("Card hidden");

  await page.getByTestId("swr-toggle").click();
  await expect(page.getByTestId("swr-data")).toContainText("Request #1");
  await expect(page.getByTestId("swr-data")).toContainText("Request #2");
});

test("runs the mock transaction helper", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("mock-transaction-signature")).toHaveText(
    "Signature: No signature yet",
  );
  await page.getByTestId("run-mock-transaction").click();
  await expect(page.getByTestId("mock-transaction-signature")).toContainText(
    "Signature: mock-transaction-",
  );
});

test("simulates a demo transaction without submitting it", async ({ page }) => {
  await page.goto("/");

  await waitForRpcConnected(page);
  await expect(page.getByTestId("simulate-status")).toHaveText("idle");
  await expect(page.getByTestId("simulate-result")).toHaveText("No simulation yet");

  await page.getByTestId("simulate-button").click();

  await expect(page.getByTestId("simulate-status")).toHaveText("simulated");
  await expect(page.getByTestId("simulate-err")).toHaveText("none");
  await expect(page.getByTestId("simulate-result")).toContainText("err: none");

  if (!isRealRpcRun()) {
    await expect(page.getByTestId("simulate-fee")).toHaveText("5000");
    await expect(page.getByTestId("simulate-units")).toHaveText("150");
    await expect(page.getByTestId("simulate-result")).toContainText("1 log(s)");
  } else {
    await expect(page.getByTestId("simulate-fee")).not.toHaveText("—");
    await expect(page.getByTestId("simulate-units")).not.toHaveText("—");
  }
});

test("applies a capped compute budget to a displayed message without sending", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Budget assertions require the deterministic RPC mock");
  }

  const rpc = await mockSolanaSubscriptions(page);

  await page.goto("/");
  await waitForRpcConnected(page);

  await expect(page.getByTestId("compute-budget-panel")).toBeVisible();
  await expect(page.getByTestId("compute-budget-status")).toHaveText("idle");
  await expect(page.getByTestId("compute-budget-result")).toHaveText("No budget yet");
  await expect(page.getByTestId("compute-budget-message")).toHaveText("No message yet");

  await page.getByTestId("compute-budget-button").click();

  await expect(page.getByTestId("compute-budget-simulation-status")).toHaveText("simulated");
  await expect(page.getByTestId("compute-budget-status")).toHaveText("computed");
  await expect(page.getByTestId("compute-budget-result")).toContainText("limit: 180");
  await expect(page.getByTestId("compute-budget-result")).toContainText("price: 10000");
  await expect(page.getByTestId("compute-budget-result")).toContainText(
    "estimated fee: 5002 lamports",
  );
  await expect(page.getByTestId("compute-budget-message")).toContainText("version: 0");
  await expect(page.getByTestId("compute-budget-message")).toContainText("limit: 180");
  await expect(page.getByTestId("compute-budget-message")).toContainText("price: 10000");

  const calls = rpc.rpcMethodCalls();
  expect(calls).toContain("simulateTransaction");
  expect(calls).not.toContain("sendTransaction");
});

test("lists transaction history and appends older pages", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "History pagination requires the deterministic RPC mock");
  }

  await registerMockWallets(page);
  await page.goto("/");
  await waitForRpcConnected(page);

  await expect(page.getByTestId("history-panel")).toBeVisible();
  await expect(page.getByTestId("history-source")).toContainText(HISTORY_PLACEHOLDER_ADDRESS);
  await expect(page.getByTestId("history-status")).toHaveText("loaded");
  await expect(page.getByTestId("history-empty")).toHaveText("No transactions yet");
  await expect(page.getByTestId("history-load-more")).toBeDisabled();

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();

  await expect(page.getByTestId("history-source")).toHaveText("11111111111111111111111111111111");
  await expect(page.getByTestId("history-empty")).toHaveText("1 transaction loaded");
  await expect(page.getByTestId("history-item")).toHaveCount(1);
  await expect(page.getByTestId("history-item").first()).toContainText("slot 123456");
  await expect(page.getByTestId("history-item").first()).toContainText("success");
  await expect(page.getByTestId("history-load-more")).toBeEnabled();

  await page.getByTestId("history-load-more").click();

  await expect(page.getByTestId("history-item")).toHaveCount(2);
  await expect(page.getByTestId("history-empty")).toHaveText("2 transactions loaded");
  // The mock returns one item per requested page, so a full page still leaves
  // `hasMore` true even though the next page is empty.
  await expect(page.getByTestId("history-load-more")).toBeEnabled();

  await page.getByTestId("history-load-more").click();

  await expect(page.getByTestId("history-item")).toHaveCount(2);
  await expect(page.getByTestId("history-load-more")).toBeDisabled();
});

test("joins a failed simulation and history error into an explainable report", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Diagnostics assertions require the deterministic RPC mock");
  }

  const rpc = await mockFailedTransactionRpc(page);
  await registerMockWallets(page);
  await page.goto("/");
  await waitForRpcConnected(page);

  await expect(page.getByTestId("diagnostics-panel")).toBeVisible();
  await expect(page.getByTestId("diagnostics-status")).toHaveText("idle");
  await expect(page.getByTestId("diagnostics-summary")).toHaveText("No report yet");

  await page.getByTestId("load-wallets").click();
  await page.getByRole("button", { name: /Mock Signer Wallet/ }).click();
  await page.getByTestId("connect-wallet").click();

  await page.getByTestId("diagnostics-button").click();

  await expect(page.getByTestId("diagnostics-status")).toHaveText("built");
  await expect(page.getByTestId("diagnostics-code")).toContainText("InstructionError");
  await expect(page.getByTestId("diagnostics-summary")).toContainText("failed");
  await expect(page.getByTestId("diagnostics-details")).toContainText("programs: Memo app");
  await expect(page.getByTestId("diagnostics-details")).toContainText(
    "sources: history, simulation, labels",
  );
  await expect(page.getByTestId("diagnostics-suggestions")).toContainText("app-supplied labels");
  await expect(page.getByTestId("diagnostics-suggestions")).toContainText(
    "custom code 7 from Memo app (instruction 0)",
  );
  await expect(page.getByTestId("diagnostics-error")).toBeVisible();
  await expect(page.getByTestId("diagnostics-error")).toContainText("InstructionError");

  const diagnosticsCalls = rpc.rpcMethodCalls();
  expect(diagnosticsCalls).toContain("simulateTransaction");
  expect(diagnosticsCalls).not.toContain("getTransaction");
  expect(diagnosticsCalls).not.toContain("sendTransaction");
});

test("aggregates a token portfolio and surfaces malformed account data", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Portfolio assertions require the deterministic RPC mock");
  }

  const rpc = await mockTokenPortfolioRpc(page);

  await page.goto("/");
  await waitForRpcConnected(page);

  await expect(page.getByTestId("token-portfolio-panel")).toBeVisible();
  await expect(page.getByTestId("token-portfolio-status")).toHaveText("success");
  await expect(page.getByTestId("token-portfolio-item")).toHaveCount(3);
  await expect(page.getByTestId("token-portfolio-item").nth(0)).toContainText(
    "1.5 EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  );
  await expect(page.getByTestId("token-portfolio-item").nth(1)).toContainText(
    "0.25 EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  );
  await expect(page.getByTestId("token-portfolio-item").nth(2)).toContainText(
    "0 So11111111111111111111111111111111111111112",
  );
  await expect(page.getByTestId("token-portfolio-totals")).toContainText("accounts: 3");
  await expect(page.getByTestId("token-portfolio-totals")).toContainText("mints: 2");

  await expect(page.getByTestId("token-portfolio-broken-status")).toHaveText("error");
  await expect(page.getByTestId("token-portfolio-broken-error")).toContainText("RPC_FAILURE");

  const callsBeforeRefresh = rpc.rpcMethodCalls();
  expect(callsBeforeRefresh.filter((method) => method === "getTokenAccountsByOwner")).toHaveLength(
    2,
  );
  expect(callsBeforeRefresh).toContain("getMultipleAccounts");
  expect(callsBeforeRefresh).not.toContain("sendTransaction");

  await page.getByTestId("token-portfolio-refresh").click();

  await expect(page.getByTestId("token-portfolio-status")).toHaveText("success");
  const callsAfterRefresh = rpc.rpcMethodCalls();
  expect(callsAfterRefresh.filter((method) => method === "getTokenAccountsByOwner")).toHaveLength(
    3,
  );
  expect(callsAfterRefresh.filter((method) => method === "getMultipleAccounts")).toHaveLength(2);
  expect(callsAfterRefresh).not.toContain("sendTransaction");
});

test("decodes program accounts and events without sending a transaction", async ({ page }) => {
  if (isRealRpcRun()) {
    test.skip(true, "Program-client assertions require the deterministic RPC mock");
  }

  const rpc = await mockSolanaSubscriptions(page);
  const programId = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

  await page.goto("/");
  await waitForRpcConnected(page);

  await expect(page.getByTestId("program-client-panel")).toBeVisible();
  await expect(page.getByTestId("program-account-status")).toHaveText("loaded");
  await expect(page.getByTestId("program-account-data")).toHaveText("0");
  await expect(page.getByTestId("program-account-slot")).toHaveText("123456");

  const callsBeforePush = rpc.rpcMethodCalls();
  expect(callsBeforePush).toContain("getAccountInfo");
  expect(callsBeforePush).not.toContain("sendTransaction");

  // The stream is opened on mount; push until it is listening rather than
  // racing the websocket subscribe round trip.
  await expect
    .poll(async () => {
      rpc.pushLogsNotification(
        [`Program ${programId} invoke [1]`, "Program data: AQ==", `Program ${programId} success`],
        MOCK_SIGNATURE,
        123458,
      );
      return page.getByTestId("program-events-data").textContent();
    })
    .toContain("1");
  await expect(page.getByTestId("program-events-status")).toHaveText("loaded");

  const getAccountInfoCallsBeforeRefresh = rpc
    .rpcMethodCalls()
    .filter((method) => method === "getAccountInfo").length;
  await page.getByTestId("program-account-refresh").click();
  await expect(page.getByTestId("program-account-status")).toHaveText("loaded");

  await expect
    .poll(() => rpc.rpcMethodCalls().filter((method) => method === "getAccountInfo").length)
    .toBeGreaterThan(getAccountInfoCallsBeforeRefresh);
  expect(rpc.rpcMethodCalls()).not.toContain("sendTransaction");
});

test("creates a Solana Pay request, renders a QR code, and verifies settlement", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByTestId("pay-disabled-reason")).toHaveText(
    "Enter a valid recipient address.",
  );
  await expect(page.getByTestId("create-pay-request")).toBeDisabled();

  await page.getByTestId("pay-recipient").fill("11111111111111111111111111111111");
  await page.getByTestId("pay-amount").fill("0.001");
  await page.getByTestId("pay-label").fill("Example store");
  await page.getByTestId("pay-message").fill("Order 1042");
  await page.getByTestId("pay-memo").fill("order-1042");

  await page.getByTestId("create-pay-request").click();

  await expect(page.getByTestId("pay-request-url")).toContainText(
    "solana:11111111111111111111111111111111",
  );
  await expect(page.getByTestId("pay-request-url")).toContainText("amount=0.001");
  await expect(page.getByTestId("pay-request-url")).toContainText("label=Example+store");
  await expect(page.getByTestId("pay-reference")).not.toHaveText("No reference yet");
  await expect(page.getByTestId("pay-parsed-recipient")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("pay-parsed-amount")).toHaveText("0.001 SOL");
  await expect(page.getByTestId("pay-parsed-label")).toHaveText("Example store");
  await expect(page.getByTestId("pay-parsed-memo")).toHaveText("order-1042");
  await expect(page.getByTestId("pay-reference-count")).toHaveText("1");
  await expect(page.getByTestId("pay-qr").locator("svg")).toBeVisible();

  // Settlement checks need a successful `getSignaturesForAddress` lookup to
  // distinguish "not paid" (expired/pending) from an RPC failure. Public
  // devnet rate-limits CI runners (429), so those exact statuses are only
  // deterministic against the RPC mocks — see the live-panel specs above.
  // Keep the request/QR/parsing assertions above in both modes, but assert the
  // RPC-dependent statuses only in mock runs.
  if (!isRealRpcRun()) {
    await page.getByTestId("verify-payment").click();
    const verification = page.getByTestId("pay-verification");
    await expect(verification).toContainText("expired");
    await expect(verification).toContainText("no");

    // The non-verifying status read only reports pending/found/error.
    await page.getByTestId("toggle-payment-watch").click();
    await expect(page.getByTestId("pay-polling-status")).toHaveText("pending");
    await page.getByTestId("toggle-payment-watch").click();
    await expect(page.getByTestId("pay-polling-status")).toHaveText("not polling");
  }

  await page.getByTestId("reset-pay-request").click();
  await expect(page.getByTestId("pay-request-url")).toHaveText("No request yet");
  await expect(page.getByTestId("pay-reference")).toHaveText("No reference yet");
  await expect(page.getByTestId("pay-qr")).toHaveCount(0);
});

test("validates a pasted Solana Pay URL and previews it without sending", async ({ page }) => {
  await page.goto("/");

  await page.getByTestId("scan-url-input").fill("https://example.com");
  await page.getByTestId("validate-payment-url").click();
  await expect(page.getByTestId("scanner-error")).toContainText("protocol invalid");

  const paymentUrl =
    "solana:11111111111111111111111111111111?amount=0.001&label=Example+store&message=Order+1042&memo=order-1042";
  await page.getByTestId("scan-url-input").fill(paymentUrl);
  await page.getByTestId("validate-payment-url").click();

  await expect(page.getByTestId("scanner-preview")).toBeVisible();
  await expect(page.getByTestId("scanner-error")).toHaveCount(0);
  await expect(page.getByTestId("scanner-kind")).toHaveText("transfer request");
  await expect(page.getByTestId("scanner-recipient")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("scanner-amount")).toHaveText("0.001 SOL");
  await expect(page.getByTestId("scanner-label")).toHaveText("Example store");
  await expect(page.getByTestId("scanner-message")).toHaveText("Order 1042");
  await expect(page.getByTestId("scanner-memo")).toHaveText("order-1042");
  await expect(page.getByTestId("scanner-open-wallet")).toHaveAttribute("href", /^solana:/);
});

async function mockQrCamera(page: Page) {
  await page.addInitScript(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    canvas.getContext("2d")?.fillRect(0, 0, 64, 64);

    const stream = canvas.captureStream(5);
    Object.defineProperty(window, "__mockQrValue", { writable: true, value: null });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => stream },
    });
    Object.defineProperty(window, "BarcodeDetector", {
      configurable: true,
      value: class {
        static async getSupportedFormats() {
          return ["qr_code"];
        }

        async detect() {
          const value = (window as unknown as { __mockQrValue: string | null }).__mockQrValue;
          return value ? [{ rawValue: value }] : [];
        }
      },
    });
  });
}

test("scans a mocked QR code through the camera path", async ({ page }) => {
  await mockQrCamera(page);

  await page.goto("/");
  await page.evaluate(() => {
    (window as unknown as { __mockQrValue: string }).__mockQrValue =
      "solana:11111111111111111111111111111111?amount=0.0005&label=Coffee";
  });

  await page.getByTestId("start-scanner").click();
  await expect(page.getByTestId("scanner-status")).toHaveText("scanning");
  await expect(page.getByTestId("scanner-recipient")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("scanner-amount")).toHaveText("0.0005 SOL");
  await expect(page.getByTestId("scanner-label")).toHaveText("Coffee");
  // The camera closes once a payment URL is read.
  await expect(page.getByTestId("scanner-status")).toHaveText("idle");
});

test("scans through a custom decoder when the browser detector misses", async ({ page }) => {
  await mockQrCamera(page);

  await page.goto("/");
  await page.getByTestId("start-scanner-custom-decoder").click();

  await expect(page.getByTestId("scanner-recipient")).toHaveText(
    "11111111111111111111111111111111",
  );
  await expect(page.getByTestId("scanner-amount")).toHaveText("0.0007 SOL");
  await expect(page.getByTestId("scanner-label")).toHaveText("Custom decoder");
  await expect(page.getByTestId("scanner-status")).toHaveText("idle");
});

async function registerMockWallets(page: Page) {
  await page.addInitScript(() => {
    const wallets = [
      createMockWallet("Mock Signer Wallet", true),
      createMockWallet("Mock Readonly Wallet", false),
    ];

    for (const wallet of wallets) {
      window.addEventListener("wallet-standard:app-ready", (event) => {
        const detail = (event as CustomEvent<{ register(wallet: unknown): void }>).detail;
        detail.register(wallet);
      });
      window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: wallet }));
    }

    function createMockWallet(name: string, canSignMessage: boolean) {
      let keyPairPromise: Promise<CryptoKeyPair> | undefined;

      // Generated on first use so the init script can stay synchronous. The
      // adapter verifies every message/sign-in signature against the account's
      // public key, so the mock has to sign for real rather than return a fixed
      // byte string.
      const getKeyPair = () => {
        keyPairPromise ??= crypto.subtle
          .generateKey("Ed25519", true, ["sign", "verify"])
          .then((keyPair) => keyPair as CryptoKeyPair);
        return keyPairPromise;
      };
      const getPublicKey = async () =>
        new Uint8Array(await crypto.subtle.exportKey("raw", (await getKeyPair()).publicKey));
      const sign = async (message: Uint8Array) =>
        new Uint8Array(
          await crypto.subtle.sign("Ed25519", (await getKeyPair()).privateKey, message),
        );

      // The address stays the all-zero one the specs assert on; verification
      // only looks at `publicKey`, which tracks the signing key pair.
      const account = {
        address: "11111111111111111111111111111111",
        publicKey: new Uint8Array(32),
        chains: ["solana:devnet"],
        features: [],
      };

      const wallet = {
        version: "1.0.0",
        name,
        icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=",
        chains: ["solana:devnet"],
        accounts: [] as (typeof account)[],
        features: {
          "standard:connect": {
            version: "1.0.0",
            connect: async () => {
              account.publicKey = await getPublicKey();
              wallet.accounts = [account];
              return { accounts: wallet.accounts };
            },
          },
          "standard:disconnect": {
            version: "1.0.0",
            disconnect: async () => {
              wallet.accounts = [];
            },
          },
          "standard:events": {
            version: "1.0.0",
            on: () => () => undefined,
          },
        } as Record<string, unknown>,
      };

      if (canSignMessage) {
        wallet.features["solana:signMessage"] = {
          version: "1.0.0",
          signMessage: async ({ message }: { message: Uint8Array }) => [
            { signedMessage: message, signature: await sign(message) },
          ],
        };
        wallet.features["solana:signIn"] = {
          version: "1.0.0",
          signIn: async (input?: { domain?: string; statement?: string }) => {
            void input;

            const signedMessage = new TextEncoder().encode("Welcome to Vue Solana");

            return [
              {
                account: {
                  ...account,
                  publicKey: await getPublicKey(),
                  label: "Mock Signer Wallet",
                },
                signedMessage,
                signature: await sign(signedMessage),
                signatureType: "ed25519",
              },
            ];
          },
        };
      }

      return wallet;
    }
  });
}
