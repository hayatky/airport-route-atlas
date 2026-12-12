<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAtlas, sizes } from "./store";
import { defaults, fits, valid } from "./model";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
const s = useAtlas(),
  { t } = useI18n();
const draft = ref(defaults()),
  bgl = ref(false);
const titles: Record<string, string> = {
  limits: "滑走路の条件",
  audit: "スキャン詳細",
  toggle: "パッケージ",
  error: "エラー",
};
watch(
  () => s.panel,
  (v) => {
    if (v === "limits") {
      draft.value = s.limits.map((r) => [...r]);
      bgl.value = s.only;
    }
  },
);
function apply() {
  if (valid(draft.value)) {
    s.limits = draft.value;
    s.only = bgl.value;
    s.panel = "";
  }
}
</script>
<template>
  <Dialog
    :open="!!s.panel"
    @update:open="
      (o) => {
        if (!o) s.panel = '';
      }
    "
  >
    <DialogContent
      class="sm:max-w-xl max-h-[86vh] overflow-y-auto wrap-anywhere"
    >
      <DialogHeader
        ><DialogTitle>{{ t(titles[s.panel] || "さらに表示") }}</DialogTitle>
        <DialogDescription v-if="s.panel === 'limits'">{{
          t(
            "同じ滑走路が長さと幅の両方を満たす空港を表示します。寸法はメートル単位で四捨五入します。",
          )
        }}</DialogDescription>
        <DialogDescription v-else-if="s.panel === 'audit'">{{
          s.report?.Root
        }}</DialogDescription>
        <DialogDescription v-else-if="s.panel === 'toggle'"
          >{{ s.pending?.Code }} · {{ s.pending?.Toggle }}</DialogDescription
        >
        <DialogDescription v-else>{{
          s.error
        }}</DialogDescription></DialogHeader
      >
      <template v-if="s.panel === 'limits'">
        <div class="grid grid-cols-3 items-center gap-3 text-sm">
          <b v-for="k in ['サイズ', '長さ (m)', '幅 (m)']" :key="k">{{
            t(k)
          }}</b>
          <template v-for="j in [1, 2, 3]" :key="j"
            ><span
              >{{ t(sizes[j]) }}
              <Badge variant="secondary">{{
                s.live.filter((a) => fits(a, draft[j])).length
              }}</Badge></span
            >
            <input
              type="number"
              min="1"
              v-for="k in [0, 1]"
              :key="k"
              :id="'v' + j + k"
              :aria-label="t(sizes[j]) + t(k ? '幅 (m)' : '長さ (m)')"
              v-model.number="draft[j][k]"
          /></template>
        </div>
        <select id="sourceMode" v-model="bgl" :aria-label="t('データ元')">
          <option :value="false">
            {{ t("BGL を優先し、機体の航法データで補完") }}
          </option>
          <option :value="true">{{ t("BGL 限定") }}</option>
        </select>
        <p class="text-xs text-muted-foreground">
          {{
            t(
              "運航可否の判定は行いません。寸法不明の地点は「すべて」で表示できます。",
            )
          }}
        </p>
        <p v-if="!valid(draft)" role="alert" class="text-destructive">
          {{
            t(
              "最小値から昇順に整数を指定してください。長さは1～9000、幅は1～300です。",
            )
          }}
        </p>
        <DialogFooter
          ><Button
            variant="outline"
            @click="
              draft = defaults();
              bgl = false;
            "
            >{{ t("初期値に戻す") }}</Button
          ><Button id="apply" :disabled="!valid(draft)" @click="apply">{{
            t("適用")
          }}</Button></DialogFooter
        >
      </template>
      <template v-else-if="s.panel === 'audit' && s.report">
        <b>{{ t("照合対象") }} · {{ s.report.Total }}</b>
        <div class="flex flex-wrap gap-2">
          <Badge
            variant="secondary"
            v-for="(v, k) in Object.groupBy(s.report.Items, (i) => i.Status)"
            :key="k"
            >{{ t(String(k)) }} · {{ v?.length }}</Badge
          >
        </div>
        <p class="text-sm">
          {{
            t(
              "導入は manifest が読め、明示的な無効指定がないものです。購入経路・実際の描画は未確認です。",
            )
          }}
        </p>
        <b>{{ t("滑走路データ") }}</b>
        <div class="flex gap-2 flex-wrap">
          <Badge v-for="[k, n] in s.sources" :key="k">{{ k }} · {{ n }}</Badge>
        </div>
        <small>{{
          s.live
            .filter((a) => !a.strips.length)
            .map((a) => a.code)
            .join(" · ")
        }}</small>
        <b>{{ t("読取エラー・座標未確定") }}</b>
        <small v-if="!s.report.Warnings.length">{{
          t("読取エラーなし")
        }}</small>
        <small v-for="w in s.report.Warnings" :key="w">{{
          s.locale === "en"
            ? w
                .replace(/^manifest 読取不可/, "Cannot read manifest")
                .replace(
                  /^Content.xml を読めません。無効状態の判定は不完全です$/,
                  t("Content.xml を読めません。無効状態の判定は不完全です"),
                )
            : w
        }}</small>
        <small v-for="i in s.report.Items.filter((i) => !i.Geo)" :key="i.ID"
          >{{ i.Name }} · {{ t(i.Status) }} · {{ i.Path }}</small
        >
      </template>
      <template v-else-if="s.panel === 'toggle'">
        <code>{{ s.pending?.Path }}</code>
        <p>
          {{
            t(
              "MSFS とアドオン管理ソフトを終了してください。パッケージ全体を Packages と同階層の AirfieldAtlas-Off に退避、または元の場所に復元します。リンクの場合はリンクだけを移動します。",
            )
          }}
        </p>
        <DialogFooter
          ><Button variant="outline" @click="s.panel = ''">{{
            t("キャンセル")
          }}</Button
          ><Button id="confirm" @click="s.toggle" :disabled="s.busy">{{
            t("移動を実行")
          }}</Button></DialogFooter
        >
      </template>
      <Button
        v-else-if="s.panel === 'error'"
        @click="
          s.panel = '';
          s.scan();
        "
        >{{ t("再試行") }}</Button
      >
    </DialogContent>
  </Dialog>
</template>
