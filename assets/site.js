"use strict";

const music = window.isaiahMusic;
const albumList = document.querySelector("[data-album-tracks]");
const stage = document.querySelector("[data-release-stage]");
const releaseDeck = document.querySelector("[data-release-deck]");
const deckNav = document.querySelector("[data-deck-nav]");
const releaseTitle = document.querySelector("[data-release-title]");
const releaseDetail = document.querySelector("[data-release-detail]");
const releaseListen = document.querySelector("[data-release-listen]");
const releasePreview = document.querySelector("[data-release-preview]");
const releaseCount = document.querySelector("[data-release-count]");
const miniPlayer = document.querySelector("[data-mini-player]");
const miniToggle = document.querySelector("[data-player-toggle]");
const miniProgress = document.querySelector("[data-player-progress]");
const miniName = document.querySelector("[data-player-name]");
const toast = document.querySelector("[data-status]");

const audio = new Audio();
audio.preload = "none";
let currentTrack = null;
let currentRelease = 0;
let pendingPlayback = false;
let playbackRequest = 0;
let reportedPlaybackFailure = -1;
let previewTrigger = null;
let toastTimer;
const albumControls = [];
const releaseCards = [];

function durationLabel(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return minutes + ":" + remainder;
}

function showStatus(message, destination) {
  toast.replaceChildren(document.createTextNode(message));
  if (destination) {
    const link = document.createElement("a");
    link.href = destination;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open release ↗";
    toast.append(" ", link);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (!toast.matches(":focus-within")) toast.replaceChildren();
  }, 8500);
}

function trackMatches(track) {
  return Boolean(track && currentTrack && track.preview === currentTrack.preview);
}

function updatePlaybackUI() {
  const playing = Boolean(currentTrack && !audio.paused && !audio.ended);
  const active = pendingPlayback || playing;
  miniPlayer.hidden = !currentTrack;
  miniPlayer.dataset.playing = active;
  miniToggle.setAttribute("aria-label", active ? "Pause preview" : "Play preview");
  miniName.textContent = currentTrack?.track || "";

  for (const { button, track } of albumControls) {
    const pressed = active && trackMatches(track);
    button.setAttribute("aria-pressed", pressed);
    button.setAttribute("aria-label", (pressed ? "Pause " : "Play preview of ") + track.track);
  }

  const release = music?.releases[currentRelease];
  releasePreview.textContent = active && trackMatches(release) ? "Pause preview" : "Play preview";
  updateProgress();
}

function updateProgress() {
  const duration = audio.duration;
  const canSeek = Boolean(currentTrack && Number.isFinite(duration) && duration > 0);
  miniProgress.disabled = !canSeek;
  miniProgress.value = canSeek ? audio.currentTime / duration * 100 : 0;
  miniProgress.setAttribute("aria-valuetext", canSeek
    ? durationLabel(audio.currentTime) + " of " + durationLabel(duration)
    : "Preview position unavailable");
}

function reportUnavailable() {
  if (!currentTrack || reportedPlaybackFailure === playbackRequest) return;
  reportedPlaybackFailure = playbackRequest;
  pendingPlayback = false;
  audio.pause();
  updatePlaybackUI();
  showStatus("This audio preview is unavailable.", currentTrack.listen);
}

async function playPreview(track, trigger) {
  if (!track?.preview) return;
  if (trigger) previewTrigger = trigger;
  const request = ++playbackRequest;
  const unchanged = trackMatches(track);

  if (unchanged && (pendingPlayback || (!audio.paused && !audio.ended))) {
    pendingPlayback = false;
    audio.pause();
    updatePlaybackUI();
    return;
  }

  toast.replaceChildren();
  clearTimeout(toastTimer);
  if (!unchanged || audio.error) {
    audio.pause();
    currentTrack = track;
    audio.src = track.preview;
  } else if (audio.ended) {
    audio.currentTime = 0;
  }

  pendingPlayback = true;
  updatePlaybackUI();
  try {
    await audio.play();
  } catch (error) {
    if (request === playbackRequest && error.name !== "AbortError") reportUnavailable();
  } finally {
    if (request === playbackRequest) {
      pendingPlayback = false;
      updatePlaybackUI();
    }
  }
}

function pausePreview() {
  playbackRequest += 1;
  pendingPlayback = false;
  audio.pause();
  updatePlaybackUI();
}

