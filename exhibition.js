(() => {
  "use strict";

  const PAGE_SIZE = 44;

  const state = {
    catalog: null,
    groupMap: new Map(),
    hallMap: new Map(),
    hallCoverMap: new Map(),
    activeGroup: "all",
    activeHall: "all",
    activeAspect: "all",
    layoutMode: "masonry",
    colCount: 4,
    colHeights: [],
    colEls: [],
    searchQuery: "",
    filtered: [],
    renderedCount: 0,
    lightboxIdx: -1,
    revealObserver: null,
  };

  const el = {
    topbar: document.getElementById("topbar"),
    customCursor: document.getElementById("customCursor"),
    cursorLabel: document.getElementById("cursorLabel"),
    heroStats: document.getElementById("heroStats"),
    heroTriptych: document.getElementById("heroTriptych"),
    refreshQuartetBtn: document.getElementById("refreshQuartetBtn"),
    heroStage: document.getElementById("heroStage"),
    enterGalleryBtn: document.getElementById("enterGalleryBtn"),
    heroIndexBtn: document.getElementById("heroIndexBtn"),
    openIndexBtn: document.getElementById("openIndexBtn"),
    closeIndexBtn: document.getElementById("closeIndexBtn"),
    indexOverlay: document.getElementById("indexOverlay"),
    indexList: document.getElementById("indexList"),
    indexPreviewImg: document.getElementById("indexPreviewImg"),
    indexPreviewCaption: document.getElementById("indexPreviewCaption"),
    topHallCount: document.getElementById("topHallCount"),
    groupRow: document.getElementById("groupRow"),
    hallRow: document.getElementById("hallRow"),
    activeHallCode: document.getElementById("activeHallCode"),
    activeHallTitle: document.getElementById("activeHallTitle"),
    activeHallMeta: document.getElementById("activeHallMeta"),
    layoutSwitch: document.getElementById("layoutSwitch"),
    aspectFilters: document.getElementById("aspectFilters"),
    galleryGrid: document.getElementById("galleryGrid"),
    galleryAnchor: document.getElementById("galleryAnchor"),
    loadMoreWrap: document.getElementById("loadMoreWrap"),
    loadMoreBtn: document.getElementById("loadMoreBtn"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    brandHome: document.getElementById("brandHome"),
    lbBackdrop: document.getElementById("lightboxBackdrop"),
    lbStage: document.getElementById("lbStage"),
    lbNo: document.getElementById("lbNo"),
    lbTags: document.getElementById("lbTags"),
    lbClose: document.getElementById("lbClose"),
    lbPrev: document.getElementById("lbPrev"),
    lbNext: document.getElementById("lbNext"),
    lbCopyCode: document.getElementById("lbCopyCode"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function trackEvent(name, data) {
    if (typeof window.limingbaiTrack === "function") {
      window.limingbaiTrack(name, data);
    }
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2200);
  }

  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch {}
    // Bulletproof fallback for Android WeChat / Xiaohongshu / Douyin WebViews
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, text.length);
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg);
    } catch {
      showToast(`请手动记住编号：${text}`);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function classifyAspectBucket(aspect) {
    const a = String(aspect || "").trim();
    if (a === "1:1") return "square";
    if (a === "2:1") return "couple";
    const m = a.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (m) {
      const w = parseFloat(m[1]);
      const h = parseFloat(m[2]);
      if (w / h >= 1.15) return "landscape";
      if (h / w >= 1.15) return "portrait";
      return "square";
    }
    return "portrait";
  }

  function computeColCount() {
    const w = window.innerWidth;
    if (w <= 680) return 2;
    if (w <= 1180) return 3;
    return 4;
  }

  function parseAspectHeightRatio(aspect) {
    const a = String(aspect || "3:4").trim();
    if (a === "2:1") return 1 / 2.08;
    const m = a.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (m) {
      const w = parseFloat(m[1]);
      const h = parseFloat(m[2]);
      if (w > 0 && h > 0) return Math.min(Math.max(h / w, 0.48), 1.85);
    }
    return 4 / 3;
  }

  function cssAspectRatio(aspect) {
    const a = String(aspect || "3:4").trim();
    const m = a.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (m) return `${m[1]} / ${m[2]}`;
    return "3 / 4";
  }

  function isCoupleSplit(work) {
    return String(work.aspect || "").trim() === "2:1";
  }

  // ---------- Custom Magnetic Luxury Cursor ----------
  function initCustomCursor() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let mx = -100, my = -100, cx = -100, cy = -100;
    let rafRunning = false;

    const tick = () => {
      cx += (mx - cx) * 0.22;
      cy += (my - cy) * 0.22;
      el.customCursor.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
      if (Math.abs(mx - cx) > 0.2 || Math.abs(my - cy) > 0.2) {
        requestAnimationFrame(tick);
      } else {
        rafRunning = false;
      }
    };

    window.addEventListener(
      "mousemove",
      (e) => {
        mx = e.clientX;
        my = e.clientY;
        el.customCursor.classList.add("active");
        if (!rafRunning) {
          rafRunning = true;
          requestAnimationFrame(tick);
        }

        const target = e.target;
        if (target.closest(".art-frame") || target.closest(".triptych-card")) {
          el.customCursor.classList.add("is-lens");
          el.customCursor.classList.remove("is-copy");
          el.cursorLabel.textContent = "细赏";
        } else if (target.closest(".art-no-btn")) {
          el.customCursor.classList.add("is-copy");
          el.customCursor.classList.remove("is-lens");
          el.cursorLabel.textContent = "复制";
        } else {
          el.customCursor.classList.remove("is-lens", "is-copy");
          el.cursorLabel.textContent = "";
        }
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", () => {
      el.customCursor.classList.remove("active");
    });
  }

  // ---------- Live 4-Artwork Rotating Editorial Quartet ----------
  let quartetTimer = null;
  let quartetPaused = false;
  let lastQuartetNos = new Set();

  function pickFourDiversePortraits() {
    const portraitPool = state.catalog.works.filter(
      (w) => classifyAspectBucket(w.aspect) === "portrait" || classifyAspectBucket(w.aspect) === "square"
    );
    // Group by hall so the 4 picks always showcase 4 distinct styles/halls
    const byHall = new Map();
    for (const w of portraitPool) {
      if (!byHall.has(w.hall)) byHall.set(w.hall, []);
      byHall.get(w.hall).push(w);
    }
    const hallIds = [...byHall.keys()].sort(() => Math.random() - 0.5);
    const picks = [];
    for (const hid of hallIds) {
      if (picks.length >= 4) break;
      const list = byHall.get(hid).filter((w) => !lastQuartetNos.has(w.no));
      const pool = list.length > 0 ? list : byHall.get(hid);
      picks.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    while (picks.length < 4 && portraitPool.length > picks.length) {
      const cand = portraitPool[Math.floor(Math.random() * portraitPool.length)];
      if (!picks.includes(cand)) picks.push(cand);
    }
    lastQuartetNos = new Set(picks.map((p) => p.no));
    return picks;
  }

  function renderHeroTriptych() {
    const renderCards = (animateSwap = false) => {
      const picks = pickFourDiversePortraits();
      const existing = el.heroTriptych.querySelectorAll(".triptych-card");

      if (animateSwap && existing.length === 4) {
        existing.forEach((card, i) => {
          setTimeout(() => card.classList.add("is-swapping"), i * 70);
        });
        setTimeout(() => {
          picks.forEach((w, i) => {
            const card = existing[i];
            card.dataset.triptychNo = w.no;
            const img = card.querySelector("img");
            const tag = card.querySelector(".triptych-tag");
            if (img) {
              img.src = w.thumb;
              img.alt = w.no;
            }
            if (tag) tag.textContent = w.no;
            setTimeout(() => card.classList.remove("is-swapping"), i * 75);
          });
        }, 360);
        return;
      }

      el.heroTriptych.innerHTML = picks
        .map(
          (w, i) => `
        <div class="triptych-card slot-${i}" data-triptych-no="${w.no}">
          <img src="${w.thumb}" alt="${w.no}" draggable="false" />
          <div class="watermark-center" aria-hidden="true"><span class="watermark-text">limingbai</span></div>
          <span class="triptych-tag">${w.no}</span>
        </div>
      `
        )
        .join("");
    };

    const resetAutoRotate = () => {
      clearInterval(quartetTimer);
      quartetTimer = setInterval(() => {
        if (!quartetPaused && !document.hidden && state.lightboxIdx < 0) {
          renderCards(true);
        }
      }, 5500);
    };

    renderCards(false);
    resetAutoRotate();

    el.heroTriptych.addEventListener("mouseenter", () => {
      quartetPaused = true;
    });
    el.heroTriptych.addEventListener("mouseleave", () => {
      quartetPaused = false;
    });

    if (el.refreshQuartetBtn) {
      el.refreshQuartetBtn.addEventListener("click", () => {
        el.refreshQuartetBtn.classList.remove("spinning");
        void el.refreshQuartetBtn.offsetWidth;
        el.refreshQuartetBtn.classList.add("spinning");
        renderCards(true);
        resetAutoRotate();
        trackEvent("quartet_refresh", { action: "manual" });
        setTimeout(() => el.refreshQuartetBtn.classList.remove("spinning"), 620);
      });
    }

    el.heroTriptych.addEventListener("click", (e) => {
      const card = e.target.closest(".triptych-card[data-triptych-no]");
      if (!card) return;
      const no = card.dataset.triptychNo;
      const idx = state.filtered.findIndex((w) => w.no === no);
      if (idx >= 0) {
        openLightbox(idx);
      } else {
        state.activeGroup = "all";
        state.activeHall = "all";
        state.activeAspect = "all";
        renderHallNav();
        applyFilters();
        const allIdx = state.filtered.findIndex((w) => w.no === no);
        if (allIdx >= 0) openLightbox(allIdx);
      }
    });
  }

  // ---------- Full-Screen Editorial Hall Index Overlay (Grouped by 5 Major Galleries) ----------
  function renderIndexOverlay() {
    const groups = state.catalog.groups || [];
    let html = `
      <button type="button" class="index-row-btn ${state.activeGroup === "all" && state.activeHall === "all" ? "active" : ""}" data-index-group="all" data-index-hall="all" style="grid-column:1/-1;">
        <span class="index-row-left">
          <span class="index-row-num">00</span>
          <span class="index-row-name">全部馆藏</span>
        </span>
        <span class="index-row-cnt">${state.catalog.total_works}</span>
      </button>
    `;

    let seq = 1;
    groups.forEach((g) => {
      html += `<div class="index-group-heading">${g.code} · ${g.name}（${g.count}）</div>`;
      g.halls.forEach((hid) => {
        const h = state.hallMap.get(hid);
        if (!h) return;
        html += `
          <button type="button" class="index-row-btn ${state.activeHall === h.id ? "active" : ""}" data-index-group="${g.id}" data-index-hall="${h.id}">
            <span class="index-row-left">
              <span class="index-row-num">${String(seq).padStart(2, "0")}</span>
              <span class="index-row-name">${h.name}</span>
            </span>
            <span class="index-row-cnt">${h.count}</span>
          </button>
        `;
        seq++;
      });
    });

    el.indexList.innerHTML = html;

    const firstCover = state.hallCoverMap.get(state.activeHall) || state.catalog.works[0];
    if (firstCover) {
      el.indexPreviewImg.src = firstCover.thumb;
      el.indexPreviewCaption.textContent = `${firstCover.no} · 悬停展厅名实时预览`;
    }
  }

  function openIndexOverlay() {
    renderIndexOverlay();
    el.indexOverlay.classList.add("open");
    el.indexOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeIndexOverlay() {
    el.indexOverlay.classList.remove("open");
    el.indexOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  // ---------- 2-Tier Group + Sub-Room Strip ----------
  function renderHallNav() {
    const groups = state.catalog.groups || [];
    const allGroupTab = `
      <button type="button" class="group-tab ${state.activeGroup === "all" ? "active" : ""}" data-group="all">
        全部馆藏<sup>${state.catalog.total_works}</sup>
      </button>
    `;
    const groupTabs = groups
      .map(
        (g) => `
      <button type="button" class="group-tab ${state.activeGroup === g.id ? "active" : ""}" data-group="${g.id}">
        ${g.name}<sup>${g.count}</sup>
      </button>
    `
      )
      .join("");
    el.groupRow.innerHTML = allGroupTab + groupTabs;

    // Sub-room row when a primary group is selected
    const activeG = state.groupMap.get(state.activeGroup);
    if (activeG) {
      const subAll = `
        <span class="sub-label">细分展厅</span>
        <button type="button" class="hall-tab ${state.activeHall === "all" ? "active" : ""}" data-hall="all">
          全部${activeG.name}<sup>${activeG.count}</sup>
        </button>
      `;
      const subTabs = activeG.halls
        .map((hid) => state.hallMap.get(hid))
        .filter(Boolean)
        .map(
          (h) => `
        <button type="button" class="hall-tab ${state.activeHall === h.id ? "active" : ""}" data-hall="${h.id}">
          ${h.name}<sup>${h.count}</sup>
        </button>
      `
        )
        .join("");
      el.hallRow.innerHTML = subAll + subTabs;
      el.hallRow.classList.add("visible");
    } else {
      el.hallRow.classList.remove("visible");
      el.hallRow.innerHTML = "";
    }
  }

  function applyFilters() {
    const rawQ = state.searchQuery.trim();
    const works = state.catalog.works;

    if (rawQ) {
      // Global search across ALL halls & aspect ratios so typing "335" ALWAYS finds NO.0335!
      const cleanNum = rawQ.toUpperCase().replace(/^NO\.?\s*/, "").trim();
      const isDigits = /^\d+$/.test(cleanNum);
      const padded = isDigits ? cleanNum.padStart(4, "0") : "";
      const qLower = rawQ.toLowerCase();

      const exact = [];
      const partial = [];
      for (const w of works) {
        const numPart = w.no.replace("NO.", "");
        const hall = state.hallMap.get(w.hall);
        const hallText = hall ? `${hall.name} ${hall.desc || ""}`.toLowerCase() : "";

        if (isDigits) {
          if (numPart === padded || String(parseInt(numPart, 10)) === cleanNum) {
            exact.push(w);
          } else if (numPart.includes(cleanNum)) {
            partial.push(w);
          }
        } else if (w.no.toLowerCase().includes(qLower) || hallText.includes(qLower)) {
          partial.push(w);
        }
      }
      state.filtered = [...exact, ...partial];
    } else {
      const activeG = state.groupMap.get(state.activeGroup);
      const allowedHalls = activeG ? new Set(activeG.halls) : null;

      state.filtered = works.filter((w) => {
        if (state.activeHall !== "all") {
          if (w.hall !== state.activeHall) return false;
        } else if (allowedHalls && !allowedHalls.has(w.hall)) {
          return false;
        }
        if (state.activeAspect !== "all") {
          const bucket = classifyAspectBucket(w.aspect);
          if (state.activeAspect !== bucket) return false;
        }
        return true;
      });
    }

    updateHeading();
    resetStage();
    renderNextBatch();
  }

  function resetStage() {
    state.renderedCount = 0;
    el.galleryGrid.innerHTML = "";
    el.galleryGrid.classList.remove("has-hover");
    el.galleryGrid.classList.toggle("mode-masonry", state.layoutMode === "masonry");
    el.galleryGrid.classList.toggle("mode-uniform", state.layoutMode === "uniform");

    if (state.revealObserver) state.revealObserver.disconnect();
    state.revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            state.revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "80px 0px", threshold: 0.04 }
    );

    if (state.layoutMode === "masonry") {
      state.colCount = computeColCount();
      state.colHeights = new Array(state.colCount).fill(0);
      state.colEls = [];
      for (let c = 0; c < state.colCount; c++) {
        const col = document.createElement("div");
        col.className = "masonry-col";
        el.galleryGrid.appendChild(col);
        state.colEls.push(col);
      }
    }
  }

  function updateHeading() {
    if (state.searchQuery.trim()) {
      el.activeHallCode.textContent = "CATALOGUE SEARCH";
      el.activeHallTitle.textContent = `编号检索`;
      el.activeHallMeta.textContent = `匹配到 ${state.filtered.length} 件馆藏作品`;
      return;
    }

    if (state.activeHall !== "all") {
      const h = state.hallMap.get(state.activeHall);
      if (h) {
        const g = state.groupMap.get(h.group);
        el.activeHallCode.textContent = `${g ? g.name + " · " : ""}${h.en.toUpperCase()}`;
        el.activeHallTitle.textContent = h.name;
        el.activeHallMeta.textContent = `${h.desc} · 共 ${state.filtered.length} 件`;
        return;
      }
    }

    if (state.activeGroup !== "all") {
      const g = state.groupMap.get(state.activeGroup);
      if (g) {
        el.activeHallCode.textContent = `${g.code} · ${g.en.toUpperCase()}`;
        el.activeHallTitle.textContent = g.name;
        el.activeHallMeta.textContent = `${g.desc} · 共 ${state.filtered.length} 件`;
        return;
      }
    }

    el.activeHallCode.textContent = `ARCHIVE · ${state.catalog.total_groups} CATEGORIES`;
    el.activeHallTitle.textContent = "全部馆藏";
    el.activeHallMeta.textContent = `共 ${state.filtered.length} 件严选作品 · 点击图片步入暗房细赏，点击编号一键复制`;
  }

  function buildCardElement(work, globalIdx) {
    const plate = document.createElement("article");
    plate.className = "art-plate";

    const couple = isCoupleSplit(work);
    const frameStyle = couple ? "" : `style="aspect-ratio: ${cssAspectRatio(work.aspect)};"`;
    const frameInner = couple
      ? `
        <div class="couple-half">
          <img class="couple-half-img half-left" src="${work.thumb}" alt="${work.no} 左" loading="lazy" decoding="async" draggable="false" />
          <div class="watermark-center" aria-hidden="true"><span class="watermark-text">limingbai</span></div>
        </div>
        <div class="couple-half">
          <img class="couple-half-img half-right" src="${work.thumb}" alt="${work.no} 右" loading="lazy" decoding="async" draggable="false" />
          <div class="watermark-center" aria-hidden="true"><span class="watermark-text">limingbai</span></div>
        </div>
      `
      : `
        <img class="art-img" src="${work.thumb}" alt="${work.no}" loading="lazy" decoding="async" draggable="false" />
        <div class="watermark-center" aria-hidden="true">
          <span class="watermark-text">limingbai</span>
        </div>
      `;

    plate.innerHTML = `
      <div class="art-frame ${couple ? "ratio-couple" : ""}" ${frameStyle} data-open-idx="${globalIdx}">
        ${frameInner}
      </div>
      <div class="art-plaque">
        <button type="button" class="art-no-btn" data-copy-no="${work.no}" title="点击复制编号">
          <span class="art-no">${work.no}</span>
          <span class="copy-hint">复制编号</span>
        </button>
        <span class="art-aspect">${couple ? "1:1 × 2" : work.aspect}</span>
      </div>
    `;

    state.revealObserver.observe(plate);
    return plate;
  }

  function renderNextBatch() {
    if (state.filtered.length === 0) {
      el.galleryGrid.classList.remove("mode-masonry");
      el.galleryGrid.innerHTML = `
        <div class="empty-state">
          未找到符合条件的馆藏编号，请尝试清空筛选或检索其他编号（如 NO.0042）
        </div>
      `;
      el.loadMoreWrap.style.display = "none";
      return;
    }

    const slice = state.filtered.slice(state.renderedCount, state.renderedCount + PAGE_SIZE);

    if (state.layoutMode === "masonry") {
      slice.forEach((work, i) => {
        const globalIdx = state.renderedCount + i;
        let shortestCol = 0;
        for (let c = 1; c < state.colCount; c++) {
          if (state.colHeights[c] < state.colHeights[shortestCol]) shortestCol = c;
        }
        const plate = buildCardElement(work, globalIdx);
        state.colEls[shortestCol].appendChild(plate);
        state.colHeights[shortestCol] += parseAspectHeightRatio(work.aspect) + 0.16;
      });
    } else {
      const frag = document.createDocumentFragment();
      slice.forEach((work, i) => {
        frag.appendChild(buildCardElement(work, state.renderedCount + i));
      });
      el.galleryGrid.appendChild(frag);
    }

    state.renderedCount += slice.length;

    const remaining = state.filtered.length - state.renderedCount;
    if (remaining > 0) {
      el.loadMoreWrap.style.display = "block";
      el.loadMoreBtn.textContent = `继续浏览更多馆藏（剩余 ${remaining} 件）`;
    } else {
      el.loadMoreWrap.style.display = "none";
    }
  }

  // ---------- Velvet Obsidian Darkroom Lightbox ----------
  function openLightbox(idx) {
    if (idx < 0 || idx >= state.filtered.length) return;
    state.lightboxIdx = idx;
    const work = state.filtered[idx];
    const hall = state.hallMap.get(work.hall);

    const imgWrap = el.lbStage.querySelector(".lightbox-img-wrap");
    if (isCoupleSplit(work)) {
      imgWrap.classList.add("is-couple");
      imgWrap.style.boxShadow = "none";
      imgWrap.innerHTML = `
        <div class="lightbox-couple-wrap">
          <div class="lightbox-couple-half">
            <img class="couple-half-img half-left" src="${work.thumb}" alt="${work.no} 左" draggable="false" />
            <div class="lightbox-watermark" aria-hidden="true"><span>limingbai</span></div>
          </div>
          <div class="lightbox-couple-half">
            <img class="couple-half-img half-right" src="${work.thumb}" alt="${work.no} 右" draggable="false" />
            <div class="lightbox-watermark" aria-hidden="true"><span>limingbai</span></div>
          </div>
        </div>
      `;
    } else {
      imgWrap.classList.remove("is-couple");
      imgWrap.style.boxShadow = "";
      imgWrap.innerHTML = `
        <img id="lbImg" class="lightbox-img" src="${work.thumb}" alt="馆藏预览" draggable="false" />
        <div class="lightbox-watermark" aria-hidden="true"><span>limingbai</span></div>
      `;
    }

    el.lbNo.textContent = work.no;

    const tags = [];
    if (hall) tags.push(hall.name);
    tags.push(isCoupleSplit(work) ? "成对双图 1:1×2" : `画幅 ${work.aspect}`);
    tags.push("4K 超清");
    el.lbTags.innerHTML = tags.map((t) => `<span class="lb-tag">${t}</span>`).join("");

    el.lbBackdrop.classList.add("open");
    el.lbBackdrop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    trackEvent("artwork_view", {
      no: work.no,
      hall: work.hall,
      hall_name: hall ? hall.name : work.hall,
      aspect: work.aspect || "",
    });
  }

  function closeLightbox() {
    el.lbBackdrop.classList.remove("open");
    el.lbBackdrop.setAttribute("aria-hidden", "true");
    state.lightboxIdx = -1;
    document.body.style.overflow = "";
  }

  // ---------- Events ----------
  function bindEvents() {
    window.addEventListener(
      "scroll",
      () => {
        el.topbar.classList.toggle("scrolled", window.scrollY > 24);
      },
      { passive: true }
    );

    // Spotlight sibling dim on gallery hover
    el.galleryGrid.addEventListener("mouseover", (e) => {
      if (e.target.closest(".art-plate")) el.galleryGrid.classList.add("has-hover");
    });
    el.galleryGrid.addEventListener("mouseleave", () => {
      el.galleryGrid.classList.remove("has-hover");
    });

    // Anti-right-click on artworks
    el.galleryGrid.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".art-frame")) e.preventDefault();
    });
    el.heroTriptych.addEventListener("contextmenu", (e) => e.preventDefault());
    el.lbStage.addEventListener("contextmenu", (e) => e.preventDefault());

    // Enter gallery button
    el.enterGalleryBtn.addEventListener("click", () => {
      el.galleryAnchor.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Index overlay
    el.openIndexBtn.addEventListener("click", openIndexOverlay);
    el.heroIndexBtn.addEventListener("click", openIndexOverlay);
    el.closeIndexBtn.addEventListener("click", closeIndexOverlay);

    el.indexList.addEventListener("mouseover", (e) => {
      const btn = e.target.closest(".index-row-btn[data-index-hall]");
      if (!btn) return;
      const hid = btn.dataset.indexHall;
      const cover = hid === "all" ? state.catalog.works[0] : state.hallCoverMap.get(hid);
      const hall = state.hallMap.get(hid);
      if (cover) {
        el.indexPreviewImg.src = cover.thumb;
        el.indexPreviewCaption.textContent = hall
          ? `${hall.code} · ${hall.name}（${hall.count} 件）`
          : `全部严选馆藏（${state.catalog.total_works} 件）`;
      }
    });

    el.indexList.addEventListener("click", (e) => {
      const btn = e.target.closest(".index-row-btn[data-index-hall]");
      if (!btn) return;
      state.activeGroup = btn.dataset.indexGroup || "all";
      state.activeHall = btn.dataset.indexHall || "all";
      closeIndexOverlay();
      renderHallNav();
      applyFilters();
      if (state.activeHall !== "all") {
        const h = state.hallMap.get(state.activeHall);
        trackEvent("hall_view", { group: state.activeGroup, hall: state.activeHall, hall_name: h ? h.name : state.activeHall });
      }
      el.galleryAnchor.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Primary group tabs
    el.groupRow.addEventListener("click", (e) => {
      const btn = e.target.closest(".group-tab");
      if (!btn) return;
      state.activeGroup = btn.dataset.group;
      state.activeHall = "all";
      renderHallNav();
      applyFilters();
      if (state.activeGroup !== "all") {
        const g = (state.catalog.groups || []).find((x) => x.id === state.activeGroup);
        trackEvent("hall_view", { group: state.activeGroup, hall: "group_all", hall_name: g ? `[大区] ${g.name}` : state.activeGroup });
      }
    });

    // Sub-room tabs
    el.hallRow.addEventListener("click", (e) => {
      const btn = e.target.closest(".hall-tab");
      if (!btn) return;
      state.activeHall = btn.dataset.hall;
      renderHallNav();
      applyFilters();
      if (state.activeHall !== "all") {
        const h = state.hallMap.get(state.activeHall);
        trackEvent("hall_view", { group: state.activeGroup, hall: state.activeHall, hall_name: h ? h.name : state.activeHall });
      }
    });

    // Layout mode switcher
    el.layoutSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest(".layout-btn");
      if (!btn || btn.dataset.layout === state.layoutMode) return;
      state.layoutMode = btn.dataset.layout;
      el.layoutSwitch.querySelectorAll(".layout-btn").forEach((b) => b.classList.toggle("active", b === btn));
      resetStage();
      renderNextBatch();
      trackEvent("layout_switch", { layout: state.layoutMode });
    });

    // Responsive masonry reflow
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (state.layoutMode !== "masonry" || !state.catalog) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const nextCols = computeColCount();
        if (nextCols !== state.colCount) {
          const prevCount = Math.max(state.renderedCount, PAGE_SIZE);
          resetStage();
          while (state.renderedCount < Math.min(prevCount, state.filtered.length)) {
            renderNextBatch();
          }
        }
      }, 160);
    });

    el.brandHome.addEventListener("click", (e) => {
      e.preventDefault();
      state.activeGroup = "all";
      state.activeHall = "all";
      state.activeAspect = "all";
      state.searchQuery = "";
      el.searchInput.value = "";
      el.searchClear.classList.remove("visible");
      el.aspectFilters.querySelectorAll(".aspect-btn").forEach((b) =>
        b.classList.toggle("active", b.dataset.aspect === "all")
      );
      renderHallNav();
      applyFilters();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Aspect filter
    el.aspectFilters.addEventListener("click", (e) => {
      const btn = e.target.closest(".aspect-btn");
      if (!btn) return;
      state.activeAspect = btn.dataset.aspect;
      el.aspectFilters.querySelectorAll(".aspect-btn").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });

    // Global Search (works from any hall, auto-scrolls into view, Enter opens exact match)
    let searchTrackTimer = null;
    el.searchInput.addEventListener("input", () => {
      state.searchQuery = el.searchInput.value;
      el.searchClear.classList.toggle("visible", state.searchQuery.length > 0);
      applyFilters();
      const q = state.searchQuery.trim();
      clearTimeout(searchTrackTimer);
      if (q) {
        searchTrackTimer = setTimeout(() => {
          trackEvent("search_query", { q: q.slice(0, 32), results: state.filtered.length });
        }, 850);
        const rect = el.galleryAnchor.getBoundingClientRect();
        if (rect.top > window.innerHeight * 0.45) {
          el.galleryAnchor.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    el.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && state.searchQuery.trim() && state.filtered.length > 0) {
        e.preventDefault();
        openLightbox(0);
      }
    });

    el.searchClear.addEventListener("click", () => {
      state.searchQuery = "";
      el.searchInput.value = "";
      el.searchClear.classList.remove("visible");
      applyFilters();
    });

    // Gallery clicks
    el.galleryGrid.addEventListener("click", (e) => {
      const copyBtn = e.target.closest("button[data-copy-no]");
      if (copyBtn) {
        const no = copyBtn.dataset.copyNo;
        copyText(no, `已复制编号 ${no}，详情咨询店主`);
        const w = (state.catalog.works || []).find((x) => x.no === no);
        const h = w ? state.hallMap.get(w.hall) : null;
        trackEvent("copy_code", { no, hall: w ? w.hall : "", hall_name: h ? h.name : "", source: "card" });
        return;
      }
      const frame = e.target.closest(".art-frame[data-open-idx]");
      if (frame) {
        openLightbox(parseInt(frame.dataset.openIdx, 10));
      }
    });

    // Infinite scroll
    el.loadMoreBtn.addEventListener("click", renderNextBatch);
    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && state.renderedCount < state.filtered.length) {
          renderNextBatch();
        }
      },
      { rootMargin: "420px" }
    );
    loadObserver.observe(el.loadMoreWrap);

    // Lightbox events
    el.lbClose.addEventListener("click", closeLightbox);
    el.lbBackdrop.addEventListener("click", (e) => {
      if (e.target === el.lbBackdrop) closeLightbox();
    });
    el.lbPrev.addEventListener("click", () => {
      if (state.lightboxIdx > 0) openLightbox(state.lightboxIdx - 1);
    });
    el.lbNext.addEventListener("click", () => {
      if (state.lightboxIdx < state.filtered.length - 1) openLightbox(state.lightboxIdx + 1);
    });
    el.lbCopyCode.addEventListener("click", () => {
      const work = state.filtered[state.lightboxIdx];
      if (!work) return;
      copyText(work.no, `已复制作品编号 ${work.no}`);
      const h = state.hallMap.get(work.hall);
      trackEvent("copy_code", { no: work.no, hall: work.hall, hall_name: h ? h.name : "", source: "lightbox" });
    });

    // Mobile touch swipe left/right in lightbox
    let touchStartX = 0;
    let touchStartY = 0;
    el.lbStage.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    el.lbStage.addEventListener(
      "touchend",
      (e) => {
        if (state.lightboxIdx < 0 || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0 && state.lightboxIdx < state.filtered.length - 1) openLightbox(state.lightboxIdx + 1);
          else if (dx > 0 && state.lightboxIdx > 0) openLightbox(state.lightboxIdx - 1);
        }
      },
      { passive: true }
    );

    window.addEventListener("keydown", (e) => {
      if (el.indexOverlay.classList.contains("open") && e.key === "Escape") {
        closeIndexOverlay();
        return;
      }
      if (state.lightboxIdx >= 0) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft" && state.lightboxIdx > 0) openLightbox(state.lightboxIdx - 1);
        else if (e.key === "ArrowRight" && state.lightboxIdx < state.filtered.length - 1) {
          openLightbox(state.lightboxIdx + 1);
        }
      }
    });
  }

  async function init() {
    bindEvents();
    if (window.__LIMINGBAI_OWNER_TOAST__) {
      setTimeout(() => showToast(window.__LIMINGBAI_OWNER_TOAST__), 400);
    }
    try {
      const resp = await fetch("./exhibition_catalog.json", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.catalog = await resp.json();

      (state.catalog.groups || []).forEach((g) => state.groupMap.set(g.id, g));
      state.catalog.halls.forEach((h) => state.hallMap.set(h.id, h));
      state.catalog.works.forEach((w) => {
        if (!state.hallCoverMap.has(w.hall)) state.hallCoverMap.set(w.hall, w);
      });

      el.topHallCount.textContent = String(state.catalog.total_halls);
      el.heroIndexBtn.textContent = `浏览 ${state.catalog.total_groups} 大目录 · ${state.catalog.total_halls} 个展厅`;
      el.heroStats.innerHTML = `
        <span>${state.catalog.total_works.toLocaleString()} 件严选馆藏</span>
        <span class="dot">✦</span>
        <span>${state.catalog.total_groups} 大主展区 · ${state.catalog.total_halls} 个细分展厅</span>
        <span class="dot">✦</span>
        <span>4K 超清画质</span>
      `;

      renderHeroTriptych();
      renderHallNav();
      applyFilters();
    } catch (err) {
      el.galleryGrid.innerHTML = `
        <div class="empty-state">
          馆藏目录加载失败（${escapeHtml(err.message)}），请稍后刷新重试。
        </div>
      `;
    }
  }

  init();
})();
