import { computed, ref, shallowRef, watch, watchEffect } from "vue";
import { defineStore } from "pinia";
import { useI18n } from "vue-i18n";
import { usePreferredDark } from "@vueuse/core";
import {
  airports,
  installed,
  active,
  duplicate,
  valid,
  defaults,
  presets,
  match,
  fits,
  rankRoutes,
  region,
  type Report,
  type Airport,
  type Package,
  type Route,
} from "./model";
import { names } from "./names";
import { Call, Window } from "@wailsio/runtime";
export const sizes = ["すべて", "小型", "中型", "大型"];
export const planes = [
  "小型ジェット",
  "A320 / B737",
  "大型ジェット",
  "ターボプロップ",
  "小型プロペラ",
];
export const statuses = [
  "導入",
  "すべて",
  "重複",
  "要確認",
  "退避",
  "未接続",
  "無効",
  "配信候補",
  "登録のみ",
  "履歴のみ",
];
export const groups = [
  "外部",
  "ストア等",
  "公式標準等",
  "Deluxe",
  "Premium Deluxe",
  "公式追加",
  "部分改修",
];
const zones: Record<string, string> = {
  "": "全地域",
  "#JP": "日本",
  EA: "東アジア",
  EU: "ヨーロッパ",
  NA: "北米・カリブ",
  SA: "南米",
  OC: "オセアニア",
  AS: "アジア",
  AF: "アフリカ",
  AN: "南極",
};
export const useAtlas = defineStore("atlas", () => {
  const { t, locale } = useI18n({ useScope: "global" });
  const theme = ref(localStorage.getItem("atlas.theme") || "system"),
    systemDark = usePreferredDark();
  const dark = computed(
    () =>
      theme.value === "dark" || (theme.value === "system" && systemDark.value),
  );
  const report = shallowRef<Report>(),
    busy = ref(false),
    error = ref(""),
    panel = ref(""),
    pending = ref<Package>();
  const query = ref(""),
    status = ref("導入"),
    group = ref(""),
    zone = ref(""),
    within = ref(false);
  const bounds = ref([-90, -180, 90, 180]);
  const planning = ref(false),
    selected = ref(""),
    tier = ref(2),
    limits = ref(defaults()),
    only = ref(false);
  const origin = ref(""),
    area = ref(""),
    minutes = ref(90),
    plane = ref(1),
    speed = ref(440),
    extra = ref(26),
    min = ref(0);
  const routeIndex = ref(0),
    reverse = ref(false),
    hideRoute = ref(false);
  try {
    const p = JSON.parse(localStorage.getItem("atlas.jet.1") || "null");
    if (p && valid(p.thresholds) && [0, 1, 2, 3].includes(p.tier)) {
      limits.value = p.thresholds;
      tier.value = p.tier;
      only.value = !!p.bglOnly;
    }
  } catch {}
  watchEffect(() => {
    document.documentElement.classList.toggle("dark", dark.value);
    document.documentElement.lang = locale.value;
    localStorage.setItem("atlas.language", locale.value);
    localStorage.setItem("atlas.theme", theme.value);
    localStorage.setItem(
      "atlas.jet.1",
      JSON.stringify({
        thresholds: limits.value,
        tier: tier.value,
        bglOnly: only.value,
      }),
    );
  });
  const countryNames = computed(
    () => new Intl.DisplayNames(locale.value, { type: "region" }),
  );
  const country = (c: string) =>
    /^[A-Z]{2}$/.test(c) ? countryNames.value.of(c) || c : c;
  const name = (a: Airport) =>
    (locale.value === "ja" && names[a.code]) || a.geo[0];
  const all = computed(() =>
    report.value ? airports(report.value, only.value) : [],
  );
  const live = computed(() => all.value.filter(installed));
  watchEffect(() =>
    void Window.SetTitle(
      "Airport Route Atlas   /   MSFS 2024   ·   " +
        live.value.length +
        " " +
        (locale.value === "ja" ? "空港" : "airports"),
    ),
  );
  const regions = computed(() => [
    ...Object.entries(zones).map(([v, l]) => [v, t(l)]),
    ...[...new Set(all.value.map((a) => a.geo[3]))]
      .filter((c) => c && c !== "JP")
      .sort()
      .map((c) => ["#" + c, country(c) + " · " + c]),
  ]);
  const sources = computed(() =>
    Object.entries(
      Object.groupBy(live.value, (a) => a.strips[0]?.Source || "不明"),
    ).map(([k, v]) => [t(k), v?.length]),
  );
  const threshold = computed(() => limits.value[tier.value]);
  function strip(a: Airport) {
    return match(a, threshold.value) || a.strips[0];
  }
  function dimensions(a: Airport) {
    const s = strip(a);
    return s ? s.Length + " × " + s.Width + " m" : t("不明");
  }
  function chooseTier(j: number, sync = true) {
    tier.value = j;
    if (sync && j) selectPlane(j - 1);
    else if (sync) min.value = 0;
  }
  function selectPlane(j: number) {
    plane.value = j;
    tier.value = j < 3 ? j + 1 : 0;
    [speed.value, extra.value, min.value] = presets[j];
  }
  if (tier.value) chooseTier(tier.value);
  const list = computed(() => {
    const q = query.value.trim().toLowerCase(),
      [s, w, n, e] = bounds.value;
    return all.value.flatMap((a) => {
      const [lat, lon] = a.pos;
      if (
        !fits(a, threshold.value) ||
        !region(a, zone.value) ||
        (within.value && (lat < s || lat > n || lon < w || lon > e))
      )
        return [];
      const items = a.items.filter(
        (i) =>
          (!group.value || group.value === i.Group) &&
          (status.value === "すべて" ||
            (status.value === "重複"
              ? duplicate(a) && active(i)
              : status.value === i.Status)) &&
          (!q ||
            [
              a.code,
              ...a.geo,
              names[a.code],
              country(a.geo[3]),
              i.Author,
              i.Title,
              i.Name,
            ]
              .join(" ")
              .toLowerCase()
              .includes(q)),
      );
      return items.length ? [{ ...a, items }] : [];
    });
  });
  const eligible = computed(() =>
    live.value.filter(
      (a) =>
        fits(a, threshold.value) && !["closed", "heliport"].includes(a.geo[5]),
    ),
  );
  watch(eligible, (p) => {
    if (origin.value && !p.some((a) => a.code === origin.value))
      origin.value = "";
  });
  const clamp = (n: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, Number(n) || 0));
  const routes = computed(() =>
    planning.value
      ? rankRoutes(
          eligible.value.filter((a) =>
            fits(a, threshold.value, clamp(min.value, 0, 10000)),
          ),
          origin.value,
          area.value,
          clamp(minutes.value, 10, 1440),
          clamp(speed.value, 40, 700),
          clamp(extra.value, 0, 200),
        )
      : [],
  );
  function chooseRoute(i: number) {
    selected.value = "";
    routeIndex.value = i;
    reverse.value = false;
    hideRoute.value = false;
  }
  watch(routes, () => chooseRoute(0), { flush: "sync" });
  const route = computed<Route | undefined>(() => {
    const r = routes.value[routeIndex.value];
    return !r || hideRoute.value || selected.value
      ? undefined
      : reverse.value
        ? { ...r, a: r.b, b: r.a }
        : r;
  });
  const pins = computed(() =>
    planning.value
      ? [...new Set(routes.value.flatMap((r) => [r.a, r.b]))]
      : list.value,
  );
  const detail = computed(() =>
    all.value.find((a) => a.code === selected.value),
  );
  watch(
    [query, status, zone, group, tier, planning, only, limits, within],
    () => (selected.value = ""),
  );
  function planFrom(a: Airport) {
    planning.value = true;
    origin.value = a.code;
    area.value = "";
    chooseRoute(0);
  }
  function reset() {
    query.value = group.value = zone.value = "";
    status.value = "導入";
    within.value = false;
    chooseTier(0);
  }
  function issue(e: unknown) {
    error.value = t(e instanceof Error ? e.message : String(e));
    panel.value = "error";
  }
  async function scan() {
    if (busy.value) return;
    busy.value = true;
    try {
      report.value = (await Call.ByName("main.App.Scan")) as Report;
      selected.value = "";
      if (tier.value && !live.value.some((a) => fits(a, threshold.value)))
        tier.value = 0;
    } catch (e) {
      issue(e);
    } finally {
      busy.value = false;
    }
  }
  function confirm(i: Package) {
    pending.value = i;
    panel.value = "toggle";
  }
  async function toggle() {
    if (busy.value || !pending.value) return;
    const p = pending.value;
    busy.value = true;
    try {
      await Call.ByName("main.App.Toggle", p.ID);
    } catch (e) {
      issue(e);
      return;
    } finally {
      busy.value = false;
    }
    pending.value = undefined;
    panel.value = "";
    planning.value = false;
    reset();
    status.value = p.Toggle === "OFF" ? "退避" : "導入";
    await scan();
  }
  return {
    theme,
    dark,
    locale,
    report,
    busy,
    error,
    panel,
    pending,
    query,
    status,
    group,
    zone,
    within,
    bounds,
    planning,
    selected,
    tier,
    limits,
    only,
    origin,
    area,
    minutes,
    plane,
    speed,
    extra,
    min,
    routeIndex,
    reverse,
    hideRoute,
    country,
    name,
    all,
    live,
    regions,
    sources,
    threshold,
    strip,
    dimensions,
    chooseTier,
    selectPlane,
    list,
    eligible,
    routes,
    route,
    pins,
    detail,
    chooseRoute,
    planFrom,
    reset,
    scan,
    confirm,
    toggle,
  };
});
