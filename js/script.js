let storeApps = [];

document.addEventListener("DOMContentLoaded", () => {
  initHeaderInfo();
  bindControls();
  fetchStoreApps();
});

function initHeaderInfo() {
  const titleEl = document.getElementById("storeTitle");
  const subEl = document.getElementById("storeTagline");
  const sourceLink = document.getElementById("sourceRepoLink");
  const yearEl = document.getElementById("footerYear");

  if (titleEl) titleEl.textContent = STORE_CONFIG.storeName;
  if (subEl) subEl.textContent = STORE_CONFIG.tagline;
  if (sourceLink) sourceLink.href = STORE_CONFIG.sourceUrl;
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

function bindControls() {
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");

  if (searchInput) {
    searchInput.addEventListener("input", () => applyFilterAndSort());
  }
  if (sortSelect) {
    sortSelect.addEventListener("change", () => applyFilterAndSort());
  }
}

async function fetchStoreApps() {
  const statusEl = document.getElementById("statusBanner");
  const gridEl = document.getElementById("appsGrid");
  const owner = STORE_CONFIG.sourceOwner;

  try {
    // محاولة الجلب من مستودعات الحساب أو المنظمة
    let reposRes = await fetch(`https://api.github.com/users/${owner}/repos?sort=updated&per_page=${STORE_CONFIG.perPage}`);
    if (!reposRes.ok) {
      throw new Error(`تعذر الاتصال بمصدر التطبيقات (${reposRes.status})`);
    }

    const rawRepos = await reposRes.json();
    const excluded = new Set((STORE_CONFIG.excludedRepos || []).map(x => x.toLowerCase()));

    const validRepos = rawRepos.filter(repo => !excluded.has(repo.name.toLowerCase()));

    // جلب بيانات آخر إصدار (Latest Release) لكل مستودع بالتوازي
    const appsWithReleases = await Promise.all(
      validRepos.map(async (repo) => {
        let releaseInfo = {
          version: null,
          downloadUrl: `${repo.html_url}/releases`,
          assetName: null,
          assetSize: null,
          hasDirectAsset: false,
          releaseDate: null
        };

        try {
          const relRes = await fetch(`https://api.github.com/repos/${owner}/${repo.name}/releases/latest`);
          if (relRes.ok) {
            const relData = await relRes.json();
            releaseInfo.version = relData.tag_name || relData.name || null;
            releaseInfo.releaseDate = relData.published_at || null;
            releaseInfo.downloadUrl = relData.html_url || `${repo.html_url}/releases`;

            if (Array.isArray(relData.assets) && relData.assets.length > 0) {
              const primaryAsset = relData.assets[0];
              releaseInfo.downloadUrl = primaryAsset.browser_download_url;
              releaseInfo.assetName = primaryAsset.name;
              releaseInfo.assetSize = formatBytes(primaryAsset.size);
              releaseInfo.hasDirectAsset = true;
            }
          }
        } catch (_) {
          // في حال عدم وجود Release منشور، نعتمد رابط صفحة الإصدارات الافتراضي
        }

        return {
          id: repo.id,
          name: repo.name,
          displayName: formatAppName(repo.name),
          description: repo.description || "تطبيق رسمي من مستودعات Appora Store.",
          language: repo.language || "App",
          updatedAt: releaseInfo.releaseDate || repo.pushed_at || repo.updated_at,
          stars: repo.stargazers_count || 0,
          repoUrl: repo.html_url,
          releasesPageUrl: `${repo.html_url}/releases`,
          ...releaseInfo
        };
      })
    );

    storeApps = appsWithReleases;

    if (storeApps.length === 0) {
      statusEl.textContent = "لا توجد تطبيقات منشورة في المصدر حالياً.";
      return;
    }

    statusEl.style.display = "none";
    updateCountBadge(storeApps.length);
    applyFilterAndSort();
  } catch (err) {
    statusEl.className = "status-box error";
    statusEl.innerHTML = `
      <strong>تعذر جلب قائمة التطبيقات حالياً.</strong><br/>
      تأكد من اتصال الإنترنت أو من توفر المستودعات في <a href="${STORE_CONFIG.sourceUrl}" target="_blank" rel="noopener">${STORE_CONFIG.sourceUrl}</a>
    `;
    if (gridEl) gridEl.innerHTML = "";
  }
}

function applyFilterAndSort() {
  const query = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  const sortBy = document.getElementById("sortSelect")?.value || "updated";

  let filtered = storeApps.filter(app =>
    app.name.toLowerCase().includes(query) ||
    app.displayName.toLowerCase().includes(query) ||
    app.description.toLowerCase().includes(query) ||
    (app.language && app.language.toLowerCase().includes(query))
  );

  if (sortBy === "name") {
    filtered.sort((a, b) => a.displayName.localeCompare(b.displayName));
  } else {
    filtered.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  updateCountBadge(filtered.length);
  renderApps(filtered);
}

function renderApps(apps) {
  const gridEl = document.getElementById("appsGrid");
  const statusEl = document.getElementById("statusBanner");
  if (!gridEl) return;

  if (apps.length === 0) {
    gridEl.innerHTML = "";
    statusEl.style.display = "block";
    statusEl.className = "status-box";
    statusEl.textContent = "لا توجد تطبيقات مطابقة لعبارة البحث.";
    return;
  }

  statusEl.style.display = "none";

  gridEl.innerHTML = apps.map(app => {
    const initials = app.displayName.slice(0, 2);
    const versionLabel = app.version ? app.version : "Latest";
    const formattedDate = formatDateArabic(app.updatedAt);

    const downloadBtnText = app.hasDirectAsset
      ? `⬇ تحميل مباشر${app.assetSize ? ` (${app.assetSize})` : ""}`
      : "⬇ صفحة التحميل (Releases)";

    const downloadBtnClass = app.hasDirectAsset ? "btn-download" : "btn-download no-release";

    return `
      <article class="app-card">
        <div>
          <div class="app-card-top">
            <div class="app-icon ltr">${escapeHtml(initials)}</div>
            <div class="app-title-wrap">
              <h2 class="app-name ltr">${escapeHtml(app.displayName)}</h2>
              <div class="app-badges">
                <span class="version-badge ltr">${escapeHtml(versionLabel)}</span>
                ${app.language ? `<span class="lang-badge ltr">${escapeHtml(app.language)}</span>` : ""}
              </div>
            </div>
          </div>

          <p class="app-desc">${escapeHtml(app.description)}</p>
        </div>

        <div>
          <div class="app-info-table">
            <span class="app-info-item">آخر تعديل: <strong>${formattedDate}</strong></span>
            ${app.assetName ? `<span class="app-info-item ltr" title="${escapeHtml(app.assetName)}">📦 ${escapeHtml(truncateText(app.assetName, 22))}</span>` : ""}
          </div>

          <div class="app-actions">
            <a href="${app.downloadUrl}" target="_blank" rel="noopener" class="${downloadBtnClass}">
              ${downloadBtnText}
            </a>
            <a href="${app.repoUrl}" target="_blank" rel="noopener" class="btn-repo" title="عرض المستودع على GitHub">
              المصدر
            </a>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function updateCountBadge(count) {
  const el = document.getElementById("appsCount");
  if (el) el.textContent = `عدد التطبيقات: ${count}`;
}

function formatAppName(repoName) {
  return repoName.replace(/[-_]+/g, " ").replace(/\w/g, c => c.toUpperCase());
}

function formatDateArabic(isoString) {
  if (!isoString) return "غير محدد";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "غير محدد";
  return d.toLocaleDateString("ar-IQ", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "";
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

function truncateText(text, max) {
  return text.length > max ? text.slice(0, max - 3) + "..." : text;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
