// Shared panel logic — used by both popup.js and content.js
// Expects a container element with the standard panel HTML structure inside.

function buildPanelHTML() {
  return `
    <h1 class="cc-title">Cookie Copy</h1>

    <div class="cc-section">
      <div class="cc-section-header cc-staging">
        <span class="cc-env-badge cc-staging-badge">测试环境</span>
        <span class="cc-env-key">Key: <code>_token_staging</code></span>
      </div>
      <div class="cc-domain-list">
        <div class="cc-domain-item">
          <span class="cc-domain-name">desk-staging.shulex.com</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-staging-btn" data-env="staging" data-domain="desk-staging.shulex.com">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://desk-staging.shulex.com" title="跳转登录">↗</button>
          </div>
        </div>
        <div class="cc-domain-item">
          <span class="cc-domain-name">apps-staging.solvea.cx</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-staging-btn" data-env="staging" data-domain="apps-staging.solvea.cx">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://apps-staging.solvea.cx" title="跳转登录">↗</button>
          </div>
        </div>
        <div class="cc-domain-item">
          <span class="cc-domain-name">apps-staging.voc.ai</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-staging-btn" data-env="staging" data-domain="apps-staging.voc.ai">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://apps-staging.voc.ai" title="跳转登录">↗</button>
          </div>
        </div>
      </div>
    </div>

    <div class="cc-section">
      <div class="cc-section-header cc-production">
        <span class="cc-env-badge cc-production-badge">生产环境</span>
        <span class="cc-env-key">Key: <code>_token</code></span>
      </div>
      <div class="cc-domain-list">
        <div class="cc-domain-item">
          <span class="cc-domain-name">desk.shulex.com</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-production-btn" data-env="production" data-domain="desk.shulex.com">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://desk.shulex.com" title="跳转登录">↗</button>
          </div>
        </div>
        <div class="cc-domain-item">
          <span class="cc-domain-name">app.solvea.cx</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-production-btn" data-env="production" data-domain="app.solvea.cx">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://app.solvea.cx" title="跳转登录">↗</button>
          </div>
        </div>
        <div class="cc-domain-item">
          <span class="cc-domain-name">apps.voc.ai</span>
          <div class="cc-btn-group">
            <button class="cc-copy-btn cc-production-btn" data-env="production" data-domain="apps.voc.ai">复制到当前页</button>
            <button class="cc-open-btn" data-url="https://apps.voc.ai" title="跳转登录">↗</button>
          </div>
        </div>
      </div>
    </div>

    <div class="cc-status-bar cc-hidden"></div>
  `;
}

function showPanelStatus(container, message, type = "success") {
  const bar = container.querySelector(".cc-status-bar");
  bar.textContent = message;
  bar.className = `cc-status-bar cc-status-${type}`;
  clearTimeout(bar._timer);
  bar._timer = setTimeout(() => {
    bar.className = "cc-status-bar cc-hidden";
  }, 3000);
}

function bindPanelEvents(container) {
  container.querySelectorAll(".cc-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const env = btn.dataset.env;
      const domain = btn.dataset.domain;

      btn.disabled = true;
      btn.textContent = "复制中...";

      try {
        const result = await chrome.runtime.sendMessage({
          type: "COPY_COOKIE",
          sourceEnv: env,
          sourceDomain: domain,
        });

        showPanelStatus(
          container,
          result.ok ? result.message : result.error,
          result.ok ? "success" : "error"
        );
      } catch (e) {
        showPanelStatus(container, `错误: ${e.message}`, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "复制到当前页";
      }
    });
  });

  container.querySelectorAll(".cc-open-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      chrome.tabs.create({ url: btn.dataset.url });
    });
  });
}
