<script setup lang="ts">
const { t } = useI18n();

useSeoMeta({
  title: () => `${t("landing.title")} - Vue Solana`,
  description: () => t("landing.description"),
  ogTitle: () => `${t("landing.title")} - Vue Solana`,
  ogDescription: () => t("landing.description"),
  ogSiteName: "Vue Solana",
  ogType: "website",
  twitterCard: "summary_large_image",
  twitterTitle: () => `${t("landing.title")} - Vue Solana`,
  twitterDescription: () => t("landing.description"),
});

defineOgImage("ImageDocs", {
  title: () => t("landing.title"),
  description: () => t("landing.description"),
  section: "Vue Solana",
});
</script>

<template>
  <LandingPage />
</template>
