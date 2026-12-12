"use strict";

/*
 * EDIT HERE: slide copy, durations in seconds, and media paths.
 *
 * Faster autoplay: 4 / 4 / 4 / 6 seconds.
 * Subheaders have been removed.
 * The final slide is untimed and never automatically restarts.
 * Add an accurate caption file before configuring the captions path.
 */
const SLIDES = [
    {
    type: "intro",
    headline: "BizBeat 2026 Wrapped",
    body: "Your Ross year in review!",
    disclaimer: "Just for fun — not your actual spending or activity.",
    duration: 4
  },
  {
    type: "meetings",
    headline: "Meetings that could have been a text",
    statistic: "8,583",
    statisticLabel: "minutes",
    body: "You spent 8,583 minutes in meetings that realistically...should have been texts!",
    disclaimer: "Just for fun — not your actual spending or activity.",
    duration: 4
  },
  {
    type: "starbucks",
    headline: "Ross Starbucks had your loyalty.",
    statistic: "$2,881",
    body: "This year, you spent $2,881 at the Ross Starbucks!",
    callout: "You’re in the top 0.3% of Ross Starbucks fans!",
    duration: 4
  },
  {
    type: "ris",
    headline: "Your RIS team went virtual.",
    statistic: "8 times",
    body: "Your RIS team moved the meetings from in-person to virtual 8 times this semester!",
    punchline: "That’s… all your meetings. At least your team was very productive (probably)!",
    duration: 4
  },
  {
    type: "events",
    headline: "Your favorite events at Ross",
    body: "You showed up, even when you just found out about the event. We applaud that!",
    events: [
      "Rossgiving",
      "BBA Impact Games",
      "Meet the Clubs",
      "Wellness Therapy Dogs",
      "Parent’s Weekend"
    ],
    duration: 6
  },
  {
    type: "video",
    headline: "Your top artist has a message for you!",
    body: "A special message from BizBeat.",
    video: "./assets/bizbeat-message.mp4",
    captions: "",
    captionLanguage: "en",
    captionLabel: "English",
    videoLabel: "A special message from BizBeat",
    loadingText: "Loading your message…",
    fallbackText: "A message from BizBeat is coming soon.",
    playText: "Play message",
    soundOnText: "Turn sound on",
    soundOffText: "Turn sound off",
    replayText: "Replay your Wrapped",
    duration: null
  }
];

const content = document.getElementById("story-content");
const progress = document.getElementById("progress");
const counter = document.getElementById("slide-counter");
const previousButton = document.getElementById("previous");
const nextButton = document.getElementById("next");
const pauseButton = document.getElementById("pause");
const pauseLabel = document.getElementById("pause-label");
const pauseIcon = document.getElementById("pause-icon");
const hint = document.getElementById("player-hint");
const announcer = document.getElementById("announcer");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const hoverCapable = window.matchMedia("(hover: hover) and (pointer: fine)");
const appEvents = new AbortController();

const state = {
  index: 0,
  elapsed: 0,
  lastTime: performance.now(),
  manualPaused: reducedMotion.matches,
  holdPaused: false,
  hoverPaused: false,
  hiddenPaused: document.hidden,
  frame: 0,
  gesture: null,
  suppressClickUntil: 0,
  video: null,
  videoMissing: false,
  videoWanted: false,
  videoEvents: null,
  videoUI: null
};

