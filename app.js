(() => {
  "use strict";

  const STORAGE_KEY = "jigar_portfolio_studio_v7";
  const STUDIO_UNLOCK_KEY = "jigar_studio_unlocked_v1";
  const STUDIO_PASS_HASH = "bd8a8ba0f53827a1d67ee0e464bde36873834f2ab64ef21f3e9206982cd587ac";
  const CATEGORIES = ["All", "Reels", "Cinematic", "Events", "Commercial", "Editing"];
  let pendingStudioArgs = null;

  const defaultData = clone(window.PORTFOLIO_DATA || { profile: {}, services: [], projects: [] });
  let state = loadState();
  let activeCategory = "All";
  let currentLightboxIndex = -1;
  let currentLightboxProject = null;
  let visibleProjects = [];
  let toastTimer = null;

  /* ---------------- Helpers ---------------- */

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, allowDataImage = false) {
    const val = String(url ?? "").trim();
    if (!val) return "";
    if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(val)) return val;
    if (/^(assets\/|\.?\/)/i.test(val)) return val;
    try {
      const u = new URL(val);
      if (u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:" || u.protocol === "tel:") {
        return u.href;
      }
    } catch {
      return "";
    }
    return "";
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profile && Array.isArray(parsed.projects)) {
          return {
            profile: {
              ...clone(defaultData.profile),
              ...parsed.profile,
              socials: {
                ...(defaultData.profile.socials || {}),
                ...(parsed.profile.socials || {})
              }
            },
            services: Array.isArray(parsed.services) ? parsed.services : clone(defaultData.services),
            projects: parsed.projects
          };
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return clone(defaultData);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast("Storage full — use smaller cover images or URL links.");
    }
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
  }

  function copyText(text, successMsg = "Copied!") {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch {
      showToast("Could not copy — please copy manually.");
    }
    ta.remove();
  }

  /* ---------------- Video Platform Parser ---------------- */

  function parseVideoLink(rawUrl) {
    const url = safeUrl(rawUrl);
    if (!url) return { type: "none", label: "Link", embedUrl: "", thumb: "", externalUrl: "" };

    // YouTube
    const ytMatch = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    if (ytMatch) {
      const id = ytMatch[1];
      return {
        type: "youtube",
        label: url.includes("/shorts/") ? "YT Shorts" : "YouTube",
        embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        externalUrl: url
      };
    }

    // Instagram Reel / Post / TV
    const igMatch = url.match(/instagram\.com\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i);
    if (igMatch) {
      const kind = igMatch[1].toLowerCase() === "reels" ? "reel" : igMatch[1].toLowerCase();
      const code = igMatch[2];
      return {
        type: "instagram",
        label: "Instagram",
        embedUrl: `https://www.instagram.com/${kind}/${code}/embed/captioned/`,
        thumb: "",
        externalUrl: url
      };
    }

    // Instagram /share/ links (short redirect links)
    if (/instagram\.com\/share\/[a-zA-Z0-9_-]+/i.test(url)) {
      return { type: "instagram-share", label: "Instagram", embedUrl: "", thumb: "", externalUrl: url };
    }

    // Instagram Profile
    if (/instagram\.com/i.test(url)) {
      return { type: "instagram-profile", label: "Instagram", embedUrl: "", thumb: "", externalUrl: url };
    }

    // Vimeo
    const vmMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (vmMatch) {
      return {
        type: "vimeo",
        label: "Vimeo",
        embedUrl: `https://player.vimeo.com/video/${vmMatch[1]}?autoplay=1`,
        thumb: "",
        externalUrl: url
      };
    }

    // Google Drive
    const gdMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (gdMatch) {
      return {
        type: "gdrive",
        label: "Drive",
        embedUrl: `https://drive.google.com/file/d/${gdMatch[1]}/preview`,
        thumb: "",
        externalUrl: url
      };
    }

    // Direct Video File
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) {
      return { type: "direct", label: "Video", embedUrl: url, thumb: "", externalUrl: url };
    }

    return { type: "external", label: "Watch Link", embedUrl: "", thumb: "", externalUrl: url };
  }

  function getThumbnail(project) {
    const custom = safeUrl(project.thumbnail, true);
    if (custom) return custom;
    const parsed = parseVideoLink(project.url);
    return parsed.thumb || "";
  }

  /* ---------------- Icons ---------------- */

  const ICONS = {
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>`,
    youtube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`
  };

  /* ---------------- Render Functions ---------------- */

  function renderProfile() {
    const p = state.profile;
    document.title = `${p.fullName || "Jigar J. Bhadreshwara"} — Videographer & Video Editor`;

    setText("navBrand", (p.firstName || p.brandMark || "JIGAR").toUpperCase());
    setText("heroBadge", p.badge || "Available for Freelance");
    setText("heroFirstName", p.firstName || "JIGAR");
    setText("heroLastName", p.lastName || "BHADRESHWARA");
    setText("heroRole", p.roleLine || "Videographer · Video Editor");
    setText("heroTagline", p.tagline || "");
    setText("heroCityMeta", `${(p.city || "Ahmedabad").split(",")[0].toUpperCase()} · IN`);
    setText("aboutBio", p.bio || "");
    setText("aboutEdu", p.education || "");
    setText("aboutCityTag", (p.city || "Ahmedabad").split(",")[0].toUpperCase());
    setText("contactCityText", p.city || "Ahmedabad, Gujarat");
    setText("footerBrand", (p.fullName || "Jigar J. Bhadreshwara").toUpperCase());
    setText("currentYear", new Date().getFullYear());

    const emailLink = document.getElementById("contactEmailLink");
    if (emailLink) {
      emailLink.textContent = p.email || "";
      emailLink.href = p.email ? `mailto:${p.email}` : "#";
    }

    const phoneLink = document.getElementById("contactPhoneLink");
    if (phoneLink) {
      phoneLink.textContent = p.phoneDisplay || "";
      phoneLink.href = p.phoneDisplay ? `tel:${p.phoneDisplay.replace(/[^+\d]/g, "")}` : "#";
    }

    const waBtn = document.getElementById("contactWhatsappBtn");
    if (waBtn) {
      const waDigits = String(p.whatsappNumber || "").replace(/\D/g, "");
      const hello = encodeURIComponent(`Hi ${p.firstName || "Jigar"}, I saw your portfolio and would like to discuss a video project!`);
      waBtn.href = waDigits ? `https://wa.me/${waDigits}?text=${hello}` : "#";
    }

    const igBtn = document.getElementById("contactInstaBtn");
    if (igBtn) {
      const igUrl = safeUrl(p.socials?.instagram);
      igBtn.href = igUrl || "#";
      igBtn.style.display = igUrl ? "inline-flex" : "none";
    }

    // Social pills in Hero & Footer
    const socialItems = [
      { key: "instagram", label: "Instagram", url: safeUrl(p.socials?.instagram), icon: ICONS.instagram },
      { key: "youtube", label: "YouTube", url: safeUrl(p.socials?.youtube), icon: ICONS.youtube },
      { key: "email", label: "Email", url: p.email ? `mailto:${p.email}` : "", icon: ICONS.mail }
    ].filter((s) => s.url);

    const heroSocials = document.getElementById("heroSocials");
    if (heroSocials) {
      heroSocials.innerHTML = socialItems
        .map(
          (s) => `
          <a href="${escapeHtml(s.url)}" ${s.key === "email" ? "" : 'target="_blank" rel="noopener"'} class="social-pill">
            ${s.icon}
            <span>${escapeHtml(s.label)}</span>
          </a>`
        )
        .join("");
    }

    const footerSocials = document.getElementById("footerSocials");
    if (footerSocials) {
      footerSocials.innerHTML = socialItems
        .map(
          (s) => `<a href="${escapeHtml(s.url)}" ${s.key === "email" ? "" : 'target="_blank" rel="noopener"'}>${escapeHtml(s.label)}</a>`
        )
        .join("");
    }

    // Stats
    const statsGrid = document.getElementById("statsGrid");
    if (statsGrid) {
      statsGrid.innerHTML = (p.stats || [])
        .map(
          (st) => `
          <div class="stat-box">
            <span class="stat-val">${escapeHtml(st.value)}</span>
            <span class="stat-lbl">${escapeHtml(st.label)}</span>
          </div>`
        )
        .join("");
    }

    // Tools
    const toolsChips = document.getElementById("toolsChips");
    if (toolsChips) {
      toolsChips.innerHTML = (p.tools || [])
        .map((t) => `<span class="tool-chip">${escapeHtml(t)}</span>`)
        .join("");
    }
  }

  function renderServices() {
    const grid = document.getElementById("servicesGrid");
    if (!grid) return;
    grid.innerHTML = (state.services || [])
      .map(
        (sv) => `
        <article class="service-card reveal in-view">
          <span class="service-num mono">${escapeHtml(sv.num)}</span>
          <h3>${escapeHtml(sv.title)}</h3>
          <p>${escapeHtml(sv.desc)}</p>
          <div class="service-tags">
            ${(sv.tags || []).map((t) => `<span>${escapeHtml(t)}</span>`).join("")}
          </div>
        </article>`
      )
      .join("");
  }

  function renderFilters() {
    const tabsEl = document.getElementById("filterTabs");
    if (!tabsEl) return;

    const counts = { All: state.projects.length };
    CATEGORIES.slice(1).forEach((cat) => {
      counts[cat] = state.projects.filter((p) => p.category === cat).length;
    });

    tabsEl.innerHTML = CATEGORIES.filter((c) => c === "All" || counts[c] > 0)
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-tab ${activeCategory === cat ? "active" : ""}"
          data-cat="${escapeHtml(cat)}"
          role="tab"
          aria-selected="${activeCategory === cat}"
        >
          ${escapeHtml(cat)}<span class="tab-count">${counts[cat]}</span>
        </button>`
      )
      .join("");

    tabsEl.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCategory = btn.dataset.cat;
        renderFilters();
        renderWorkGrid();
      });
    });
  }

  function formatViewsLabel(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    return /view/i.test(val) ? val : `${val} views`;
  }

  function renderStatsPills(proj) {
    const items = [];
    if (proj.views) items.push(`<span class="stat-pill stat-pill--view" title="Views">👁 ${escapeHtml(formatViewsLabel(proj.views))}</span>`);
    if (proj.likes) items.push(`<span class="stat-pill stat-pill--like" title="Likes">♥ ${escapeHtml(proj.likes)}</span>`);
    if (proj.comments) items.push(`<span class="stat-pill" title="Comments">💬 ${escapeHtml(proj.comments)}</span>`);
    return items.join("");
  }

  function renderWorkGrid() {
    const grid = document.getElementById("workGrid");
    if (!grid) return;

    visibleProjects =
      activeCategory === "All"
        ? state.projects
        : state.projects.filter((p) => p.category === activeCategory);

    if (!visibleProjects.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>No videos in this category yet.</p>
          <button type="button" class="btn btn-secondary" id="emptyAddBtn">+ Add Your First Link</button>
        </div>`;
      const btn = document.getElementById("emptyAddBtn");
      if (btn) btn.addEventListener("click", () => openStudio("videos"));
      return;
    }

    grid.innerHTML = visibleProjects
      .map((proj, idx) => {
        const parsed = parseVideoLink(proj.url);
        const thumb = getThumbnail(proj);
        const extUrl = safeUrl(proj.url);

        return `
          <article class="work-card" data-idx="${idx}" tabindex="0" role="button" aria-label="Open ${escapeHtml(proj.title)}">
            <div class="work-thumb">
              ${
                thumb
                  ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(proj.title)}" loading="lazy" />`
                  : `<div class="work-thumb-fallback">${escapeHtml(parsed.label)}</div>`
              }
              <div class="work-overlay">
                <div class="work-badges">
                  <div class="badge-left">
                    <span class="pill pill-platform">${escapeHtml(parsed.label)}</span>
                    <span class="pill">${escapeHtml(proj.aspect || "16:9")}</span>
                    ${proj.isSample ? `<span class="pill pill-sample">Sample</span>` : ""}
                  </div>
                </div>
                <div class="play-fab" aria-hidden="true">${ICONS.play}</div>
                ${proj.duration ? `<span class="work-duration">${escapeHtml(proj.duration)}</span>` : `<span></span>`}
              </div>
            </div>
            <div class="work-body">
              <div class="work-meta-line mono">
                <span>${escapeHtml(proj.category || "Video")}</span>
                <span>${proj.views ? `👁 ${escapeHtml(formatViewsLabel(proj.views))}` : ""}</span>
              </div>
              <h3 class="work-title">${escapeHtml(proj.title)}</h3>
              <p class="work-role">${escapeHtml(proj.role || proj.client || "Shoot & Edit")}</p>
              ${
                proj.views || proj.likes || proj.comments
                  ? `<div class="work-stats-row mono">${renderStatsPills(proj)}</div>`
                  : ""
              }
              <div class="work-footer">
                <span>${escapeHtml(proj.client || "Portfolio Piece")}</span>
                ${
                  extUrl
                    ? `<a class="work-ext-link" href="${escapeHtml(extUrl)}" target="_blank" rel="noopener" data-stop-card="1">Open ↗</a>`
                    : ""
                }
              </div>
            </div>
          </article>`;
      })
      .join("");

    grid.querySelectorAll(".work-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-stop-card]")) return;
        openLightbox(Number(card.dataset.idx));
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openLightbox(Number(card.dataset.idx));
        }
      });
    });
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  /* ---------------- Lightbox Modal ---------------- */

  function openLightbox(idxOrProj) {
    let proj = null;
    const isStandalone = typeof idxOrProj === "object" && idxOrProj !== null;
    if (isStandalone) {
      currentLightboxIndex = -1;
      proj = idxOrProj;
    } else {
      if (idxOrProj < 0 || idxOrProj >= visibleProjects.length) return;
      currentLightboxIndex = idxOrProj;
      proj = visibleProjects[idxOrProj];
    }
    currentLightboxProject = proj;

    const navEl = document.querySelector(".lightbox-nav");
    if (navEl) navEl.style.display = isStandalone || visibleProjects.length <= 1 ? "none" : "flex";

    const parsed = parseVideoLink(proj.url);
    const thumb = getThumbnail(proj);
    const stage = document.getElementById("lbStage");
    const modal = document.getElementById("lightboxModal");

    setText("lbCategory", (proj.category || "VIDEO").toUpperCase());
    setText("lbDuration", proj.duration || proj.aspect || "HD");
    setText("lbPlatform", parsed.label);
    const lbStats = document.getElementById("lbStats");
    if (lbStats) {
      const statsHtml = renderStatsPills(proj);
      lbStats.innerHTML = statsHtml;
      lbStats.hidden = !statsHtml;
    }
    setText("lbTitle", proj.title);
    setText("lbRole", proj.role || proj.client || "");
    setText("lbDesc", proj.description || "");

    const extBtn = document.getElementById("lbExternalBtn");
    if (extBtn) {
      extBtn.href = parsed.externalUrl || "#";
      extBtn.textContent = parsed.type === "direct" ? "Open Full Video ↗" : `Open on ${parsed.label} ↗`;
      extBtn.style.display = parsed.externalUrl ? "inline-flex" : "none";
    }

    // Build stage content
    if (parsed.type === "youtube" || parsed.type === "vimeo" || parsed.type === "gdrive") {
      stage.innerHTML = `<iframe src="${escapeHtml(parsed.embedUrl)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen title="${escapeHtml(proj.title)}"></iframe>`;
    } else if (parsed.type === "direct") {
      stage.innerHTML = `<video src="${escapeHtml(parsed.embedUrl)}" controls autoplay playsinline poster="${escapeHtml(thumb)}"></video>`;
    } else if (parsed.type === "instagram") {
      renderPosterWithEmbedOption(stage, proj, parsed, thumb);
    } else {
      stage.innerHTML = `
        <div class="lb-poster-wrap">
          ${thumb ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(proj.title)}" />` : ""}
          <div class="lb-poster-overlay">
            ${
              parsed.externalUrl
                ? `<a href="${escapeHtml(parsed.externalUrl)}" target="_blank" rel="noopener" class="btn btn-primary">Watch on ${escapeHtml(parsed.label)} ↗</a>`
                : ""
            }
            <span class="lb-embed-hint mono">${
              proj.isSample
                ? "Sample slot — replace with your real Instagram / YouTube link in Manage"
                : "Click above to watch in full quality"
            }</span>
          </div>
        </div>`;
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function renderPosterWithEmbedOption(stage, proj, parsed, thumb) {
    stage.innerHTML = `
      <div class="lb-poster-wrap">
        ${thumb ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(proj.title)}" />` : ""}
        <div class="lb-poster-overlay">
          <button type="button" class="btn btn-primary" id="loadIgEmbedBtn">Preview Reel Inside Site</button>
          <a href="${escapeHtml(parsed.externalUrl)}" target="_blank" rel="noopener" class="btn btn-secondary">Open on Instagram ↗</a>
          <span class="lb-embed-hint mono">Tip: Instagram blocks some embeds on private reels or local files — direct link always works!</span>
        </div>
      </div>`;
    const btn = document.getElementById("loadIgEmbedBtn");
    if (btn) {
      btn.addEventListener("click", () => {
        stage.innerHTML = `<iframe class="insta-embed" src="${escapeHtml(parsed.embedUrl)}" allowfullscreen loading="lazy" title="${escapeHtml(proj.title)}"></iframe>`;
      });
    }
  }

  function closeLightbox() {
    const modal = document.getElementById("lightboxModal");
    const stage = document.getElementById("lbStage");
    if (stage) stage.innerHTML = "";
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
    currentLightboxIndex = -1;
    currentLightboxProject = null;
  }

  function stepLightbox(dir) {
    if (!visibleProjects.length || currentLightboxIndex < 0) return;
    const next = (currentLightboxIndex + dir + visibleProjects.length) % visibleProjects.length;
    openLightbox(next);
  }

  /* ---------------- Studio Password Gate ---------------- */

  function isStudioUnlocked() {
    try {
      return sessionStorage.getItem(STUDIO_UNLOCK_KEY) === "1";
    } catch {
      return false;
    }
  }

  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const asciiBitLength = ascii.length * 8;
    let hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = hash[primeCounter] || ((Math.pow(candidate, 0.5) * maxWord) | 0);
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    hash = hash.slice(0, 8);
    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      if (j >> 8) return "";
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    return hash.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  async function hashPassword(str) {
    if (window.crypto && crypto.subtle && typeof TextEncoder !== "undefined") {
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      } catch {
        // fall through to JS fallback
      }
    }
    return sha256Fallback(str);
  }

  function promptStudioUnlock(tab = "videos", editProjectId = null) {
    pendingStudioArgs = { tab, editProjectId };
    const modal = document.getElementById("studioLockModal");
    const input = document.getElementById("studioPassInput");
    const err = document.getElementById("studioLockError");
    if (err) err.textContent = "";
    if (input) input.value = "";
    if (modal) {
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      setTimeout(() => input?.focus(), 60);
    }
  }

  function closeStudioLock() {
    const modal = document.getElementById("studioLockModal");
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
    pendingStudioArgs = null;
  }

  /* ---------------- Studio Drawer (Add / Edit Links) ---------------- */

  function openStudio(tab = "videos", editProjectId = null) {
    if (!isStudioUnlocked()) {
      promptStudioUnlock(tab, editProjectId);
      return;
    }
    const drawer = document.getElementById("studioDrawer");
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    switchStudioTab(tab);
    renderStudioProjectList();
    fillProfileForm();

    if (editProjectId) {
      startEditingProject(editProjectId);
    }
  }

  function closeStudio() {
    const drawer = document.getElementById("studioDrawer");
    drawer.hidden = true;
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function switchStudioTab(tabName) {
    document.querySelectorAll(".dtab").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".dpanel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${tabName}`);
    });
  }

  function renderStudioProjectList() {
    const list = document.getElementById("studioProjectList");
    const count = document.getElementById("projectCount");
    if (count) count.textContent = state.projects.length;
    if (!list) return;

    list.innerHTML = state.projects
      .map((p, i) => {
        const thumb = getThumbnail(p);
        const parsed = parseVideoLink(p.url);
        return `
          <div class="sp-item">
            ${
              thumb
                ? `<img class="sp-thumb" src="${escapeHtml(thumb)}" alt="" />`
                : `<div class="sp-thumb"></div>`
            }
            <div class="sp-meta">
              <div class="sp-title">${escapeHtml(p.title)}</div>
              <div class="sp-sub mono">${escapeHtml(p.category)} · ${escapeHtml(parsed.label)}${p.isSample ? " · Sample" : ""}</div>
            </div>
            <div class="sp-actions">
              <button class="sp-btn" type="button" data-action="up" data-idx="${i}" title="Move up">↑</button>
              <button class="sp-btn" type="button" data-action="down" data-idx="${i}" title="Move down">↓</button>
              <button class="sp-btn" type="button" data-action="edit" data-id="${escapeHtml(p.id)}" title="Edit">✎</button>
              <button class="sp-btn del" type="button" data-action="del" data-id="${escapeHtml(p.id)}" title="Delete">✕</button>
            </div>
          </div>`;
      })
      .join("");

    list.querySelectorAll(".sp-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.action;
        if (action === "edit") startEditingProject(btn.dataset.id);
        if (action === "del") deleteProject(btn.dataset.id);
        if (action === "up") moveProject(Number(btn.dataset.idx), -1);
        if (action === "down") moveProject(Number(btn.dataset.idx), 1);
      });
    });
  }

  function startEditingProject(id) {
    const p = state.projects.find((item) => item.id === id);
    if (!p) return;
    document.getElementById("pfId").value = p.id;
    document.getElementById("pfUrl").value = p.url || "";
    document.getElementById("pfTitle").value = p.title || "";
    document.getElementById("pfCategory").value = p.category || "Reels";
    document.getElementById("pfAspect").value = p.aspect || "9:16";
    document.getElementById("pfDuration").value = p.duration || "";
    document.getElementById("pfYear").value = p.year || String(new Date().getFullYear());
    document.getElementById("pfRole").value = p.role || "";
    document.getElementById("pfClient").value = p.client || "";
    document.getElementById("pfViews").value = p.views || "";
    document.getElementById("pfLikes").value = p.likes || "";
    document.getElementById("pfComments").value = p.comments || "";
    document.getElementById("pfThumb").value = p.thumbnail || "";
    document.getElementById("pfDesc").value = p.description || "";
    document.getElementById("pfFeatured").checked = Boolean(p.featured);

    document.getElementById("pfHeading").textContent = "Edit Video / Link";
    document.getElementById("pfSubmitBtn").textContent = "Save Video Changes";
    document.getElementById("pfCancelEdit").hidden = false;
    document.getElementById("pfThumbStatus").textContent = "Auto-compressed for fast loading";
    switchStudioTab("videos");
    document.querySelector(".drawer-body").scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetProjectForm() {
    document.getElementById("projectForm").reset();
    document.getElementById("pfId").value = "";
    document.getElementById("pfYear").value = String(new Date().getFullYear());
    document.getElementById("pfHeading").textContent = "Add New Video / Link";
    document.getElementById("pfSubmitBtn").textContent = "+ Add to Portfolio";
    document.getElementById("pfCancelEdit").hidden = true;
    document.getElementById("pfThumbStatus").textContent = "Auto-compressed for fast loading";
    document.getElementById("pfUrlHint").textContent = "Supports Instagram, YouTube, Shorts, Vimeo, Google Drive, MP4";
  }

  function deleteProject(id) {
    state.projects = state.projects.filter((p) => p.id !== id);
    saveState();
    renderAll();
    renderStudioProjectList();
    showToast("Video removed.");
  }

  function moveProject(idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= state.projects.length) return;
    const temp = state.projects[idx];
    state.projects[idx] = state.projects[target];
    state.projects[target] = temp;
    saveState();
    renderAll();
    renderStudioProjectList();
  }

  function fillProfileForm() {
    const p = state.profile;
    document.getElementById("prFirst").value = p.firstName || "";
    document.getElementById("prLast").value = p.lastName || "";
    document.getElementById("prRole").value = p.roleLine || "";
    document.getElementById("prBadge").value = p.badge || "";
    document.getElementById("prCity").value = p.city || "";
    document.getElementById("prTagline").value = p.tagline || "";
    document.getElementById("prBio").value = p.bio || "";
    document.getElementById("prShowreel").value = p.showreelUrl || "";
    document.getElementById("prInsta").value = p.socials?.instagram || "";
    document.getElementById("prYt").value = p.socials?.youtube || "";
    document.getElementById("prPhone").value = p.phoneDisplay || "";
    document.getElementById("prWhatsapp").value = p.whatsappNumber || "";
    document.getElementById("prEmail").value = p.email || "";
    document.getElementById("prTools").value = (p.tools || []).join(", ");
  }

  function compressImageToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const maxW = 960;
          const scale = Math.min(1, maxW / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function buildPortfolioDataFileContent() {
    return `/**
 * JIGAR J. BHADRESHWARA — Portfolio Data Configuration
 * Updated via Studio Mode on ${new Date().toLocaleDateString("en-IN")}
 */

window.PORTFOLIO_DATA = ${JSON.stringify(state, null, 2)};
`;
  }

  function downloadPortfolioData() {
    const content = buildPortfolioDataFileContent();
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded portfolio-data.js! Replace it before publishing.");
  }

  /* ---------------- Live Timecode & Scroll Effects ---------------- */

  function startLiveTimecode() {
    const tcEl = document.getElementById("liveTimecode");
    if (!tcEl) return;
    let frame = 0;
    const pad = (n) => String(n).padStart(2, "0");
    setInterval(() => {
      const now = new Date();
      frame = (frame + 3) % 24;
      tcEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}:${pad(frame)}`;
    }, 125);
  }

  function setupScrollEffects() {
    const header = document.getElementById("siteHeader");
    const bar = document.getElementById("scrollProgress");
    const onScroll = () => {
      const y = window.scrollY;
      header?.classList.toggle("scrolled", y > 40);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, (y / max) * 100) : 0;
      if (bar) bar.style.width = `${pct}%`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
  }

  /* ---------------- Events Wiring ---------------- */

  function bindEvents() {
    // Mobile Menu
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    menuToggle?.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    navLinks?.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => navLinks.classList.remove("open"));
    });

    // Share Button
    document.getElementById("shareBtn")?.addEventListener("click", () => {
      const url = window.location.href.split("#")[0];
      if (navigator.share) {
        navigator
          .share({
            title: `${state.profile.fullName} — Videographer & Editor`,
            text: "Check out my videography & editing portfolio!",
            url
          })
          .catch(() => copyText(url, "Portfolio link copied!"));
      } else {
        copyText(url, "Portfolio link copied! Ready to send.");
      }
    });

    // Watch Showreel button
    document.getElementById("watchShowreelBtn")?.addEventListener("click", () => {
      const reelUrl = safeUrl(state.profile.showreelUrl);
      if (reelUrl) {
        const tempProj = {
          id: "showreel",
          title: `${state.profile.firstName || "Jigar"} — Official Showreel`,
          category: "Showreel",
          year: String(new Date().getFullYear()),
          role: state.profile.roleLine,
          description: state.profile.tagline,
          url: reelUrl,
          thumbnail: "assets/hero-cinema.jpg"
        };
        openLightbox(tempProj);
      } else {
        document.getElementById("work")?.scrollIntoView({ behavior: "smooth" });
      }
    });

    // Studio Open/Close triggers
    document.getElementById("openStudioBtn")?.addEventListener("click", () => openStudio("videos"));
    document.getElementById("quickAddBtn")?.addEventListener("click", () => openStudio("videos"));
    document.getElementById("footerStudioBtn")?.addEventListener("click", () => openStudio("videos"));
    document.getElementById("closeStudioBtn")?.addEventListener("click", closeStudio);
    document.getElementById("studioDrawer")?.addEventListener("click", (e) => {
      if (e.target.id === "studioDrawer") closeStudio();
    });

    document.querySelectorAll(".dtab").forEach((btn) => {
      btn.addEventListener("click", () => switchStudioTab(btn.dataset.tab));
    });

    // Lightbox events
    document.getElementById("lbClose")?.addEventListener("click", closeLightbox);
    document.getElementById("lbPrev")?.addEventListener("click", () => stepLightbox(-1));
    document.getElementById("lbNext")?.addEventListener("click", () => stepLightbox(1));
    document.getElementById("lightboxModal")?.addEventListener("click", (e) => {
      if (e.target.id === "lightboxModal") closeLightbox();
    });
    document.getElementById("lbCopyLinkBtn")?.addEventListener("click", () => {
      if (currentLightboxProject?.url) copyText(currentLightboxProject.url, "Video link copied!");
    });

    // Studio Password Modal events
    document.getElementById("lockCloseBtn")?.addEventListener("click", closeStudioLock);
    document.getElementById("lockCancelBtn")?.addEventListener("click", closeStudioLock);
    document.getElementById("studioLockModal")?.addEventListener("click", (e) => {
      if (e.target.id === "studioLockModal") closeStudioLock();
    });
    document.getElementById("studioLockForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("studioPassInput");
      const err = document.getElementById("studioLockError");
      const entered = input ? input.value : "";
      const digest = await hashPassword(entered);
      if (digest === STUDIO_PASS_HASH) {
        try {
          sessionStorage.setItem(STUDIO_UNLOCK_KEY, "1");
        } catch {
          // ignore storage restrictions
        }
        const args = pendingStudioArgs || { tab: "videos", editProjectId: null };
        closeStudioLock();
        openStudio(args.tab, args.editProjectId);
        showToast("Studio Mode unlocked!");
      } else {
        if (err) err.textContent = "Wrong password — please try again.";
        input?.select();
      }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeLightbox();
        closeStudioLock();
        closeStudio();
      } else if (currentLightboxIndex >= 0) {
        if (e.key === "ArrowRight") stepLightbox(1);
        if (e.key === "ArrowLeft") stepLightbox(-1);
      }
    });

    // Copy Email
    document.getElementById("copyEmailBtn")?.addEventListener("click", () => {
      if (state.profile.email) copyText(state.profile.email, "Email copied!");
    });

    // Inquiry Form -> WhatsApp or Email
    const inquiryForm = document.getElementById("inquiryForm");
    const buildInquiryText = () => {
      const name = document.getElementById("inqName").value.trim() || "Someone";
      const type = document.getElementById("inqType").value;
      const msg = document.getElementById("inqMsg").value.trim();
      return `Hi ${state.profile.firstName || "Jigar"},\nMy name is ${name}.\nProject Type: ${type}\n${msg ? `Details: ${msg}` : ""}\n\nSent from your portfolio website.`;
    };

    inquiryForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const digits = String(state.profile.whatsappNumber || "").replace(/\D/g, "");
      if (!digits) {
        showToast("Add your WhatsApp number in Studio Mode first.");
        return;
      }
      window.open(`https://wa.me/${digits}?text=${encodeURIComponent(buildInquiryText())}`, "_blank", "noopener");
      showToast("Opening WhatsApp with your message...");
    });

    document.getElementById("sendEmailInquiryBtn")?.addEventListener("click", () => {
      const email = state.profile.email;
      if (!email) return;
      const type = document.getElementById("inqType").value;
      const subject = encodeURIComponent(`Video Project Inquiry — ${type}`);
      const body = encodeURIComponent(buildInquiryText());
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
    });

    // Live URL platform hint in Studio form
    document.getElementById("pfUrl")?.addEventListener("input", (e) => {
      const parsed = parseVideoLink(e.target.value);
      const hint = document.getElementById("pfUrlHint");
      if (!hint) return;
      if (parsed.type === "none") {
        hint.textContent = "Supports Instagram, YouTube, Shorts, Vimeo, Google Drive, MP4";
      } else {
        hint.textContent = `Detected: ${parsed.label}${parsed.thumb ? " · Auto thumbnail ready!" : ""}`;
      }
    });

    // Local Cover Image Upload
    document.getElementById("pfThumbFile")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const status = document.getElementById("pfThumbStatus");
      try {
        status.textContent = "Compressing image...";
        const dataUrl = await compressImageToDataUrl(file);
        document.getElementById("pfThumb").value = dataUrl;
        status.textContent = "✓ Cover photo ready!";
      } catch {
        status.textContent = "Could not load image.";
      }
    });

    // Add / Edit Project submit
    document.getElementById("pfCancelEdit")?.addEventListener("click", resetProjectForm);
    document.getElementById("projectForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("pfId").value;
      const payload = {
        id: id || `proj-${Date.now()}`,
        title: document.getElementById("pfTitle").value.trim(),
        category: document.getElementById("pfCategory").value,
        aspect: document.getElementById("pfAspect").value,
        url: document.getElementById("pfUrl").value.trim(),
        thumbnail: document.getElementById("pfThumb").value.trim(),
        duration: document.getElementById("pfDuration").value.trim(),
        year: document.getElementById("pfYear").value.trim() || String(new Date().getFullYear()),
        role: document.getElementById("pfRole").value.trim() || "Shoot · Edit",
        client: document.getElementById("pfClient").value.trim() || "Personal Work",
        views: document.getElementById("pfViews").value.trim(),
        likes: document.getElementById("pfLikes").value.trim(),
        comments: document.getElementById("pfComments").value.trim(),
        description: document.getElementById("pfDesc").value.trim(),
        featured: document.getElementById("pfFeatured").checked,
        isSample: false
      };

      if (id) {
        const idx = state.projects.findIndex((p) => p.id === id);
        if (idx >= 0) state.projects[idx] = payload;
        showToast("Video updated! Export portfolio-data.js to share.");
      } else {
        state.projects.unshift(payload);
        showToast("Video added! Export portfolio-data.js to share.");
      }

      saveState();
      resetProjectForm();
      renderAll();
      renderStudioProjectList();
    });

    // Save Profile form
    document.getElementById("profileForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const first = document.getElementById("prFirst").value.trim();
      const last = document.getElementById("prLast").value.trim();
      state.profile = {
        ...state.profile,
        firstName: first || state.profile.firstName,
        lastName: last,
        fullName: `${first} ${last}`.trim(),
        roleLine: document.getElementById("prRole").value.trim(),
        badge: document.getElementById("prBadge").value.trim(),
        city: document.getElementById("prCity").value.trim(),
        tagline: document.getElementById("prTagline").value.trim(),
        bio: document.getElementById("prBio").value.trim(),
        showreelUrl: document.getElementById("prShowreel").value.trim(),
        phoneDisplay: document.getElementById("prPhone").value.trim(),
        whatsappNumber: document.getElementById("prWhatsapp").value.trim().replace(/\D/g, ""),
        email: document.getElementById("prEmail").value.trim(),
        socials: {
          ...(state.profile.socials || {}),
          instagram: document.getElementById("prInsta").value.trim(),
          youtube: document.getElementById("prYt").value.trim()
        },
        tools: document
          .getElementById("prTools")
          .value.split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      };

      saveState();
      renderProfile();
      showToast("Profile saved! Remember to export portfolio-data.js.");
    });

    // Publish Tab actions
    document.getElementById("downloadDataBtn")?.addEventListener("click", downloadPortfolioData);
    document.getElementById("copyDataBtn")?.addEventListener("click", () => {
      copyText(buildPortfolioDataFileContent(), "portfolio-data.js code copied!");
    });
    document.getElementById("resetDataBtn")?.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      state = clone(defaultData);
      renderAll();
      renderStudioProjectList();
      fillProfileForm();
      showToast("Reset to portfolio-data.js defaults.");
    });
  }

  function renderAll() {
    renderProfile();
    renderServices();
    renderFilters();
    renderWorkGrid();
  }

  /* ---------------- Init ---------------- */

  renderAll();
  bindEvents();
  setupScrollEffects();
  startLiveTimecode();

  if (window.location.hash === "#edit") {
    openStudio("videos");
  }
})();