miniToggle.addEventListener("click", () => playPreview(currentTrack));
miniProgress.addEventListener("input", () => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = Number(miniProgress.value) / 100 * audio.duration;
  }
});
document.querySelector("[data-player-close]").addEventListener("click", () => {
  const restoreFocus = miniPlayer.contains(document.activeElement);
  pausePreview();
  currentTrack = null;
  audio.removeAttribute("src");
  audio.load();
  updatePlaybackUI();
  if (restoreFocus) {
    const rect = previewTrigger?.getBoundingClientRect();
    const visibleTrigger = rect?.width && rect.height && rect.bottom > 0 && rect.top < innerHeight &&
      !previewTrigger.closest('[hidden], [aria-hidden="true"]');
    const focusTarget = visibleTrigger ? previewTrigger : document.querySelector(".site-menu summary");
    focusTarget.focus({ preventScroll: true });
  }
  previewTrigger = null;
});

for (const eventName of ["loadedmetadata", "durationchange", "timeupdate", "seeked"]) {
  audio.addEventListener(eventName, updateProgress);
}
for (const eventName of ["playing", "pause", "ended"]) {
  audio.addEventListener(eventName, updatePlaybackUI);
}
audio.addEventListener("error", () => {
  if (audio.error) reportUnavailable();
});

function buildTracklist() {
  const tracks = document.createDocumentFragment();
  music.album.forEach((track, index) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.className = "track-button";
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", "Play preview of " + track.track);

    const number = document.createElement("span");
    number.className = "track-index";
    number.textContent = String(index + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.className = "track-name";
    label.textContent = track.track;

    const duration = document.createElement("span");
    duration.className = "track-duration";
    duration.textContent = durationLabel(track.trackDuration);

    const icon = document.createElement("span");
    icon.className = "track-icon";
    icon.setAttribute("aria-hidden", "true");

    button.append(number, label, duration, icon);
    row.append(button);
    tracks.append(row);
    albumControls.push({ track, button });
    button.addEventListener("click", (event) => playPreview(track, event.currentTarget));
  });
  albumList.append(tracks);
}

function wrappedIndex(index) {
  const count = music.releases.length;
  return (index % count + count) % count;
}

function coverOffset(index) {
  let distance = wrappedIndex(index - currentRelease);
  if (distance > Math.floor((music.releases.length - 1) / 2)) {
    distance -= music.releases.length;
  }
  return distance;
}

function selectRelease(index) {
  const previouslyFocused = document.activeElement;
  currentRelease = wrappedIndex(index);
  const release = music.releases[currentRelease];

  releaseCards.forEach((button, cardIndex) => {
    const offset = coverOffset(cardIndex);
    const distance = Math.abs(offset);
    const offstage = distance > 2;
    button.style.setProperty("--offset", offset);
    button.style.setProperty("--distance", distance);
    button.dataset.offstage = offstage;
    button.tabIndex = offstage ? -1 : 0;

    if (offstage) button.setAttribute("aria-hidden", "true");
    else button.removeAttribute("aria-hidden");

    if (offset === 0) {
      button.setAttribute("aria-current", "true");
      button.setAttribute("aria-label", "Play preview of " + release.track);
    } else {
      button.removeAttribute("aria-current");
      button.setAttribute("aria-label", "Select " + music.releases[cardIndex].track);
    }
  });

  releaseTitle.textContent = release.track;
  releaseDetail.textContent = release.detail;
  releaseListen.href = release.listen;
  releasePreview.hidden = !release.preview;
  releaseCount.textContent = String(currentRelease + 1).padStart(2, "0") + " / " + String(music.releases.length).padStart(2, "0");
  releaseCount.setAttribute("aria-label", release.track + ", " + (currentRelease + 1) + " of " + music.releases.length);
  if (releaseCards.includes(previouslyFocused) && previouslyFocused.tabIndex === -1) {
    releaseCards[currentRelease].focus({ preventScroll: true });
  }
  updatePlaybackUI();
}

