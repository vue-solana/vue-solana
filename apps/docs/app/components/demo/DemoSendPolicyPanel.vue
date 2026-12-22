<script setup lang="ts">
type Budget = {
  mode: string;
  source: string;
  computeUnitLimit: number;
  computeUnitPriceMicroLamports: bigint | number;
  estimatedFeeLamports: bigint | number;
  capped: boolean;
  cappedBy: readonly string[];
};

type Lifetime = {
  status: string;
  blocksRemaining?: bigint | number;
};

defineProps<{
  budget?: Budget | null;
  confirmation?: string | null;
  error?: string | null;
  lifetime?: Lifetime | null;
  loading: boolean;
  notes?: readonly string[];
  status: string;
}>();

const emit = defineEmits<{
  run: [];
}>();
</script>

<template>
  <DemoPanel
    eyebrow="useSolanaSendPolicy"
    :title="$t('demo.sendPolicy.title')"
    :status="
      $t(
        `demo.status.${status === 'resolving' ? 'loading' : status === 'resolved' ? 'success' : status}`,
        status,
      )
    "
    :status-color="status === 'error' ? 'error' : status === 'resolved' ? 'success' : 'neutral'"
  >
    <p class="mb-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
      {{ $t("demo.sendPolicy.description") }}
    </p>

    <DemoDataGrid
      compact
      :items="[
        {
          label: $t('demo.sendPolicy.labels.feeBudget'),
          value: budget ? budget.mode + ' · ' + budget.source : $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.computeUnitLimit'),
          value: budget ? String(budget.computeUnitLimit) : $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.computeUnitPrice'),
          value: budget
            ? String(budget.computeUnitPriceMicroLamports)
            : $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.estimatedFee'),
          value: budget
            ? String(budget.estimatedFeeLamports) + ' ' + $t('demo.simulateTransaction.lamports')
            : $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.lifetime'),
          value: lifetime
            ? lifetime.status +
              (lifetime.blocksRemaining != null ? ' · ' + String(lifetime.blocksRemaining) : '')
            : $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.confirmation'),
          value: confirmation ?? $t('demo.fallback.notLoaded'),
        },
        {
          label: $t('demo.sendPolicy.labels.cappedBy'),
          value: budget
            ? budget.cappedBy.join(', ') || $t('demo.sendPolicy.noCaps')
            : $t('demo.fallback.notLoaded'),
        },
      ]"
    />

    <div
      v-if="notes?.length"
      class="mb-4 rounded-2xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700 dark:bg-slate-950/45"
    >
      <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
        {{ $t("demo.sendPolicy.labels.notes") }}
      </p>
      <ul
        class="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-700 dark:text-slate-200"
      >
        <li v-for="(note, index) in notes" :key="index">{{ note }}</li>
      </ul>
    </div>

    <UButton type="button" :loading="loading" color="primary" variant="soft" @click="emit('run')">
      {{ $t("demo.sendPolicy.run") }}
    </UButton>

    <UAlert v-if="error" class="mt-4" color="error" variant="subtle" :description="error" />
  </DemoPanel>
</template>
