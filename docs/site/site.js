/** The overview loads its own visuals. The full demo runs only on demo.html. */
import { initialize, t, locale, onLanguageChange } from "./site-ui.mjs?rev=files-1";
import { messages } from "./home-messages.mjs?rev=overview-1";
import { mountFilm } from "./product-film.mjs?rev=film-1";
import { mountLayerExplorer } from "./layer-explorer.mjs?rev=overview-1";
import { layerContent } from "./layer-content.mjs?rev=0.14.0";
import { mountRecording } from "./home-recording.mjs?rev=overview-1";

const viewer = document.querySelector("#layer-explorer");
const proof = document.querySelector("#hero-screenshot");
const comparison = document.querySelector(".diff");

// The projected right-hand edges come from the same seven-plane shot as the film.
// Keep labels as real links so a layer can be opened by mouse or keyboard.
const edges = [137, 240, 343, 467, 570, 673, 776];
const layerLabels = layerContent.map(({ id }, index) => {
  const link = document.createElement("a");
  const hitArea = document.createElement("span");
  hitArea.className = "plate-hit";
  link.append(document.createElement("span"), hitArea);
  link.href = "#explore";
  link.style.top = (edges[index] / 880) * 100 + "%";
  link.style.setProperty("--order", index);
  link.addEventListener("click", () => {
    const tab = viewer.querySelector("#layer-tab-" + id);
    tab.click();
    tab.focus({ preventScroll: true });
  });
  document.querySelector(".prism-keys").append(link);
  return link.firstElementChild;
});

function updateProof() {
  const kind = proof.dataset.productImage;
  proof.src = `images/${kind}-${locale()}.png?rev=pages-20261112`;
  proof.alt = t("home.image." + kind);
}

function render() {
  const chinese = locale() === "zh-CN";
  document.title = chinese
    ? "VibeLens · 看懂 AI 写的代码"
    : "VibeLens — See the logic in AI-written code";
  document.querySelector('meta[name="description"]').content = t("home.lead");
  layerLabels.forEach((label, i) => (label.textContent = layerContent[i].name[chinese ? 1 : 0]));
  document.getElementById("install-prompt").textContent = t("install.prompt");
  for (const id of ["copy-status", "install-copy-status"])
    document.getElementById(id).textContent = "";
  updateProof();
  for (const image of comparison.querySelectorAll("img")) {
    image.src = `images/overview/${image.dataset.version}-${locale()}.jpg`;
    image.alt = t(image.dataset.version === "before" ? "home.sync.original" : "home.sync.revised");
  }
}

function bindChoices(key, apply) {
  const options = [...document.querySelectorAll("[data-" + key + "]")];
  for (const button of options) {
    button.addEventListener("click", () => {
      for (const item of options) item.setAttribute("aria-pressed", String(item === button));
      apply(button.dataset[key]);
    });
  }
}
bindChoices("capture", (kind) => {
  proof.dataset.productImage = kind;
  updateProof();
});
function showVersion(version) {
  comparison.dataset.current = version;
  for (const image of comparison.querySelectorAll("img"))
    image.setAttribute("aria-hidden", String(image.dataset.version !== version));
}
bindChoices("edition", showVersion);
showVersion(comparison.dataset.current);

// Copy the displayed text so the command and current-language prompt stay exact.
for (const [button, content, status] of [
  ["copy-install", "install-command", "install-copy-status"],
  ["copy-prompt", "install-prompt", "copy-status"],
])
  document.getElementById(button).addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById(content).textContent);
      document.getElementById(status).textContent = t("copy.done");
    } catch {
      document.getElementById(status).textContent = t("copy.failed");
    }
  });

const language = { locale, onLanguageChange, t };
mountFilm(language);
mountRecording(language);
onLanguageChange(render);
initialize(messages);
mountLayerExplorer(viewer, language);
