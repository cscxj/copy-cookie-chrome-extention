// Content script: intercept 401 responses on localhost/IP pages, show floating panel

const LOCAL_PATTERN =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)$/;

function isLocalHost() {
  return LOCAL_PATTERN.test(location.hostname);
}

if (!isLocalHost()) {
  // Only run on localhost / private IP pages
} else {
  let panelVisible = false;
  let panelEl = null;

  function mountPanel() {
    const host = document.createElement("div");
    host.id = "__cookie-copy-host__";
    host.style.cssText =
      "position:fixed;top:16px;right:16px;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = chrome.runtime.getURL("content-panel.css");

    const wrapper = document.createElement("div");
    wrapper.className = "cc-floating-panel";

    const closeBtn = document.createElement("button");
    closeBtn.className = "cc-close-btn";
    closeBtn.textContent = "✕";
    closeBtn.title = "关闭";
    closeBtn.addEventListener("click", hidePanel);

    const inner = document.createElement("div");
    inner.className = "cc-panel-inner";
    inner.innerHTML = buildPanelHTML();

    wrapper.appendChild(closeBtn);
    wrapper.appendChild(inner);
    shadow.appendChild(style);
    shadow.appendChild(wrapper);
    document.documentElement.appendChild(host);

    bindPanelEvents(inner);
    panelEl = host;
  }

  function createPanel() {
    if (panelEl) return;
    // document_start: documentElement may exist but body may not yet
    if (document.body) {
      mountPanel();
    } else {
      document.addEventListener("DOMContentLoaded", mountPanel, { once: true });
    }
  }

  function showPanel() {
    if (!panelEl) createPanel();
    panelEl.style.display = "block";
    panelVisible = true;
    chrome.runtime.sendMessage({ type: "CLEAR_BADGE" }).catch(() => {});
  }

  function hidePanel() {
    if (panelEl) panelEl.style.display = "none";
    panelVisible = false;
  }

  // Listen for messages from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "SHOW_PANEL") {
      if (!panelVisible) showPanel();
    } else if (message.type === "TOGGLE_PANEL") {
      panelVisible ? hidePanel() : showPanel();
    }
  });
}
