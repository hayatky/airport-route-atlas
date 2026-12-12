<script setup lang="ts">
import { watch, onMounted, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import L from "leaflet";
import {
  Plus,
  Minus,
  Globe2,
  ArrowRight,
  ArrowRightLeft,
  X,
  PlaneTakeoff,
  Clock3,
  Navigation,
} from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { active, installed, fits, type Airport } from "./model";
import { useAtlas, groups } from "./store";
declare const world: GeoJSON.FeatureCollection;
const s = useAtlas(),
  { t } = useI18n();
const el = ref<HTMLElement>();
let map: L.Map,
  land: L.GeoJSON,
  pins: L.LayerGroup,
  lines: L.LayerGroup,
  resize: ResizeObserver;
const areas: Record<string, L.LatLngBoundsLiteral> = {
  世界: [
    [-54, -172],
    [74, 179],
  ],
  日本: [
    [24, 124],
    [46, 147],
  ],
  欧州: [
    [36, -10],
    [61, 29],
  ],
  北米: [
    [23, -128],
    [55, -60],
  ],
};
function move(b: L.LatLngBoundsLiteral, card = false) {
  if (!b.length || !map) return;
  map.fitBounds(b, {
    paddingTopLeft: [48, 76],
    paddingBottomRight: [48, card ? 200 : 65],
    maxZoom: 7,
    animate: false,
  });
}
function setBounds() {
  const b = map.getBounds();
  s.bounds = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()];
}
function mark(a: Airport, color: string) {
  const tip = document.createElement("span");
  tip.textContent = a.code + " · " + s.name(a);
  L.circleMarker(a.pos, {
    radius: map.getZoom() > 4 ? 6 : 4.8,
    weight: 1.4,
    color: s.dark ? "#0b1624" : "#fff",
    fillOpacity: 1,
    fillColor: color,
  })
    .bindTooltip(tip)
    .on("click", () => (s.selected = a.code))
    .addTo(pins);
}
function draw() {
  if (!map) return;
  pins.clearLayers();
  const style = getComputedStyle(document.documentElement);
  const used: L.Point[] = [];
  for (const a of s.pins) {
    const i = a.items[0];
    const k = active(i) ? Math.max(groups.indexOf(i.Group), 0) : 7;
    mark(a, style.getPropertyValue("--pin" + k).trim());
    const p = map.latLngToContainerPoint(a.pos);
    if (
      map.getZoom() >= 4 &&
      !used.some((q) => Math.abs(q.x - p.x) < 54 && Math.abs(q.y - p.y) < 32)
    ) {
      used.push(p);
      const tag = document.createElement("span");
      tag.textContent = a.code;
      L.marker(a.pos, {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "map-code",
          html: tag,
          iconSize: [56, 16],
          iconAnchor: [28, -8],
        }),
      }).addTo(pins);
    }
  }
  if (map.getZoom() < 4) {
    for (const [lat, lon, label] of [
      [53, -105, "北アメリカ"],
      [-14, -56, "南アメリカ"],
      [22, 13, "アフリカ"],
      [50, 85, "アジア"],
      [-25, 134, "オーストラリア"],
      [64, 16, "ヨーロッパ"],
    ] as const)
      L.marker([lat, lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "continent",
          html: t(label),
          iconSize: [150, 16],
        }),
      }).addTo(pins);
  }
}
function highlight(focus = true) {
  if (!map) return;
  lines.clearLayers();
  const d = s.detail,
    r = s.route;
  if (d && focus && !s.within)
    map.setView(d.pos, Math.max(map.getZoom(), 5), { animate: false });
  if (r) {
    const [y, x] = r.a.pos,
      [v, u] = r.b.pos,
      dx = u - x;
    const pts = [r.a.pos, r.b.pos];
    let paths: L.LatLngTuple[][] = [pts];
    if (Math.abs(dx) > 180) {
      const edge = dx > 0 ? -180 : 180,
        mid = y + ((v - y) * (edge - x)) / (dx + 2 * edge);
      paths = [
        [r.a.pos, [mid, edge]],
        [[mid, -edge], r.b.pos],
      ];
      if (focus) move(areas["世界"]);
    } else if (focus) move(pts, true);
    L.polyline(paths, {
      weight: 3,
      color: s.dark ? "#60e6c3" : "#007964",
      dashArray: "8 7",
      interactive: false,
    }).addTo(lines);
  }
  for (const a of d ? [d] : r ? [r.a, r.b] : []) {
    L.circleMarker(a.pos, {
      radius: 11,
      color: s.dark ? "#fff" : "#183956",
      weight: 2,
      fill: false,
      interactive: false,
    }).addTo(lines);
  }
}
function paint() {
  land.setStyle({
    color: s.dark ? "#3c5871" : "#a7beca",
    fillColor: s.dark ? "#22394d" : "#faf9f4",
  });
  draw();
  highlight(false);
}
watch(() => s.pins, draw);
watch(() => [s.dark, s.locale], paint, { flush: "post" });
watch([() => s.route, () => s.detail], () => highlight());
watch(
  [
    () => s.query,
    () => s.zone,
    () => s.group,
    () => s.status,
    () => s.tier,
    () => s.planning,
  ],
  () => {
    if (!s.planning && !s.within) move(s.list.map((a) => a.pos));
  },
  { flush: "post" },
);
onMounted(() => {
  map = L.map(el.value!, {
    zoomControl: false,
    minZoom: 1,
    maxZoom: 12,
    zoomSnap: 0.25,
    preferCanvas: true,
    maxBounds: [
      [-86, -225],
      [86, 225],
    ],
  });
  map.attributionControl.setPrefix("Leaflet · Natural Earth · OurAirports");
  land = L.geoJSON(world, {
    interactive: false,
    style: { weight: 0.8, fillOpacity: 1 },
  }).addTo(map);
  pins = L.layerGroup().addTo(map);
  lines = L.layerGroup().addTo(map);
  map.on("moveend", setBounds).on("zoomend", draw);
  move(areas["世界"]);
  paint();
  resize = new ResizeObserver(() => map.invalidateSize());
  resize.observe(el.value!);
});
onBeforeUnmount(() => {
  resize.disconnect();
  map.remove();
});
</script>
<template>
  <section class="relative isolate overflow-hidden" :aria-label="t('マップ')">
    <div ref="el" class="atlas absolute inset-0 z-0"></div>
    <div class="float top-4 left-4 flex p-1">
      <Button
        v-for="(b, k) in areas"
        :key="k"
        variant="ghost"
        size="sm"
        @click="move(b)"
        ><Globe2 v-if="k === '世界'" />{{ t(k) }}</Button
      >
    </div>
    <div class="float top-4 right-4 flex flex-col p-1">
      <Button
        variant="ghost"
        size="icon"
        :aria-label="t('ズームイン')"
        @click="map.zoomIn()"
        ><Plus /></Button
      ><Button
        variant="ghost"
        size="icon"
        :aria-label="t('ズームアウト')"
        @click="map.zoomOut()"
        ><Minus
      /></Button>
    </div>
    <article v-if="s.detail" class="float info-card" :key="s.detail.code">
      <Button
        variant="ghost"
        size="icon"
        class="float-right"
        :aria-label="t('閉じる')"
        @click="s.selected = ''"
        ><X
      /></Button>
      <div class="flex gap-3 items-center">
        <Badge>{{ s.detail.code }}</Badge>
        <h2>{{ s.name(s.detail) }}</h2>
      </div>
      <p class="text-muted-foreground text-sm my-2">
        {{ s.country(s.detail.geo[3]) }} · {{ s.detail.geo[4] }} ·
        {{ t("滑走路") }} {{ s.dimensions(s.detail) }}
        {{ s.strip(s.detail)?.Source }}
        {{ s.detail.geo[5] === "closed" ? t("現実では閉鎖") : "" }}
      </p>
      <Button
        v-if="installed(s.detail) && fits(s.detail, s.threshold)"
        id="from"
        size="sm"
        @click="s.planFrom(s.detail)"
        ><PlaneTakeoff />{{ t("ここから探す") }}<ArrowRight
      /></Button>
      <details v-if="s.detail.strips.length" class="mt-3 text-xs">
        <summary>{{ t("滑走路データ") }}</summary>
        <p
          v-for="v in new Set(
            s.detail.strips.map(
              (r) => r.Length + ' × ' + r.Width + ' m · ' + r.File,
            ),
          )"
          :key="v"
        >
          {{ v }}
        </p>
      </details>
      <div class="pkg" v-for="i in s.detail.items" :key="i.ID || i.Name">
        <Button
          v-if="i.Toggle"
          variant="outline"
          size="sm"
          class="float-right"
          @click="s.confirm(i)"
          >{{ i.Toggle }}</Button
        >
        <strong>{{ t(i.Group) }} · {{ t(i.Status) }}</strong> ·
        {{ t(i.Source) }} {{ i.XML }}
        <p>
          {{ i.Name }} · {{ i.Title }} {{ i.Author }} {{ i.Version }} ·
          {{ t(i.Reason) }}
        </p>
        <small>{{ i.Path }}</small>
      </div>
      <small>{{
        t(
          "公式・ストア版は MSFS のマイライブラリから管理します。表示優先順位は未判定です。",
        )
      }}</small>
    </article>
    <article v-else-if="s.route" class="float info-card">
      <div class="flex items-center gap-3 mb-3">
        <h2 class="flex gap-2 items-center">
          {{ s.route.a.code }} <ArrowRight :size="17" /> {{ s.route.b.code }}
        </h2>
        <Badge variant="secondary"
          ><Clock3 />{{ Math.floor(s.route.minutes / 60) }}{{ t("時間") }}
          {{ s.route.minutes % 60 }}{{ t("分") }}</Badge
        >
        <Badge variant="secondary"><Navigation />{{ s.route.nm }} NM</Badge>
        <Button
          variant="ghost"
          size="icon"
          class="ml-auto"
          :aria-label="t('閉じる')"
          @click="s.hideRoute = true"
          ><X
        /></Button>
      </div>
      <div class="flex items-center gap-2">
        <template v-for="(a, j) in [s.route.a, s.route.b]" :key="a.code">
          <Button
            v-if="j"
            id="reverse"
            variant="ghost"
            size="icon"
            :aria-label="t('方向を反転')"
            @click="s.reverse = !s.reverse"
            ><ArrowRightLeft
          /></Button>
          <button class="endpoint" @click="s.selected = a.code">
            <b class="truncate block">{{ s.name(a) }}</b
            ><small>{{ s.dimensions(a) }} · {{ s.strip(a)?.Source }}</small>
          </button>
        </template>
      </div>
      <small class="mt-2">{{ t("概算・シミュレーター専用") }}</small>
    </article>
    <div v-else class="float bottom-6 left-4 flex gap-4 px-4 py-3 text-xs">
      <span
        class="inline-flex gap-1.5 items-center"
        v-for="(l, k) in ['外部', 'ストア等', '公式', '部分改修', '○ その他']"
        :key="l"
        ><i
          v-if="k < 4"
          class="dot"
          :style="{ background: 'var(--pin' + [0, 1, 2, 6][k] + ')' }"
        />{{ t(l) }}</span
      >
    </div>
  </section>
</template>
