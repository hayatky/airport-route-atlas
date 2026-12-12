<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  Search,
  Route,
  MapPin,
  SlidersHorizontal,
  ArrowRight,
  ChevronRight,
  Clock3,
} from "@lucide/vue";
import { onKeyStroke } from "@vueuse/core";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAtlas, sizes, planes, statuses, groups } from "./store";
import { active, type Package } from "./model";
const s = useAtlas(),
  { t } = useI18n();
const results = ref<HTMLElement>();
const total = computed(() => s.list.reduce((n, a) => n + a.items.length, 0));
const dot = (i: Package) =>
  active(i)
    ? "var(--pin" + Math.max(0, groups.indexOf(i.Group)) + ")"
    : "var(--pin7)";
watch([() => s.routes, () => s.list, () => s.planning], () => {
  if (results.value) results.value.scrollTop = 0;
});
watch(
  () => s.selected,
  (c) => {
    if (c && !s.planning)
      document.getElementById("r" + c)?.scrollIntoView({ block: "nearest" });
  },
  { flush: "post" },
);
onKeyStroke("k", (e) => {
  if (e.ctrlKey && !s.panel) {
    e.preventDefault();
    s.planning = false;
    requestAnimationFrame(() => document.getElementById("query")?.focus());
  }
});
</script>
<template>
  <aside class="flex flex-col min-h-0 border-r">
    <div class="controls">
      <nav class="switch">
        <Button
          v-for="(mode, i) in ['空港を探す', 'おすすめ経路']"
          :id="i ? 'planner' : 'library'"
          :key="mode"
          variant="ghost"
          :aria-pressed="s.planning === !!i"
          @click="s.planning = !!i"
          ><component :is="i ? Route : MapPin" />{{ t(mode) }}</Button
        >
      </nav>
      <div class="flex justify-between items-center mt-4 mb-2">
        <div class="eyebrow">
          {{ t("滑走路サイズ") }}
          <span v-if="s.tier">{{ s.threshold.join(" × ") }} m</span>
        </div>
        <button
          id="limits"
          class="inline-flex gap-1 items-center text-primary text-xs font-semibold"
          @click="s.panel = 'limits'"
        >
          <SlidersHorizontal :size="14" />{{ t("条件設定") }}
        </button>
      </div>
      <div class="switch size-switch">
        <button
          v-for="(v, i) in sizes"
          :key="v"
          :data-tier="i"
          :aria-pressed="s.tier === i"
          @click="s.chooseTier(i)"
        >
          {{ t(v) }}
        </button>
      </div>
      <template v-if="!s.planning">
        <div class="relative mt-4">
          <Search
            class="absolute left-3 top-2.5 text-muted-foreground"
            :size="16"
          />
          <Input
            type="search"
            id="query"
            class="pl-9"
            v-model="s.query"
            :placeholder="t('ICAO・空港名・作者で検索')"
          />
        </div>
        <div class="pair">
          <select id="status" v-model="s.status" :aria-label="t('導入')">
            <option v-for="v in statuses" :key="v" :value="v">
              {{ t(v) }}
            </option>
          </select>
          <select id="group" v-model="s.group" :aria-label="t('データ元')">
            <option value="">{{ t("すべての種類") }}</option>
            <option v-for="v in groups" :key="v" :value="v">{{ t(v) }}</option>
          </select>
          <select id="region" v-model="s.zone" :aria-label="t('地域')">
            <option v-for="[v, n] in s.regions" :key="v" :value="v">
              {{ n }}
            </option>
          </select>
          <label class="flex items-center gap-2 pl-2 text-sm"
            ><input type="checkbox" id="bounds" v-model="s.within" />{{
              t("地図内のみ")
            }}</label
          >
        </div></template
      >
      <template v-else>
        <div class="pair planner">
          <label
            >{{ t("出発空港")
            }}<select id="origin" v-model="s.origin">
              <option value="">{{ t("指定なし") }}</option>
              <option v-for="a in s.eligible" :key="a.code" :value="a.code">
                {{ a.code }} · {{ s.name(a) }}
              </option>
            </select></label
          >
          <label
            >{{ t("地域")
            }}<select id="area" v-model="s.area">
              <option v-for="[v, n] in s.regions" :key="v" :value="v">
                {{ n }}
              </option>
            </select></label
          >
          <label
            >{{ t("ブロックタイム（分）")
            }}<input
              type="number"
              min="10"
              max="1440"
              id="minutes"
              step="5"
              v-model.number="s.minutes"
          /></label>
          <label
            >{{ t("機種の目安")
            }}<select
              id="plane"
              :value="s.plane"
              @change="
                s.selectPlane(
                  Number(($event.target as HTMLSelectElement).value),
                )
              "
            >
              <option v-for="(p, j) in planes" :value="j" :key="p">
                {{ t(p) }}
              </option>
            </select></label
          >
        </div>
        <details class="text-xs mt-3 text-muted-foreground">
          <summary>{{ t("速度と滑走路") }}</summary>
          <div class="grid grid-cols-3 gap-2 my-2">
            <label
              v-for="[k, l] in [
                ['speed', '巡航 kt'],
                ['extra', '加算 分'],
                ['min', '追加下限 m'],
              ] as const"
              :key="k"
              >{{ t(l)
              }}<input type="number" :id="k" v-model.number="s[k]" min="0"
            /></label>
          </div>
          {{
            t(
              "直線距離 × 1.08 ÷ 巡航速度 ＋ 地上走行・昇降の補正。風は含みません。追加下限 0 で上のサイズ条件のみ適用。",
            )
          }}
        </details>
      </template>
    </div>
    <div
      id="count"
      class="flex justify-between border-y bg-muted text-xs text-muted-foreground px-5 py-2"
    >
      <b>{{
        s.planning ? t("希望時間に近い順") : s.list.length + " " + t("地点")
      }}</b><span>{{
        s.planning
          ? s.routes.length + " " + t("経路")
          : total + " " + t("件のパッケージ")
      }}</span>
    </div>
    <div ref="results" id="list" class="flex-1 overflow-auto">
      <template v-if="s.planning">
        <button
          v-for="(r, i) in s.routes"
          :key="r.a.code + r.b.code"
          class="row"
          :class="{ chosen: s.routeIndex === i && s.route }"
          @click="s.chooseRoute(i)"
        >
          <span class="min-w-0"
            ><b class="code"
              >{{ s.routeIndex === i && s.reverse ? r.b.code : r.a.code }}
              <ArrowRight :size="15" />
              {{ s.routeIndex === i && s.reverse ? r.a.code : r.b.code }}</b
            >
            <small class="truncate"
              >{{
                [s.name(r.a), s.name(r.b)][
                  s.reverse && s.routeIndex === i ? 1 : 0
                ]
              }}
              →
              {{
                [s.name(r.b), s.name(r.a)][
                  s.reverse && s.routeIndex === i ? 1 : 0
                ]
              }}</small
            ></span
          >
          <span class="text-right shrink-0 font-medium text-primary"
            ><Clock3 class="inline" :size="13" /> {{ r.minutes }}
            {{ t("分") }} ({{ r.delta > 0 ? "+" : "" }}{{ r.delta }})<small
              >{{ r.nm }} NM</small
            ></span
          >
        </button>
      </template>
      <template v-else>
        <button
          v-for="a in s.list"
          :key="a.code"
          :id="'r' + a.code"
          class="row"
          :class="{ chosen: s.selected === a.code }"
          @click="s.selected = a.code"
        >
          <i class="dot" :style="{ background: dot(a.items[0]) }"></i>
          <span class="min-w-0 flex-1"
            ><b class="code"
              >{{ a.code }}
              <em
                >{{ a.geo[3] }}
                {{ a.items.length > 1 ? "×" + a.items.length : "" }}</em
              ></b
            ><small class="truncate">{{ s.name(a) }}</small></span
          >
          <span class="text-right shrink-0 text-xs"
            >{{ t(a.items[0].Group)
            }}<small>{{
              active(a.items[0])
                ? (s.strip(a)?.Length || "—") + " m"
                : t(a.items[0].Status)
            }}</small></span
          >
          <ChevronRight :size="14" class="text-muted-foreground shrink-0" />
        </button>
      </template>
      <div
        v-if="!s.pins.length && !s.busy"
        class="p-6 text-sm text-muted-foreground"
      >
        <b>{{ t("該当なし") }}</b>
        <p class="my-2">
          {{ t("地域を広げるか、サイズや滑走路の条件を変更してください。") }}
        </p>
        <Button
          variant="outline"
          @click="
            s.reset();
            s.origin = s.area = '';
            s.min = 0;
          "
          >{{ t("条件をリセット") }}</Button
        >
      </div>
    </div>
  </aside>
</template>
