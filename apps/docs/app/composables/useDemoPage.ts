import { computed, shallowRef } from "vue";
import { formatError } from "./demo/errors";
import { packageVersions } from "./demo/packageVersions";
import { useDemoMessageSigning } from "./demo/useDemoMessageSigning";
import { useDemoLiveData } from "./demo/useDemoLiveData";
import { useDemoTransfer } from "./demo/useDemoTransfer";
import { useDemoTokenAccounts } from "./demo/useDemoTokenAccounts";
import { useDemoWallet } from "./demo/useDemoWallet";
import { useDemoClientSend } from "./demo/useDemoClientSend";
import { useDirectBlockhash } from "./demo/useDirectBlockhash";
import { useMockTransactionDemo } from "./demo/useMockTransactionDemo";
import { useDemoSimulateTransaction } from "./demo/useDemoSimulateTransaction";
import { useDemoSendPolicy } from "./demo/useDemoSendPolicy";
import { useDemoWalletAccountSigners } from "./demo/useDemoWalletAccountSigners";

export function useDemoPage() {
  const { t } = useI18n();
  const solana = useSolana();
  const rpc = useSolanaRpc();
  const balanceAddress = shallowRef("11111111111111111111111111111111");
  const balance = useSolanaBalance(balanceAddress);
  const directConnection = useDirectBlockhash();
  const mockTransactionDemo = useMockTransactionDemo();
  const simulateTransactionDemo = useDemoSimulateTransaction();
  const sendPolicyDemo = useDemoSendPolicy();
  const messageSigning = useDemoMessageSigning();
  const walletAccountSigners = useDemoWalletAccountSigners();
  const transfer = useDemoTransfer();
  const demoWallet = useDemoWallet();
  const tokenAccounts = useDemoTokenAccounts();
  const liveData = useDemoLiveData();
  const clientSend = useDemoClientSend();
  const signIn = useSolanaSignIn();

  const pluginInstalled = computed(() => Boolean(solana.client && solana.endpoint));
  const balanceInSol = computed(() => {
    if (balance.balance.value === null) {
      return t("demo.fallback.noBalance");
    }

    return `${balance.balance.value / 1_000_000_000} SOL`;
  });
  const balanceError = computed(() => formatError(balance.error.value));
  const signInErrorText = computed(() =>
    signIn.error.value instanceof Error ? signIn.error.value.message : "",
  );

  return {
    balance,
    balanceAddress,
    balanceError,
    balanceInSol,
    ...demoWallet,
    ...directConnection,
    ...liveData,
    ...messageSigning,
    ...walletAccountSigners,
    ...mockTransactionDemo,
    ...simulateTransactionDemo,
    ...sendPolicyDemo,
    packageVersions,
    pluginInstalled,
    rpc,
    signIn,
    signInErrorText,
    ...tokenAccounts,
    ...transfer,
    ...clientSend,
  };
}
