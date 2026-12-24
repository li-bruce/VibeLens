/** The clip and Gantt frames are native captures from the same recording per locale.
 * The Chinese session uses event order and the English session uses elapsed time.
 * Use event numbers for seeking so both recordings keep their own timing. */
export function mountRecording({ locale, onLanguageChange, t }) {
  const figure = document.querySelector(".recording");
  const clip = figure.querySelector("#call-clip");
  const play = figure.querySelector("#call-play");
  const chart = figure.querySelector("#gantt");
  const slider = figure.querySelector("#timeline");
  const eventNumber = figure.querySelector("output");
  const buttons = document.querySelectorAll("[data-recording]");
  const film = document.querySelector("#product-film");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let playing = !reduced.matches;
  let frames;

  function paintControl() {
    const active = !clip.paused && !clip.ended;
    play.dataset.playing = String(active);
    play.setAttribute("aria-label", t(active ? "home.trace.pause" : "home.trace.play"));
  }

  // No video download on page load. Pause when the graph leaves the screen,
  // when the film opens, or while the user is inspecting a recorded event.
  function updatePlayback() {
    if (!playing || !visible || document.hidden || film.open || clip.hidden) {
      clip.pause();
      return;
    }
    if (!clip.getAttribute("src")) clip.src = "media/trace-" + locale() + ".mp4";
    clip.play().catch((error) => {
      if (error.name === "AbortError") return;
      playing = false;
      paintControl();
    });
  }

  function seek() {
    const index = slider.valueAsNumber - Number(slider.min);
    eventNumber.textContent = slider.value;
    slider.setAttribute("aria-valuetext", t("home.trace.ordinal") + " " + slider.value);
    if (chart.hidden) return;
    // Fetch the selected still first. Preload its neighbors only on first use.
    const url = (i) => `images/overview/replay-${locale()}-${i}.webp`;
    chart.src = url(index);
    if (!frames) {
      frames = Array.from({ length: Number(slider.max) - Number(slider.min) + 1 }, (_, i) => {
        const frame = new Image();
        frame.src = url(i);
        return frame;
      });
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const timeline = button.dataset.recording === "timeline";
      for (const other of buttons) other.setAttribute("aria-pressed", String(button === other));
      figure.dataset.mode = button.dataset.recording;
      clip.hidden = timeline;
      chart.hidden = !timeline;
      figure.querySelector(".calls-control").hidden = timeline;
      figure.querySelector(".seek-control").hidden = !timeline;
      seek();
      updatePlayback();
    });
  }
  slider.addEventListener("input", seek);
  play.addEventListener("click", () => {
    playing = clip.paused || clip.ended;
    if (clip.ended) clip.currentTime = 0;
    updatePlayback();
  });
  clip.addEventListener("play", paintControl);
  clip.addEventListener("pause", paintControl);
  clip.addEventListener("ended", () => {
    playing = false;
    paintControl();
  });
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    },
    { threshold: 0.25 },
  ).observe(figure);
  new MutationObserver(updatePlayback).observe(film, { attributeFilter: ["open"] });
  document.addEventListener("visibilitychange", updatePlayback);
  reduced.addEventListener("change", () => {
    playing = !reduced.matches;
    updatePlayback();
  });
  onLanguageChange(() => {
    frames = null;
    clip.poster = "images/overview/trace-" + locale() + ".jpg";
    if (clip.hasAttribute("src")) {
      clip.removeAttribute("src");
      clip.load();
    }
    chart.alt = t("home.trace.image");
    seek();
    paintControl();
    updatePlayback();
  });
}