function on(target, event, handler, options = {}) {
  target.addEventListener(event, handler, {
    ...options,
    signal: appEvents.signal
  });
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function currentSlide() {
  return SLIDES[state.index];
}

function temporarilyPaused() {
  return state.holdPaused || state.hoverPaused || state.hiddenPaused;
}

function paused() {
  return state.manualPaused || temporarilyPaused();
}

/* One clock drives both progress and automatic navigation. */
function accountTime(now = performance.now()) {
  const delta = Math.max(0, now - state.lastTime);

  if (!paused() && currentSlide().duration !== null) {
    state.elapsed += delta;
  }

  state.lastTime = now;
}

function drawProgress() {
  SLIDES.forEach((slide, index) => {
    const segment = progress.children[index];
    const active = index === state.index;

    segment.classList.toggle("is-active", active);
    segment.classList.toggle(
      "is-untimed",
      active && slide.duration === null
    );

    if (active) {
      segment.setAttribute("aria-current", "step");
    } else {
      segment.removeAttribute("aria-current");
    }

    let amount = index < state.index ? 1 : 0;

    if (active) {
      amount = slide.duration === null
        ? 1
        : Math.min(1, state.elapsed / (slide.duration * 1000));
    }

    segment.firstElementChild.style.transform = `scaleX(${amount})`;
  });
}

function tick(now) {
  state.frame = 0;
  accountTime(now);

  const duration = currentSlide().duration;

  if (duration !== null && state.elapsed >= duration * 1000) {
    goTo(state.index + 1);
  }

  drawProgress();

  if (!document.hidden) {
    state.frame = requestAnimationFrame(tick);
  }
}

function startClock() {
  if (!state.frame && !document.hidden) {
    state.lastTime = performance.now();
    state.frame = requestAnimationFrame(tick);
  }
}

function syncControls() {
  previousButton.disabled = state.index === 0;
  nextButton.disabled = state.index === SLIDES.length - 1;

  if (currentSlide().type === "video") {
    const playing =
      state.video && !state.video.paused && !state.video.ended;
    const intentToPlay = playing || state.videoWanted;

    pauseButton.disabled = state.videoMissing;
    pauseLabel.textContent = state.videoMissing
      ? "No video"
      : intentToPlay ? "Pause video" : "Play video";
    pauseIcon.textContent = intentToPlay ? "Ⅱ" : "▶";

    pauseButton.setAttribute(
      "aria-label",
      state.videoMissing
        ? "Video unavailable"
        : intentToPlay ? "Pause video" : "Play video"
    );

    hint.textContent = "Final story · Replay whenever you’re ready";
  } else {
    pauseButton.disabled = false;
    pauseLabel.textContent = state.manualPaused ? "Play" : "Pause";
    pauseIcon.textContent = state.manualPaused ? "▶" : "Ⅱ";

    pauseButton.setAttribute(
      "aria-label",
      state.manualPaused
        ? "Start automatic advancement"
        : "Pause automatic advancement"
    );

    hint.textContent = state.manualPaused
      ? "Auto-advance paused · Tap sides or use ← →"
      : temporarilyPaused()
        ? "Temporarily paused · Tap sides or use ← →"
        : "Tap sides or use ← → · Hold to pause";
  }
}

/* Temporary conditions do not overwrite the user's manual pause choice. */
function setTemporaryPause(key, value) {
  if (state[key] === value) return;

  accountTime();
  const wasPaused = paused();
  state[key] = value;
  const isPaused = paused();

  if (state.video && !state.videoMissing) {
    if (!wasPaused && isPaused) {
      state.video.pause();
    } else if (wasPaused && !isPaused && state.videoWanted) {
      requestVideoPlay();
    }
  }

  syncControls();
}

function togglePlayback() {
  accountTime();

  if (
    currentSlide().type === "video" &&
    state.video &&
    !state.videoMissing
  ) {
    const shouldPause = !state.video.paused || state.videoWanted;

    state.manualPaused = shouldPause;
    state.videoWanted = !shouldPause;

    if (shouldPause) {
      state.video.pause();
    } else if (!temporarilyPaused()) {
      requestVideoPlay();
    }
  } else {
    state.manualPaused = !state.manualPaused;
  }

  state.lastTime = performance.now();
  syncControls();
}

/* Only fixed decorative markup uses innerHTML. Slide copy uses textContent. */
function makeArt(type) {
  const className = type === "meetings"
    ? "chat-art"
    : type === "starbucks" ? "coffee-art" : "meeting-art";

  const art = element("div", `art ${className}`);
  art.setAttribute("aria-hidden", "true");

  if (type === "meetings") {
    art.innerHTML = `
      <div class="chat-bubble">
        <span></span><span></span><span></span>
      </div>
      <div class="chat-bubble secondary">
        <span></span><span></span><span></span>
      </div>
    `;
  } else if (type === "starbucks") {
    art.innerHTML = `
      <div class="coffee-halo"></div>
      <div class="coffee-cup"></div>
      <div class="coffee-lid"></div>
    `;
  } else {
    const people = `
      <div class="meeting-grid">
        <span class="meeting-person"></span>
        <span class="meeting-person"></span>
        <span class="meeting-person"></span>
      </div>
    `;

    art.innerHTML = `
      <div class="meeting-window">${people}</div>
      <div class="meeting-window front">${people}</div>
    `;
  }

  return art;
}

function teardownVideo() {
  if (state.videoEvents) {
    state.videoEvents.abort();
    state.videoEvents = null;
  }

  if (state.video) {
    state.video.pause();
    state.video.removeAttribute("src");
    state.video.querySelectorAll("track").forEach(track => track.remove());
    state.video.load();
  }

  state.video = null;
  state.videoUI = null;
  state.videoMissing = false;
  state.videoWanted = false;
}

function goTo(index) {
  if (
    index < 0 ||
    index >= SLIDES.length ||
    index === state.index
  ) return;

  renderSlide(index);
}

function renderSlide(index) {
  const focusWasInContent = content.contains(document.activeElement);

  teardownVideo();

  state.index = index;
  state.elapsed = 0;
  state.lastTime = performance.now();
  state.gesture = null;
  state.holdPaused = false;
  state.suppressClickUntil = performance.now() + 350;

  const slide = currentSlide();
  const article = element("article", `slide slide-${slide.type}`);
  article.setAttribute("aria-labelledby", "slide-title");

  const title = element("h1", "headline", slide.headline);
  title.id = "slide-title";
  article.append(title);

  if (["meetings", "starbucks", "ris"].includes(slide.type)) {
    article.append(makeArt(slide.type));

    const hero = element("div", "hero-block");
    hero.append(element("span", "hero-stat", slide.statistic));

    if (slide.statisticLabel) {
      hero.append(element("span", "stat-label", slide.statisticLabel));
    }

    article.append(hero);
  }

  article.append(element("p", "body-copy", slide.body));

  if (slide.disclaimer) {
    article.append(element("p", "disclaimer", slide.disclaimer));
  }

  if (slide.callout) {
    article.append(element("p", "callout", slide.callout));
  }

  if (slide.punchline) {
    article.append(element("p", "punchline", slide.punchline));
  }

  if (slide.events) {
    const list = element("ol", "event-list");

    slide.events.forEach((name, position) => {
      const row = element("li", "event-row");
      const number = element(
        "span",
        "event-number",
        String(position + 1).padStart(2, "0")
      );

      number.setAttribute("aria-hidden", "true");
      row.append(number, element("span", "event-name", name));
      list.append(row);
    });

    article.append(list);
  }

  content.replaceChildren(article);
  content.scrollTop = 0;

  if (slide.type === "video") {
    createVideoSlide(article, slide);
  }

  counter.textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(SLIDES.length).padStart(2, "0")}`;

  drawProgress();
  syncControls();

  announcer.textContent =
    `Slide ${index + 1} of ${SLIDES.length}: ${slide.headline}`;

  if (focusWasInContent) {
    pauseButton.focus({ preventScroll: true });
  }
}

function createVideoSlide(article, slide) {
  const frame = element("div", "video-frame");
  const video = document.createElement("video");

  video.controls = true;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-label", slide.videoLabel);

  if (slide.captions) {
    const track = document.createElement("track");

    track.kind = "captions";
    track.src = slide.captions;
    track.srclang = slide.captionLanguage;
    track.label = slide.captionLabel;
    track.default = true;

    video.append(track);
  }

  const status = element("p", "video-status", slide.loadingText);
  status.setAttribute("role", "status");

  const fallback = element("div", "video-fallback");
  fallback.hidden = true;

  const symbol = element("span", "fallback-symbol", "B");
  symbol.setAttribute("aria-hidden", "true");
  fallback.append(symbol, element("p", "", slide.fallbackText));

  const play = element("button", "video-play", slide.playText);
  play.type = "button";
  play.hidden = true;

  frame.append(video, status, fallback, play);

  const actions = element("div", "video-actions");
  const sound = element(
    "button",
    "action-button sound-button",
    slide.soundOnText
  );
  sound.type = "button";
  actions.append(sound);

  const replay = element(
    "button",
    "action-button replay-button",
    slide.replayText
  );
  replay.type = "button";

  article.append(frame, actions, replay);

  state.video = video;
  state.videoUI = { status, fallback, play, sound };
  state.videoEvents = new AbortController();

  const signal = state.videoEvents.signal;
  const videoOn = (target, event, handler) =>
    target.addEventListener(event, handler, { signal });

  videoOn(video, "loadeddata", () => {
    if (state.video === video && !state.videoMissing) {
      status.hidden = true;
    }
  });

  videoOn(video, "error", () => showVideoFallback(video));

  videoOn(video, "play", () => {
    if (state.video !== video) return;

    /*
     * A native Play action is an explicit user request.
     * Temporary conditions still apply, but manual pause can be cleared.
     */
    if (state.manualPaused && !state.videoWanted) {
      state.manualPaused = false;
    }

    state.videoWanted = true;

    if (temporarilyPaused()) {
      video.pause();
    } else {
      play.hidden = true;
    }

    syncControls();
  });

  videoOn(video, "pause", () => {
    if (state.video !== video) return;

    // Preserve playback intent only during temporary/manual player pauses.
    if (!paused()) {
      state.videoWanted = false;
    }

    syncControls();
  });

  videoOn(video, "ended", () => {
    if (state.video !== video) return;

    state.videoWanted = false;
    syncControls();
    // No advancement, looping, or automatic restart.
  });

  videoOn(video, "volumechange", () => {
    sound.textContent = video.muted || video.volume === 0
      ? slide.soundOnText
      : slide.soundOffText;
  });

  videoOn(play, "click", () => {
    accountTime();
    state.manualPaused = false;
    state.videoWanted = true;

    if (!temporarilyPaused()) {
      requestVideoPlay();
    }

    syncControls();
  });

  videoOn(sound, "click", () => {
    const turnOn = video.muted || video.volume === 0;
    video.muted = !turnOn;

    if (turnOn && video.volume === 0) {
      video.volume = 1;
    }

    if (turnOn) {
      accountTime();
      state.manualPaused = false;
      state.videoWanted = true;

      if (!temporarilyPaused()) {
        requestVideoPlay();
      }
    }

    syncControls();
  });

  videoOn(replay, "click", () => {
    state.manualPaused = reducedMotion.matches;
    goTo(0);
  });

  if (!slide.video) {
    showVideoFallback(video);
    return;
  }

  // Media is created and requested only while slide 5 is active.
  video.src = slide.video;
  video.load();
  state.videoWanted = !state.manualPaused;

  if (!paused()) {
    requestVideoPlay();
  }
}

function showVideoFallback(video) {
  if (state.video !== video) return;

  state.videoMissing = true;
  state.videoWanted = false;
  video.pause();
  video.hidden = true;

  state.videoUI.status.hidden = true;
  state.videoUI.play.hidden = true;
  state.videoUI.fallback.hidden = false;
  state.videoUI.sound.disabled = true;

  syncControls();
}

function requestVideoPlay() {
  const video = state.video;

  if (!video || state.videoMissing || paused()) return;

  state.videoWanted = true;
  const result = video.play();

  if (result && typeof result.catch === "function") {
    result.catch(() => {
      if (
        state.video !== video ||
        state.videoMissing ||
        paused()
      ) return;

      state.videoWanted = false;
      state.videoUI.status.hidden = true;
      state.videoUI.play.hidden = false;
      syncControls();
    });
  }

  syncControls();
}

const interactiveSelector = [
  "button",
  "a",
  "video",
  "audio",
  "input",
  "textarea",
  "select",
  "summary",
  "[contenteditable]:not([contenteditable='false'])",
  "[role='button']",
  "[role='slider']",
  "[role='textbox']"
].join(",");

function isInteractive(target) {
  return target instanceof Element &&
    Boolean(target.closest(interactiveSelector));
}

function navigateAt(clientX) {
  const bounds = content.getBoundingClientRect();
  const direction = clientX < bounds.left + bounds.width / 2 ? -1 : 1;
  goTo(state.index + direction);
}

function hoverFromTarget(target) {
  return hoverCapable.matches &&
    target instanceof Node &&
    content.contains(target) &&
    !isInteractive(target);
}

on(content, "pointerover", event => {
  if (event.pointerType === "mouse") {
    setTemporaryPause("hoverPaused", hoverFromTarget(event.target));
  }
});

on(content, "pointerout", event => {
  if (event.pointerType === "mouse") {
    setTemporaryPause("hoverPaused", hoverFromTarget(event.relatedTarget));
  }
});

on(content, "pointerdown", event => {
  if (
    event.pointerType === "mouse" ||
    !event.isPrimary ||
    isInteractive(event.target)
  ) return;

  state.gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    maxX: 0,
    maxY: 0
  };

  setTemporaryPause("holdPaused", true);
});

on(window, "pointermove", event => {
  const gesture = state.gesture;
  if (!gesture || event.pointerId !== gesture.id) return;

  gesture.maxX = Math.max(
    gesture.maxX,
    Math.abs(event.clientX - gesture.x)
  );
  gesture.maxY = Math.max(
    gesture.maxY,
    Math.abs(event.clientY - gesture.y)
  );
}, { passive: true });

on(window, "pointerup", event => {
  const gesture = state.gesture;
  if (!gesture || event.pointerId !== gesture.id) return;

  state.gesture = null;
  state.suppressClickUntil = performance.now() + 700;
  setTemporaryPause("holdPaused", false);

  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  const bounds = content.getBoundingClientRect();

  const inside =
    event.clientX >= bounds.left &&
    event.clientX <= bounds.right &&
    event.clientY >= bounds.top &&
    event.clientY <= bounds.bottom;

  if (
    Math.abs(dx) >= 45 &&
    Math.abs(dx) > Math.abs(dy) * 1.25
  ) {
    goTo(state.index + (dx < 0 ? 1 : -1));
  } else if (
    inside &&
    gesture.maxX < 12 &&
    gesture.maxY < 12 &&
    !isInteractive(event.target)
  ) {
    navigateAt(event.clientX);
  }
}, { passive: true });

on(window, "pointercancel", event => {
  if (!state.gesture || event.pointerId !== state.gesture.id) return;

  state.gesture = null;
  state.suppressClickUntil = performance.now() + 700;
  setTemporaryPause("holdPaused", false);
}, { passive: true });

on(content, "click", event => {
  if (
    isInteractive(event.target) ||
    event.detail === 0 ||
    performance.now() < state.suppressClickUntil
  ) return;

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed) return;

  navigateAt(event.clientX);
});

on(previousButton, "click", () => goTo(state.index - 1));
on(nextButton, "click", () => goTo(state.index + 1));
on(pauseButton, "click", togglePlayback);

on(document, "keydown", event => {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    isInteractive(event.target)
  ) return;

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    goTo(state.index - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    goTo(state.index + 1);
  }
});

on(document, "visibilitychange", () => {
  if (document.hidden) {
    setTemporaryPause("hiddenPaused", true);
    state.gesture = null;
    setTemporaryPause("holdPaused", false);
    setTemporaryPause("hoverPaused", false);

    cancelAnimationFrame(state.frame);
    state.frame = 0;
  } else {
    setTemporaryPause("hiddenPaused", false);
    startClock();
  }
});

on(window, "blur", () => {
  state.gesture = null;
  setTemporaryPause("holdPaused", false);
  setTemporaryPause("hoverPaused", false);
});

on(reducedMotion, "change", event => {
  if (!event.matches) return;

  accountTime();
  state.manualPaused = true;
  state.videoWanted = false;

  if (state.video) {
    state.video.pause();
  }

  syncControls();
});

on(window, "pagehide", event => {
  setTemporaryPause("hiddenPaused", true);
  cancelAnimationFrame(state.frame);
  state.frame = 0;

  if (!event.persisted) {
    teardownVideo();
    appEvents.abort();
  }
});

on(window, "pageshow", () => {
  setTemporaryPause("hiddenPaused", document.hidden);
  startClock();
});

SLIDES.forEach((slide, index) => {
  const segment = element("span", "progress-segment");
  segment.setAttribute(
    "aria-label",
    `Slide ${index + 1}: ${slide.headline}`
  );

  const fill = element("span", "progress-fill");
  fill.setAttribute("aria-hidden", "true");

  segment.append(fill);
  progress.append(segment);
});

renderSlide(0);
startClock();
