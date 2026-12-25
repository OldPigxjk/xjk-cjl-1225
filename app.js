(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const treeFrame = document.querySelector("#treeFrame");
  const igniteButton = document.querySelector("#igniteTree");
  const palette = document.querySelector("#palette");
  const music = document.querySelector("#bgMusic");
  const musicInput = document.querySelector("#musicInput");
  const musicToggle = document.querySelector("#musicToggle");
  const musicPick = document.querySelector("#musicPick");
  const musicLabel = document.querySelector("#musicLabel");
  const musicNote = document.querySelector("#musicNote");
  const memoryReel = document.querySelector("#memoryReel");
  const reelPrev = document.querySelector("#reelPrev");
  const reelNext = document.querySelector("#reelNext");
  const reelProgress = document.querySelector("#reelProgress");
  const galleryCurrent = document.querySelector("#galleryCurrent");
  const dialog = document.querySelector("#photoDialog");
  const dialogImage = document.querySelector("#dialogImage");
  const dialogCaption = document.querySelector("#dialogCaption");
  const dialogClose = document.querySelector("#dialogClose");
  let treeOpened = false;
  let audioObjectUrl = null;
  let originalMusicPlaying = false;
  let noteTimer = 0;
  let currentPhoto = 0;
  let scrollFrame = 0;
  let portraitLandscape = false;

  function syncForcedLandscape() {
    const viewportWidth = Math.round(window.visualViewport?.width || window.innerWidth);
    const viewportHeight = Math.round(window.visualViewport?.height || window.innerHeight);
    const nextPortraitLandscape = viewportHeight > viewportWidth * 1.06;

    document.documentElement.style.setProperty("--forced-width", `${viewportHeight}px`);
    document.documentElement.style.setProperty("--forced-height", `${viewportWidth}px`);
    document.documentElement.style.setProperty("--viewport-width", `${viewportWidth}px`);
    document.documentElement.style.setProperty("--viewport-height", `${viewportHeight}px`);

    if (nextPortraitLandscape === portraitLandscape) return;
    portraitLandscape = nextPortraitLandscape;
    document.body.classList.toggle("force-landscape", portraitLandscape);

    if (!portraitLandscape) {
      document.querySelector("main").scrollTop = 0;
    }
  }

  syncForcedLandscape();
  window.addEventListener("resize", syncForcedLandscape, { passive: true });
  window.visualViewport?.addEventListener("resize", syncForcedLandscape, { passive: true });
  window.addEventListener("orientationchange", () => {
    window.setTimeout(syncForcedLandscape, 120);
  }, { passive: true });

  function showMusicNote(message) {
    window.clearTimeout(noteTimer);
    musicNote.textContent = message;
    musicNote.classList.add("show");
    noteTimer = window.setTimeout(() => {
      musicNote.classList.remove("show");
    }, 3200);
  }

  function sendTreeMessage(type, extra = {}) {
    treeFrame.contentWindow?.postMessage({ type, ...extra }, "*");
  }

  function openTree() {
    if (treeOpened) return;
    treeOpened = true;
    document.querySelector("main").scrollTop = 0;
    window.scrollTo(0, 0);

    document.body.classList.add("tree-open");
    sendTreeMessage("linlin-open-tree");

    try {
      treeFrame.contentDocument?.querySelector("#openGift")?.click();
    } catch {
      // The postMessage bridge handles the same action.
    }

    window.setTimeout(() => {
      document.body.classList.add("tree-ready");
    }, reduceMotion ? 300 : 1500);

    if (music.currentSrc || music.src) {
      playMusic();
    } else {
      startOriginalMusic();
    }
  }

  igniteButton.addEventListener("click", openTree);

  treeFrame.addEventListener("load", () => {
    sendTreeMessage("linlin-tree-loaded");
  });

  palette.addEventListener("click", (event) => {
    const button = event.target.closest("[data-light]");
    if (!button) return;

    palette.querySelectorAll("[data-light]").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });

    const light = button.dataset.light;
    sendTreeMessage("linlin-light", { light });
    try {
      treeFrame.contentDocument
        ?.querySelector(`.light[data-light="${light}"]`)
        ?.click();
    } catch {
      // The hidden iframe control can only be clicked on the same origin.
    }
  });

  function updateMusicState() {
    const hasCustomTrack = Boolean(music.currentSrc || music.src);
    const playing = hasCustomTrack ? !music.paused : originalMusicPlaying;
    musicToggle.classList.toggle("playing", playing);
    musicToggle.setAttribute("aria-pressed", String(playing));
    musicToggle.setAttribute("aria-label", playing ? "暂停背景音乐" : "播放背景音乐");
  }

  function playMusic() {
    if (!music.currentSrc && !music.src) return;
    music.play().then(updateMusicState).catch(() => {
      updateMusicState();
    });
  }

  music.addEventListener("play", updateMusicState);
  music.addEventListener("pause", updateMusicState);
  music.addEventListener("ended", updateMusicState);

  function openAudioDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("linlin-christmas", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("audio");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function saveAudio(file) {
    try {
      const database = await openAudioDatabase();
      const transaction = database.transaction("audio", "readwrite");
      transaction.objectStore("audio").put(file, "christmas-star");
      transaction.oncomplete = () => database.close();
    } catch {
      // The selected track still works for the current visit.
    }
  }

  async function readStoredAudio() {
    try {
      const database = await openAudioDatabase();
      const blob = await new Promise((resolve, reject) => {
        const request = database.transaction("audio").objectStore("audio").get("christmas-star");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      database.close();
      return blob || null;
    } catch {
      return null;
    }
  }

  function useAudioBlob(blob, name = "圣诞星") {
    if (!blob) return;
    stopOriginalMusic();
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    audioObjectUrl = URL.createObjectURL(blob);
    music.src = audioObjectUrl;
    musicLabel.textContent = name.includes("圣诞星") ? "圣诞星 · 循环" : `${name.replace(/\.[^.]+$/, "")} · 循环`;
    music.load();
    playMusic();

    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "圣诞星",
        artist: "给琳琳宝贝",
      });
    }
  }

  musicInput.addEventListener("change", () => {
    const file = musicInput.files?.[0];
    if (!file) return;
    useAudioBlob(file, file.name);
    saveAudio(file);
    showMusicNote("音乐已开始循环播放，下次打开会自动记住。");
  });

  musicPick.addEventListener("click", () => {
    musicInput.click();
  });

  musicToggle.addEventListener("click", () => {
    if (!music.currentSrc && !music.src) {
      if (originalMusicPlaying) {
        stopOriginalMusic();
      } else {
        startOriginalMusic();
      }
      return;
    }

    if (music.paused) {
      music.play().catch(() => {
        showMusicNote("浏览器阻止了播放，请再点一次音乐按钮。");
      });
    } else {
      music.pause();
    }
  });

  async function initializeMusic() {
    const storedAudio = await readStoredAudio();
    if (storedAudio) {
      useAudioBlob(storedAudio, "圣诞星");
      music.pause();
      updateMusicState();
    }
  }

  function originalMusicButton() {
    try {
      return treeFrame.contentDocument?.querySelector("#btnMusic") || null;
    } catch {
      return null;
    }
  }

  function startOriginalMusic() {
    const button = originalMusicButton();
    if (!button) {
      showMusicNote("音乐正在准备，也可以点左上角换歌按钮选择《圣诞星》。");
      return;
    }
    if (button.getAttribute("aria-pressed") !== "true") {
      button.click();
    }
    originalMusicPlaying = true;
    musicLabel.textContent = "圣诞旋律 · 循环";
    updateMusicState();
  }

  function stopOriginalMusic() {
    const button = originalMusicButton();
    if (button && button.getAttribute("aria-pressed") === "true") {
      button.click();
    }
    originalMusicPlaying = false;
    updateMusicState();
  }

  document.querySelector("#toHands").addEventListener("click", () => {
    document.querySelector("#handsPage").scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
    });
  });

  document.querySelector("#toLetter").addEventListener("click", () => {
    document.querySelector("#letterPage").scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
    });
  });

  document.querySelector("#toGallery").addEventListener("click", () => {
    document.querySelector("#galleryPage").scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
    });
  });

  function photoStep() {
    const card = memoryReel.querySelector(".reel-card");
    if (!card) return 0;
    const styles = window.getComputedStyle(memoryReel);
    return card.getBoundingClientRect().width + Number.parseFloat(styles.columnGap || styles.gap || 0);
  }

  function updateGalleryIndex() {
    scrollFrame = 0;
    const cards = [...memoryReel.querySelectorAll(".reel-card")];
    if (!cards.length) return;

    const reelStyles = window.getComputedStyle(memoryReel);
    const leftEdge =
      memoryReel.getBoundingClientRect().left +
      Number.parseFloat(reelStyles.paddingLeft || 0);
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    cards.forEach((card, index) => {
      const box = card.getBoundingClientRect();
      const distance = Math.abs(box.left - leftEdge);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    });

    currentPhoto = bestIndex;
    reelProgress.style.width = `${100 / cards.length}%`;
    galleryCurrent.textContent = String(bestIndex + 1).padStart(2, "0");
    reelProgress.style.transform = `translateX(${bestIndex * 100}%)`;
  }

  memoryReel.addEventListener("scroll", () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(updateGalleryIndex);
  }, { passive: true });

  reelPrev.addEventListener("click", () => {
    memoryReel.scrollBy({ left: -photoStep(), behavior: reduceMotion ? "auto" : "smooth" });
  });

  reelNext.addEventListener("click", () => {
    memoryReel.scrollBy({ left: photoStep(), behavior: reduceMotion ? "auto" : "smooth" });
  });

  memoryReel.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      reelPrev.click();
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      reelNext.click();
    }
  });

  document.querySelectorAll(".reel-photo").forEach((button) => {
    const image = button.querySelector("img");
    if (image) {
      button.style.setProperty("--photo", `url("${image.getAttribute("src")}")`);
      const backdrop = document.createElement("img");
      backdrop.className = "reel-backdrop";
      backdrop.src = image.getAttribute("src");
      backdrop.alt = "";
      backdrop.setAttribute("aria-hidden", "true");
      button.prepend(backdrop);
    }
    button.addEventListener("click", () => {
      dialogImage.src = image.currentSrc || image.src;
      dialogImage.alt = image.alt;
      dialogCaption.textContent = button.dataset.caption || "";
      dialog.hidden = false;
      dialog.classList.add("open");
    });
  });

  function closeDialog() {
    dialog.classList.remove("open");
    dialog.hidden = true;
  }

  dialogClose.addEventListener("click", closeDialog);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dialog.hidden) closeDialog();
  });

  initializeMusic();
  requestAnimationFrame(updateGalleryIndex);
})();
