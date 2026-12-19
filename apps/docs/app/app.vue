<script setup lang="ts">
import { queryCollectionNavigation, useSearchCollection } from "#imports";

const { locale, locales, t } = useI18n();

const htmlLang = computed(() => {
  const currentLocale = locales.value.find(
    (availableLocale) => availableLocale.code === locale.value,
  );

  return currentLocale?.language ?? locale.value;
});

const { data: navigation } = await useAsyncData("content-navigation", async () => {
  try {
    return await queryCollectionNavigation("content");
  } catch {
    return [];
  }
});

const { search, status: searchStatus } = useSearchCollection("content");

const localePrefix = computed(() => (locale.value === "en" ? "" : `/${locale.value}`));

// Locale pages are served under `/<code>/…`, the default locale is unprefixed.
// Derived from the configured locales so a new locale needs no second edit.
const nonDefaultLocalePrefixes = computed(() =>
  (locales.value ?? [])
    .map((availableLocale: unknown) => {
      if (typeof availableLocale === "string") return availableLocale;
      if (availableLocale && typeof availableLocale === "object" && "code" in availableLocale) {
        const code = (availableLocale as { code?: unknown }).code;
        return typeof code === "string" ? code : "";
      }
      return "";
    })
    .filter((code): code is string => Boolean(code) && code !== "en")
    .map((code) => `/${code}`),
);

// `SearchCollectionOptions` and `SearchResult` only exist in subpaths `@nuxt/content`
// does not export, so the signature is taken from `search` instead of imported.
const searchCurrentLocale = async (...args: Parameters<typeof search>) => {
  const results = await search(...args);
  if (!Array.isArray(results)) {
    return [];
  }
  return results.filter((result) => {
    const [segment = ""] = (result?.id ?? "").split("#");
    const prefix = localePrefix.value ?? "";
    return prefix
      ? segment.startsWith(`${prefix}/`) || segment === prefix
      : !nonDefaultLocalePrefixes.value.some(
          (other) => segment === other || segment.startsWith(`${other}/`),
        );
  });
};

useHead({
  htmlAttrs: {
    lang: () => htmlLang.value,
  },
});
</script>

<template>
  <UApp>
    <NuxtRouteAnnouncer />
    <DocsAppShell>
      <NuxtPage />
    </DocsAppShell>
    <UContentSearch
      :navigation="navigation ?? []"
      :search="searchCurrentLocale"
      :search-status="searchStatus"
      :color-mode="false"
      :placeholder="t('search.placeholder')"
    />
  </UApp>
</template>
