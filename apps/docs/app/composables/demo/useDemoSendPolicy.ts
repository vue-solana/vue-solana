import {
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createTransactionMessage,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
  type TransactionMessage,
} from "@vue-solana/nuxt/kit";
import { computed } from "vue";
import { formatError } from "./errors";

const MEMO_PROGRAM_ADDRESS = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
// Simulation validates the fee payer. The system program (111…111) is not a
// spendable account and returns InvalidAccountForFee. This funded devnet
// validator identity is only a fee-payer fixture; `sigVerify: false` means no
// signature is required and the transaction is never submitted.
const DEMO_FEE_PAYER: Address = address("dv3qDFk1DTF36Z62bNvrCXe9sKATA6xvVy6A798xxAS");

function buildMemoInstruction(note: string): Instruction {
  return {
    programAddress: MEMO_PROGRAM_ADDRESS,
    accounts: [],
    data: new TextEncoder().encode(note),
  } as Instruction;
}

export function useDemoSendPolicy() {
  const { client } = useSolanaClient();
  const simulation = useSolanaSimulateTransaction();

  // These are plain locals, not refs: `useSendPolicy()` auto-applies when a
  // reactive source changes, and this demo wants one explicit apply per click.
  let policyMessage: TransactionMessage | null = null;
  let simulationResult = simulation.data.value;
  let currentBlockHeight: bigint | null = null;

  const sendPolicy = useSolanaSendPolicy(
    () => policyMessage,
    {
      fee: { mode: "standard", computeUnitBufferPercent: 20, maxLamports: 10_000n },
      confirmation: "confirmed",
    },
    {
      simulationResult: () => simulationResult,
      currentBlockHeight: () => currentBlockHeight,
    },
  );

  const sendPolicyError = computed(() => {
    return formatError(sendPolicy.error.value) ?? formatError(simulation.error.value);
  });

  async function runSendPolicy() {
    policyMessage = null;
    simulationResult = null;
    currentBlockHeight = null;
    sendPolicy.reset();

    const [{ value: latestBlockhash }, blockHeight] = await Promise.all([
      client.rpc.getLatestBlockhash().send(),
      client.rpc.getBlockHeight().send(),
    ]);
    const transactionMessage = appendTransactionMessageInstruction(
      buildMemoInstruction("Hello from @vue-solana send policy"),
      setTransactionMessageLifetimeUsingBlockhash(
        latestBlockhash,
        setTransactionMessageFeePayer(DEMO_FEE_PAYER, createTransactionMessage({ version: 0 })),
      ),
    );
    const transaction = new Uint8Array(
      getTransactionEncoder().encode(compileTransaction(transactionMessage)),
    );

    await simulation.execute(transaction, { sigVerify: false });

    simulationResult = simulation.data.value;
    currentBlockHeight = blockHeight;
    policyMessage = transactionMessage;
    await sendPolicy.apply();
  }

  return {
    runSendPolicy,
    sendPolicy,
    sendPolicyError,
  };
}