function buildReleases() {
  music.releases.forEach((release, index) => {
    const button = document.createElement("button");
    button.className = "release-cover";
    button.type = "button";

    const image = document.createElement("img");
    image.alt = "";
    image.width = 600;
    image.height = 600;
    image.loading = "lazy";
    image.decoding = "async";
    image.src = release.artwork;
    button.append(image);

    button.addEventListener("click", (event) => {
      if (index === currentRelease) playPreview(release, event.currentTarget);
      else selectRelease(index);
    });
    releaseCards.push(button);
    stage.append(button);
  });
  selectRelease(0);
  deckNav.hidden = false;

  for (const button of releaseDeck.querySelectorAll("[data-release-shift]")) {
    button.addEventListener("click", () => selectRelease(currentRelease + Number(button.dataset.releaseShift)));
  }

  releasePreview.addEventListener("click", (event) => playPreview(music.releases[currentRelease], event.currentTarget));
  stage.addEventListener("keydown", (event) => {
    const jumps = { ArrowLeft: currentRelease - 1, ArrowRight: currentRelease + 1, Home: 0, End: music.releases.length - 1 };
    if (!(event.key in jumps)) return;
    event.preventDefault();
    selectRelease(jumps[event.key]);
    releaseCards[currentRelease].focus({ preventScroll: true });
  });

  let touchStart = null;
  let lastSwipeAt = 0;
  stage.addEventListener("touchstart", (event) => {
    if (event.touches.length === 1) touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    else touchStart = null;
  }, { passive: true });
  stage.addEventListener("touchend", (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStart.x;
    const deltaY = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(deltaX) > 44 && Math.abs(deltaX) > Math.abs(deltaY) * 1.6) {
      lastSwipeAt = performance.now();
      selectRelease(currentRelease + (deltaX < 0 ? 1 : -1));
    }
  }, { passive: true });
  stage.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
  stage.addEventListener("click", (event) => {
    if (event.detail > 0 && performance.now() - lastSwipeAt < 340 && lastSwipeAt > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

if (music?.album?.length) buildTracklist();
if (music?.releases?.length) buildReleases();

const shopItems = document.querySelector("[data-shop-items]");
const shopControls = document.querySelector("[data-shop-controls]");
if (shopItems && shopControls) {
  const [previous, next] = shopControls.querySelectorAll("[data-shop-shift]");
  const meter = shopControls.querySelector("[data-shop-meter]");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function updateShopControls() {
    const limit = shopItems.scrollWidth - shopItems.clientWidth;
    const position = shopItems.scrollLeft;
    shopControls.hidden = limit < 2;
    previous.disabled = position < 2;
    next.disabled = limit - position < 2;
    const ratio = limit > 0 ? Math.min(1, Math.max(0, position / limit)) : 0;
    meter.style.setProperty("--meter-shift", (ratio * 185.7) + "%");
  }

  for (const button of [previous, next]) {
    button.addEventListener("click", () => {
      const [first, second] = shopItems.children;
      const step = second.offsetLeft - first.offsetLeft;
      shopItems.scrollBy({
        left: step * Number(button.dataset.shopShift),
        behavior: reduceMotion.matches ? "instant" : "smooth",
      });
    });
  }

  shopItems.addEventListener("scroll", updateShopControls, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(updateShopControls).observe(shopItems);
  updateShopControls();
}

const menu = document.querySelector(".site-menu");
const menuSummary = menu.querySelector("summary");
menu.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  menu.open = false;
  const heading = document.getElementById(link.hash.slice(1))?.querySelector("h2");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
});
document.addEventListener("click", (event) => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (menu.open && event.key === "Escape") {
    menu.open = false;
    menuSummary.focus();
  }
});

const videoDialog = document.querySelector("[data-video-dialog]");
if (typeof videoDialog?.showModal === "function") {
  const videoPlayer = document.querySelector("[data-video-player]");
  const videoTitle = document.querySelector("[data-video-title]");
  const videoExternal = document.querySelector("[data-video-external]");
  const videoClose = document.querySelector("[data-video-close]");
  let videoTrigger = null;

  for (const link of document.querySelectorAll("[data-video]")) {
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      videoTrigger = link;
      pausePreview();
      videoTitle.textContent = link.querySelector("strong").textContent;
      videoExternal.href = link.href;

      const iframe = document.createElement("iframe");
      iframe.src = "https://www.youtube-nocookie.com/embed/" + link.dataset.video + "?autoplay=1&playsinline=1&rel=0";
      iframe.title = videoTitle.textContent + " official video";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      videoPlayer.replaceChildren(iframe);
      videoDialog.showModal();
      videoClose.focus();
    });
  }

  videoClose.addEventListener("click", () => videoDialog.close());
  videoDialog.addEventListener("click", (event) => {
    if (event.target !== videoDialog) return;
    const rect = videoDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      videoDialog.close();
    }
  });
  videoDialog.addEventListener("close", () => {
    videoPlayer.replaceChildren();
    if (videoTrigger) videoTrigger.focus({ preventScroll: true });
    videoTrigger = null;
  });
}
