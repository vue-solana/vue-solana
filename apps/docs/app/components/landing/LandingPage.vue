<script setup lang="ts">
import { $fetch, useLazyAsyncData } from "#imports";

const { t, tm, rt } = useI18n();
const localePath = useLocalePath();

type NpmDownloads = { downloads: number };

const packages = [
  {
    name: "@vue-solana/core",
    npm: "@vue-solana/core",
    descriptionKey: "landing.packages.core.description",
    docs: "/packages/core",
    icon: "i-ph-cube",
  },
  {
    name: "@vue-solana/vue",
    npm: "@vue-solana/vue",
    descriptionKey: "landing.packages.vue.description",
    docs: "/packages/vue",
    icon: "i-ph-code",
  },
  {
    name: "@vue-solana/nuxt",
    npm: "@vue-solana/nuxt",
    descriptionKey: "landing.packages.nuxt.description",
    docs: "/packages/nuxt",
    icon: "i-simple-icons-nuxtdotjs",
  },
] as const;

const { data: downloadCounts } = await useLazyAsyncData<Record<string, number | null>>(
  "npm-downloads",
  async () => {
    const entries = await Promise.all(
      packages.map(async (pkg) => {
        try {
          const res = await $fetch<NpmDownloads>(
            `https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(pkg.npm)}`,
          );
          const count = typeof res?.downloads === "number" ? res.downloads : null;
          return [pkg.npm, count] as const;
        } catch {
          return [pkg.npm, null] as const;
        }
      }),
    );
    return Object.fromEntries(entries) as Record<string, number | null>;
  },
  { default: () => ({}), server: false },
);

function formatDownloads(name: string) {
  const count = downloadCounts.value?.[name];
  if (typeof count !== "number") return null;
  return new Intl.NumberFormat("en-US").format(count);
}

type FaqItem = { question: string; answer: string };

const faqItems = computed<FaqItem[]>(() => {
  const items = tm("landing.faq.items") as unknown;
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    const record = (item ?? {}) as Record<string, unknown>;
    const question = record.question;
    const answer = record.answer;
    return {
      question: typeof question === "string" ? question : rt(question as never),
      answer: typeof answer === "string" ? answer : rt(answer as never),
    };
  });
});
const features = [
  {
    icon: "i-ph-rocket-launch",
    titleKey: "landing.features.kit.title",
    descriptionKey: "landing.features.kit.description",
  },
  {
    icon: "i-ph-arrows-clockwise",
    titleKey: "landing.features.reactive.title",
    descriptionKey: "landing.features.reactive.description",
  },
  {
    icon: "i-ph-wallet",
    titleKey: "landing.features.wallets.title",
    descriptionKey: "landing.features.wallets.description",
  },
  {
    icon: "i-ph-shield-check",
    titleKey: "landing.features.typed.title",
    descriptionKey: "landing.features.typed.description",
  },
];
</script>

