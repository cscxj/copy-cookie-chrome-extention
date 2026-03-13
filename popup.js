document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("panel-root");
  container.innerHTML = buildPanelHTML();
  bindPanelEvents(container);
});
