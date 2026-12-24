/** Keep the overview independent of the interactive demo and its graph data. */
export function mountFilm({ locale, onLanguageChange, t }) {
  const launch = document.getElementById("watch-film");
  const dialog = document.getElementById("product-film");
  const video = dialog.querySelector("video");
  const status = dialog.querySelector(".film-status");

  onLanguageChange(() => {
    launch.href = `media/vibelens-${locale()}.mp4`;
  });

  // The localized link still works without modal support and in a new tab.
  if (!dialog.showModal) return;
  launch.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    dialog.showModal();
    status.textContent = t("home.film.loading");
    video.src = launch.href;
    video.play().catch(() => {
      // The browser may require a second gesture. Leave native controls available.
      if (dialog.open && !video.error) status.textContent = "";
    });
  });

  video.addEventListener("loadeddata", () => (status.textContent = ""));
  video.addEventListener("error", () => {
    if (dialog.open) status.textContent = t("home.film.error");
  });
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  // Escape, backdrop clicks and the close button must all stop sound and downloads.
  dialog.addEventListener("close", () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
    status.textContent = "";
  });
}
