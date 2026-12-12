<script setup lang="ts">
import { onMounted } from "vue";
import { useI18n } from "vue-i18n";
import {
  Languages,
  Sun,
  Moon,
  Monitor,
  RefreshCw,
  ClipboardList,
} from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAtlas } from "./store";
import Sidebar from "./Sidebar.vue";
import AtlasMap from "./AtlasMap.vue";
import Panels from "./Panels.vue";
const s = useAtlas(),
  { t } = useI18n();
onMounted(s.scan);
</script>
<template>
  <header class="flex items-center gap-3 border-b px-5">
    <img src="/icon.svg" alt="" width="39" height="39" />
    <div class="leading-tight">
      <h1 class="text-lg font-bold tracking-tight">Airport Route Atlas</h1>
      <div class="eyebrow">MSFS 2024 <span> / </span> V1.1</div>
    </div>
    <div class="ml-auto flex items-center gap-2">
      <span class="metric"
        ><b>{{ s.live.length }}</b> {{ t("導入済み空港") }}</span
      >
      <Separator orientation="vertical" class="mx-2 max-h-6" />
      <label class="picker"
        ><Languages /><select
          id="language"
          v-model="s.locale"
          aria-label="Language"
        >
          <option value="en">English</option>
          <option value="ja">日本語</option>
        </select></label
      >
      <label class="picker"
        ><component
          :is="s.theme === 'system' ? Monitor : s.dark ? Moon : Sun"
        /><select id="theme" v-model="s.theme" :aria-label="t('表示設定')">
          <option value="system">{{ t("OS 連動") }}</option>
          <option value="light">{{ t("ライト") }}</option>
          <option value="dark">{{ t("ダーク") }}</option>
        </select></label
      >
      <Button
        id="audit"
        variant="outline"
        :disabled="!s.report"
        @click="s.panel = 'audit'"
        ><ClipboardList />{{ t("スキャン詳細") }}</Button
      >
      <Button id="scan" @click="s.scan" :disabled="s.busy"
        ><RefreshCw :class="{ 'animate-spin': s.busy }" />{{
          t(s.busy ? "スキャン中" : "↻　再スキャン")
        }}</Button
      >
    </div>
  </header>
  <main class="grid"><Sidebar /><AtlasMap /></main>
  <Panels />
</template>