<template>
  <div class="mx-auto w-full max-w-[1180px] flex-1 px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
    <!-- Hero -->
    <section
      class="relative overflow-hidden rounded-[2rem] border border-slate-200/80 bg-[linear-gradient(135deg,rgb(255_255_255_/_0.96),rgb(248_250_252_/_0.9))] p-8 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-[linear-gradient(135deg,rgb(15_23_42_/_0.92),rgb(2_6_23_/_0.88))] sm:p-12"
    >
      <div
        class="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl dark:bg-violet-400/10"
      />
      <div
        class="pointer-events-none absolute -bottom-10 left-1/3 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-400/10"
      />

      <div class="relative max-w-3xl">
        <p
          class="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold tracking-wide text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {{ t("landing.eyebrow") }}
        </p>

        <h1
          class="text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-6xl"
        >
          {{ t("landing.title") }}
        </h1>

        <p class="mt-5 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">
          {{ t("landing.description") }}
        </p>

        <div class="mt-8 flex flex-wrap items-center gap-3">
          <UButton :to="localePath('/overview')" size="lg" color="primary" icon="i-ph-book-open">
            {{ t("landing.docsAction") }}
          </UButton>
          <UButton
            to="https://github.com/vue-solana/vue-solana"
            target="_blank"
            size="lg"
            color="neutral"
            variant="outline"
            icon="i-ph-star"
          >
            {{ t("landing.starAction") }}
          </UButton>
        </div>
      </div>
    </section>

    <!-- Packages -->
    <section class="mt-16 sm:mt-20">
      <div class="max-w-2xl">
        <p
          class="text-sm font-semibold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-400"
        >
          {{ t("landing.packages.eyebrow") }}
        </p>
        <h2
          class="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl"
        >
          {{ t("landing.packages.title") }}
        </h2>
        <p class="mt-4 text-lg text-slate-600 dark:text-slate-300">
          {{ t("landing.packages.description") }}
        </p>
      </div>

      <div class="mt-8 grid gap-4 md:grid-cols-3">
        <NuxtLink
          v-for="pkg in packages"
          :key="pkg.npm"
          :to="localePath(pkg.docs)"
          class="group flex flex-col rounded-[1.4rem] border border-slate-200/80 bg-white/80 p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-violet-500/40"
        >
          <div class="flex items-start justify-between gap-4">
            <div
              class="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
            >
              <UIcon :name="pkg.icon" class="h-5 w-5" />
            </div>
            <UIcon
              name="i-ph-arrow-up-right"
              class="h-4 w-4 text-slate-400 transition group-hover:text-violet-600 dark:group-hover:text-violet-400"
            />
          </div>

          <h3 class="mt-5 font-mono text-base font-semibold text-slate-950 dark:text-white">
            {{ pkg.name }}
          </h3>
          <p class="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {{ t(pkg.descriptionKey) }}
          </p>

          <div class="mt-5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <UIcon name="i-ph-download-simple" class="h-4 w-4" />
            <span v-if="formatDownloads(pkg.npm)">
              {{ t("landing.packages.downloads", { count: formatDownloads(pkg.npm) }) }}
            </span>
            <span v-else>npm</span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- Features -->
    <section class="mt-16 sm:mt-20">
      <div class="max-w-2xl">
        <p
          class="text-sm font-semibold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-400"
        >
          {{ t("landing.features.eyebrow") }}
        </p>
        <h2
          class="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl"
        >
          {{ t("landing.features.title") }}
        </h2>
      </div>

      <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="feature in features"
          :key="feature.titleKey"
          class="rounded-[1.25rem] border border-slate-200/80 bg-white/70 p-5 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div
            class="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <UIcon :name="feature.icon" class="h-5 w-5" />
          </div>
          <h3 class="mt-4 text-base font-semibold text-slate-950 dark:text-white">
            {{ t(feature.titleKey) }}
          </h3>
          <p class="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {{ t(feature.descriptionKey) }}
          </p>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="mt-16 sm:mt-20">
      <div class="max-w-2xl">
        <p
          class="text-sm font-semibold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-400"
        >
          {{ t("landing.faq.eyebrow") }}
        </p>
        <h2
          class="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl"
        >
          {{ t("landing.faq.title") }}
        </h2>
        <p class="mt-4 text-lg text-slate-600 dark:text-slate-300">
          {{ t("landing.faq.description") }}
        </p>
      </div>

      <div class="mt-8 grid gap-4 lg:grid-cols-2">
        <details
          v-for="(item, index) in faqItems"
          :key="index"
          class="group rounded-[1.25rem] border border-slate-200/80 bg-white/70 p-5 open:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:open:bg-slate-900/70"
        >
          <summary
            class="flex cursor-pointer list-none items-start justify-between gap-4 text-base font-semibold text-slate-950 marker:content-none dark:text-white"
          >
            <span>{{ item.question }}</span>
            <UIcon
              name="i-ph-plus"
              class="mt-0.5 h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-45 group-open:text-violet-500"
            />
          </summary>
          <p class="mt-3 pr-8 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {{ item.answer }}
          </p>
        </details>
      </div>
    </section>

    <!-- Showcase / Built with -->
    <section class="mt-16 sm:mt-20">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="max-w-2xl">
          <p
            class="text-sm font-semibold uppercase tracking-[0.18em] text-violet-600 dark:text-violet-400"
          >
            {{ t("landing.showcase.eyebrow") }}
          </p>
          <h2
            class="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl"
          >
            {{ t("landing.showcase.title") }}
          </h2>
          <p class="mt-4 text-lg text-slate-600 dark:text-slate-300">
            {{ t("landing.showcase.description") }}
          </p>
        </div>
        <UButton
          :to="localePath('/showcase')"
          color="neutral"
          variant="outline"
          trailing-icon="i-ph-arrow-right"
        >
          {{ t("landing.showcase.viewAll") }}
        </UButton>
      </div>

      <div class="mt-8">
        <a
          href="https://payvand-app.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex max-w-2xl flex-col gap-5 rounded-[1.4rem] border border-slate-200/80 bg-[linear-gradient(135deg,rgb(255_255_255_/_0.94),rgb(248_250_252_/_0.86))] p-5 shadow-xl shadow-slate-900/5 transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-lg sm:flex-row sm:items-center sm:p-6 dark:border-slate-800 dark:bg-[linear-gradient(135deg,rgb(15_23_42_/_0.9),rgb(2_6_23_/_0.82))] dark:hover:border-violet-500/40"
        >
          <span
            class="h-20 w-20 shrink-0 overflow-hidden rounded-3xl bg-white sm:h-24 sm:w-24 dark:bg-[#0f172a]"
          >
            <img
              src="/payvand-logo.png"
              :alt="t('showcase.logoAlt', { name: 'Payvand' })"
              width="356"
              height="368"
              loading="lazy"
              class="h-full w-full scale-[1.18] object-cover"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="text-lg font-semibold tracking-tight text-slate-950 dark:text-white"
                >Payvand</span
              >
              <UBadge color="primary" variant="subtle">Solana Pay</UBadge>
            </p>
            <p class="text-sm leading-6 text-slate-600 dark:text-slate-300">
              {{ t("landing.showcase.payvand") }}
            </p>
            <p
              class="mt-3 inline-flex items-center gap-1 text-sm text-violet-700 dark:text-violet-300"
            >
              {{ t("showcase.visitSite") }}
              <UIcon
                name="i-ph-arrow-up-right"
                class="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </p>
          </div>
        </a>
      </div>
    </section>
  </div>
</template>
