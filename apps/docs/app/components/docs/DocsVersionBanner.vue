<script setup lang="ts">
import type { DocsVersion } from "~/utils/docsVersions";
import { getCurrentDocsVersion, resolveDocsVersionPath } from "~/utils/docsVersions";

defineProps<{
  version: DocsVersion;
}>();

const route = useRoute();
const { t } = useI18n();

const latestPath = computed(() => {
  const latest = getCurrentDocsVersion("latest");
  return resolveDocsVersionPath(route.fullPath, latest);
});
</script>

<template>
  <div class="border-b border-warning/30 bg-warning/10">
    <UContainer class="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm text-highlighted">
        <span class="font-medium">
          {{ t("navigation.version.archivedBannerTitle", { version: version.label }) }}
        </span>
        <span class="text-muted">
          {{ " "
          }}{{ t("navigation.version.archivedBannerBody", { packageLine: version.packageLine }) }}
        </span>
      </p>
      <UButton
        :to="latestPath"
        color="neutral"
        variant="outline"
        size="xs"
        icon="i-lucide-arrow-up-right"
        :label="t('navigation.version.viewLatest')"
      />
    </UContainer>
  </div>
</template>
