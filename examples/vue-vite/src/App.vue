<script setup lang="ts">
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";
import BalancePanel from "./components/panels/BalancePanel.vue";
import ComputeBudgetPanel from "./components/panels/ComputeBudgetPanel.vue";
import DirectRpcPanel from "./components/panels/DirectRpcPanel.vue";
import MessageSigningPanel from "./components/panels/MessageSigningPanel.vue";
import MockTransactionPanel from "./components/panels/MockTransactionPanel.vue";
import RpcStatusPanel from "./components/panels/RpcStatusPanel.vue";
import SimulateTransactionPanel from "./components/panels/SimulateTransactionPanel.vue";
import TransactionHistoryPanel from "./components/panels/TransactionHistoryPanel.vue";
import TransactionDiagnosticsPanel from "./components/panels/TransactionDiagnosticsPanel.vue";
import TokenPortfolioPanel from "./components/panels/TokenPortfolioPanel.vue";
import ProgramClientPanel from "./components/panels/ProgramClientPanel.vue";
import SolanaPayPanel from "./components/panels/SolanaPayPanel.vue";
import SolanaPayScannerPanel from "./components/panels/SolanaPayScannerPanel.vue";
import TransferPanel from "./components/panels/TransferPanel.vue";
import WalletPanel from "./components/panels/WalletPanel.vue";
import WalletAccountSignersPanel from "./components/panels/WalletAccountSignersPanel.vue";
import LiveDataPanels from "./components/LiveDataPanels.vue";

installSolanaBufferPolyfill();
</script>

<template>
  <main class="dashboard">
    <section class="hero panel" data-testid="hero">
      <p class="eyebrow">Vue Solana Example App</p>
      <h1>Composable Example Dashboard</h1>
      <p>
        This screen demonstrates the current Vue Solana library features from one place: plugin
        injection, RPC status, direct connection calls, balance lookup, browser wallet discovery,
        generic transaction state, and real devnet transfers.
      </p>
    </section>

    <RpcStatusPanel />
    <DirectRpcPanel />
    <BalancePanel />
    <WalletPanel />
    <MockTransactionPanel />
    <SimulateTransactionPanel />
    <ComputeBudgetPanel />
    <TransactionHistoryPanel />
    <TransactionDiagnosticsPanel />
    <TokenPortfolioPanel />
    <ProgramClientPanel />
    <MessageSigningPanel />
    <WalletAccountSignersPanel />
    <TransferPanel />

    <SolanaPayPanel />
    <SolanaPayScannerPanel />

    <LiveDataPanels />
  </main>
</template>

<style scoped>
.dashboard {
  width: min(1180px, 100%);
  margin: 0 auto;
  padding: clamp(1rem, 4vw, 2.5rem);
  display: grid;
  gap: 1rem;
}

.hero {
  padding: clamp(1.25rem, 5vw, 2rem);
  background:
    radial-gradient(circle at top left, hsla(160, 100%, 37%, 0.22), transparent 34rem),
    var(--color-background-soft);
}

.hero h1 {
  margin: 0 0 0.75rem;
  color: var(--color-heading);
  font-size: clamp(2rem, 9vw, 4rem);
  font-weight: 700;
  line-height: 1.1;
}

@media (min-width: 860px) {
  .dashboard {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hero {
    grid-column: 1 / -1;
  }
}

@media (min-width: 1180px) {
  .dashboard {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .hero {
    grid-column: 1 / -1;
  }
}
</style>
