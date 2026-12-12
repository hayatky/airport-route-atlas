import { createApp } from "vue";
import { createPinia } from "pinia";
import { createI18n } from "vue-i18n";
import App from "./App.vue";
import en from "./en.json";
import "leaflet/dist/leaflet.css";
import "./style.css";
const ja = Object.fromEntries(Object.keys(en).map((k) => [k, k]));
const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem("atlas.language") === "ja" ? "ja" : "en",
  messages: { en, ja },
  missingWarn: false,
  fallbackWarn: false,
});
createApp(App).use(createPinia()).use(i18n).mount("#app");
