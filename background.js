const ENV_CONFIG = {
  staging: {
    cookieKey: "_token_staging",
    domains: [
      "desk-staging.shulex.com",
      "apps-staging.solvea.cx",
      "apps-staging.voc.ai",
    ],
  },
  production: {
    cookieKey: "_token",
    domains: ["desk.shulex.com", "app.solvea.cx", "apps.voc.ai"],
  },
};

const LOCAL_PATTERN = /^(localhost|127\.0\.0\.1)$/;

function isLocalTab(url) {
  try {
    return LOCAL_PATTERN.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

// Dynamically switch popup on/off depending on whether the active tab is local.
// On local pages: remove popup so onClicked fires → toggle injected panel.
// On other pages: restore popup.
function updateActionForTab(tab) {
  if (!tab?.url) return;
  if (isLocalTab(tab.url)) {
    chrome.action.setPopup({ tabId: tab.id, popup: "" });
  } else {
    chrome.action.setPopup({ tabId: tab.id, popup: "popup.html" });
  }
}

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId, (tab) => updateActionForTab(tab));
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete") updateActionForTab(tab);
});

chrome.runtime.onInstalled.addListener(() => {
  console.log("Cookie Copy extension installed.");
});

// Monitor 401 responses on local dev pages via webRequest (works for all XHR/fetch)
const LOCAL_URL_PATTERNS = [
  "http://localhost/*",
  "http://localhost:*/*",
  "http://127.0.0.1/*",
  "http://127.0.0.1:*/*",
];

// Debounce per tab: avoid firing multiple times for parallel 401s
const debounceTimers = {};

chrome.webRequest.onCompleted.addListener(
  (details) => {
    if (details.statusCode !== 401) return;
    if (!details.tabId || details.tabId < 0) return;

    const tabId = details.tabId;
    clearTimeout(debounceTimers[tabId]);
    debounceTimers[tabId] = setTimeout(() => {
      delete debounceTimers[tabId];
      chrome.action.setBadgeText({ text: "!", tabId });
      chrome.action.setBadgeBackgroundColor({ color: "#e53935", tabId });
      chrome.tabs.sendMessage(tabId, { type: "SHOW_PANEL" }).catch(() => {});
    }, 200);
  },
  { urls: LOCAL_URL_PATTERNS }
);

// Fires only when popup is "" (i.e. on local pages)
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_PANEL" });
});

// Handle cookie copy requests from popup and content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SET_BADGE") {
    chrome.action.setBadgeText({ text: "!", tabId: sender.tab?.id });
    chrome.action.setBadgeBackgroundColor({ color: "#e53935" });
    sendResponse({});
    return false;
  }

  if (message.type === "CLEAR_BADGE") {
    chrome.action.setBadgeText({ text: "", tabId: sender.tab?.id });
    sendResponse({});
    return false;
  }

  if (message.type === "COPY_COOKIE") {
    handleCopyCookie(message.sourceEnv, message.sourceDomain, message.targetTab)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true; // keep channel open for async response
  }

  if (message.type === "GET_CONFIG") {
    sendResponse({ ok: true, config: ENV_CONFIG });
    return false;
  }
});

async function handleCopyCookie(sourceEnv, sourceDomain, targetTab) {
  const config = ENV_CONFIG[sourceEnv];
  if (!config) return { ok: false, error: "配置错误" };

  // Resolve target tab if not provided
  if (!targetTab) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) return { ok: false, error: "无法获取当前标签页" };
    targetTab = tab;
  }

  let targetDomain;
  try {
    targetDomain = new URL(targetTab.url).hostname;
  } catch {
    return { ok: false, error: "无法解析当前页面域名" };
  }

  // Read cookie from source domain
  let sourceCookie = null;
  for (const scheme of ["https", "http"]) {
    try {
      sourceCookie = await chrome.cookies.get({
        url: `${scheme}://${sourceDomain}`,
        name: config.cookieKey,
      });
      if (sourceCookie) break;
    } catch {
      // continue
    }
  }

  if (!sourceCookie) {
    return {
      ok: false,
      error: `未找到 ${sourceDomain} 的 ${config.cookieKey} cookie，请先登录该环境`,
    };
  }

  const targetUrl = targetTab.url.startsWith("https")
    ? `https://${targetDomain}`
    : `http://${targetDomain}`;

  try {
    await chrome.cookies.set({
      url: targetUrl,
      name: config.cookieKey,
      value: sourceCookie.value,
      domain: targetDomain,
      path: "/",
      secure: sourceCookie.secure,
      httpOnly: sourceCookie.httpOnly,
      sameSite:
        sourceCookie.sameSite === "unspecified" ? "lax" : sourceCookie.sameSite,
      expirationDate: sourceCookie.expirationDate,
    });

    await chrome.tabs.reload(targetTab.id);
    return {
      ok: true,
      message: `✓ 已将 ${sourceDomain} 的 cookie 复制到 ${targetDomain}`,
    };
  } catch (e) {
    return { ok: false, error: `复制失败: ${e.message}` };
  }
}
