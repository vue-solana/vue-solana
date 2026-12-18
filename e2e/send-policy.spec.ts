import { expect, test } from "@playwright/test";
import { isRealRpcRun, mockSolanaRpc, mockSolanaSubscriptions } from "./helpers";

test.skip(isRealRpcRun(), "The send-policy spec asserts against a mocked RPC response.");

test.beforeEach(async ({ page }) => {
  await mockSolanaSubscriptions(page);
});

test("resolves a read-only send policy without sending", async ({ page }) => {
  const rpc = await mockSolanaRpc(page);
  await page.goto("/");

  await expect(page.getByTestId("send-policy-status")).toHaveText("status: idle");
  await page.getByTestId("compute-budget-button").click();

  await expect(page.getByTestId("compute-budget-status")).toHaveText("computed");
  await expect(page.getByTestId("send-policy-status")).toHaveText("status: resolved");
  await expect(page.getByTestId("send-policy-result")).toContainText("confirmation: confirmed");
  await expect(page.getByTestId("send-policy-result")).toContainText("lifetime:");
  await expect(page.getByTestId("send-policy-notes")).toContainText("advisory");
  expect(rpc.methodCalls().filter((method) => method === "sendTransaction")).toEqual([]);
});
