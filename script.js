// =============================================
// JIKAN — COMPLETE GAME SCRIPT
// =============================================

// DOM ELEMENTS
const digits = document.querySelectorAll(".digit");
const form = document.querySelector(".guess-form");
const input = document.getElementById("guess");
const feedback = document.querySelector(".feedback");
const button = form.querySelector("button");

const scoreDisplay = document.getElementById("score");
const attemptsDisplay = document.getElementById("attempts");
const hintList = document.getElementById("hintList");

const popup = document.getElementById("tutorialPopup");
const popupTitle = document.getElementById("popupTitle");
const popupText = document.getElementById("popupText");
const popupButton = document.getElementById("popupButton");
const popupShareButton = document.getElementById("popupShareButton");
const shareFeedback = document.getElementById("shareFeedback");

const rulesButton = document.getElementById("rulesButton");
const rulesPopup = document.getElementById("rulesPopup");
const rulesCloseButton = document.getElementById("rulesCloseButton");

const favicon = document.getElementById("favicon");

// CONFIGURATION
const MAX_SCORE = 1400;
const MAX_HINTS = 14;
const POINT_PENALTY = 15;

// GAME STATE
let outcome = "";
let secretDate = "";
let lastGuess = "";

let revealed = false;
let gameOver = false;

let score = MAX_SCORE;
let attempts = 0;

let hints = [];
let alternateHints = [];

let lockedSegments = {
  day: false,
  month: false,
  year: false,
};

let animatingDigits = new Set();

let timers = [];
let hintTimers = [];

const animationTimeouts = new Set();
const animationTimeoutsByDigit = new Map();
const animationFrames = new Map();

let popupTimer = null;

popupShareButton.hidden = false;

// =============================================
// SYMBOLS
// =============================================

const symbols = [
  "✦",
  "✧",
  "◇",
  "👁",
  "◆",
  "○",
  "●",
  "△",
  "𓂀",
  "▽",
  "☆",
  "★",
  "※",
  "⌘",
  "⊙",
];

function randomCharacter() {
  if (Math.random() < 0.4) return "?";

  return symbols[Math.floor(Math.random() * symbols.length)];
}

function getRandomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

// =============================================
// ANIMATED FAVICON
// =============================================

let faviconIndex = 0;

function updateFavicon() {
  if (!favicon) return;

  const character = symbols[faviconIndex];

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <text
        x="50%"
        y="50%"
        dominant-baseline="central"
        text-anchor="middle"
        font-family="Noto Emoji, sans-serif"
        font-size="96"
        font-weight="700"
        fill="white"
        stroke="black"
        stroke-width="5"
        stroke-linejoin="round"
        paint-order="stroke fill"
      >${character}</text>
    </svg>
  `;

  favicon.href = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  faviconIndex = (faviconIndex + 1) % symbols.length;
}

updateFavicon();

const faviconInterval = setInterval(updateFavicon, 500);

// =============================================
// DISABLE CONTEXT MENU
// =============================================

document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
});

// =============================================
// RULES POPUP
// =============================================

rulesButton.addEventListener("click", () => {
  if (!rulesPopup.open) rulesPopup.showModal();
});

rulesCloseButton.addEventListener("click", () => {
  rulesPopup.close();
});

// =============================================
// GAME MESSAGES
// =============================================

const gameOverTitles = [
  "Oops!",
  "Game over!",
  "Better luck next time!",
  "Not quite!",
  "Time's up!",
  "So close!",
];

const winningTiers = [
  {
    maxAttempts: 1,
    messages: [
      ["Perfect timing!", "Incredible! You got it on your very first try!"],
      ["Unbelievable!", "One guess. One perfect answer. Amazing!"],
      ["Time genius!", "You knew exactly where to look!"],
      ["Flawless!", "A perfect first attempt. What a result!"],
    ],
  },
  {
    maxAttempts: 3,
    messages: [
      ["Brilliant!", "You figured it out in almost no time!"],
      ["Sharp thinking!", "Your instincts were spot on!"],
      ["Impressive!", "It barely took you any guesses!"],
      ["Quick thinker!", "You cracked the date in record time!"],
    ],
  },
  {
    maxAttempts: 5,
    messages: [
      ["Well played!", "A few guesses, but you made it!"],
      ["Nicely done!", "You read the clues and found the date!"],
      ["Great work!", "Your patience and intuition paid off!"],
      ["Clever!", "You worked it out with style!"],
    ],
  },
  {
    maxAttempts: 8,
    messages: [
      ["Persistence pays off!", "You kept going and cracked the date!"],
      ["Determined!", "You stayed focused until the very end!"],
      ["Good detective work!", "You followed the clues and solved it!"],
      ["Victory!", "A challenge well conquered!"],
    ],
  },
  {
    maxAttempts: Infinity,
    messages: [
      ["Never gave up!", "It wasn't easy, but you got there!"],
      ["Against all odds!", "You kept trying until you found the date!"],
      ["The long game!", "Every guess brought you closer to the date!"],
      ["A true survivor!", "You made it through and claimed the win!"],
    ],
  },
];

function getWinningMessage() {
  const tier = winningTiers.find((tier) => attempts <= tier.maxAttempts);

  const result = getRandomItem(tier.messages);

  return {
    title: result[0],
    message: result[1],
  };
}

function getScorePraise() {
  if (score >= 1200) {
    return " And you finished with an excellent score!";
  }

  if (score >= 800) {
    return " And you held on to a great amount of points!";
  }

  if (score >= 400) {
    return " Every point counts. Nicely done!";
  }

  return " You made it just in time!";
}

// =============================================
// DATE FUNCTIONS
// =============================================

function getTodayKey() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDate(value) {
  const cleaned = String(value).replace(/\D/g, "");

  return cleaned.length === 8 ? cleaned : null;
}

function isValidDate(value) {
  if (!value || !/^\d{8}$/.test(value)) return false;

  const day = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  const year = Number(value.slice(4, 8));

  if (year < 1 || month < 1 || month > 12 || day < 1) {
    return false;
  }

  const date = new Date(0);

  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function formatSecretDate() {
  return (
    secretDate.slice(0, 2) +
    "/" +
    secretDate.slice(2, 4) +
    "/" +
    secretDate.slice(4, 8)
  );
}

function getSegmentName(index) {
  if (index < 2) return "day";
  if (index < 4) return "month";
  return "year";
}

// =============================================
// COOKIE MANAGEMENT
// =============================================

function getCookie(name) {
  const cookies = document.cookie.split(";");

  for (const cookie of cookies) {
    const trimmed = cookie.trim();
    const separator = trimmed.indexOf("=");

    if (separator === -1) continue;

    const key = trimmed.slice(0, separator);
    const value = trimmed.slice(separator + 1);

    if (key === name) return value;
  }

  return null;
}

function saveGameState() {
  const now = new Date();

  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  );

  const state = {
    day: getTodayKey(),
    score,
    attempts,
    locked: gameOver,
    outcome,
    lastGuess,
    lockedSegments,
  };

  document.cookie =
    "jikan_game=" +
    encodeURIComponent(JSON.stringify(state)) +
    "; expires=" +
    midnight.toUTCString() +
    "; path=/; SameSite=Lax";
}

function loadGameState() {
  const saved = getCookie("jikan_game");

  if (!saved) return;

  try {
    const state = JSON.parse(decodeURIComponent(saved));

    if (state.day !== getTodayKey()) return;

    if (
      !Number.isInteger(state.score) ||
      state.score < 0 ||
      state.score > MAX_SCORE ||
      !Number.isInteger(state.attempts) ||
      state.attempts < 0
    ) {
      return;
    }

    score = state.score;
    attempts = state.attempts;
    gameOver = state.locked === true;

    outcome =
      state.outcome === "won" || state.outcome === "lost" ? state.outcome : "";

    if (typeof state.lastGuess === "string" && isValidDate(state.lastGuess)) {
      lastGuess = state.lastGuess;
    }

    if (state.lockedSegments && typeof state.lockedSegments === "object") {
      lockedSegments = {
        day: state.lockedSegments.day === true,
        month: state.lockedSegments.month === true,
        year: state.lockedSegments.year === true,
      };
    }
  } catch (error) {
    // Ignore invalid or corrupted saved game data.
  }
}

// =============================================
// STATISTICS
// =============================================

function updateStats() {
  scoreDisplay.textContent = score;
  attemptsDisplay.textContent = attempts;
}

// =============================================
// TIMER MANAGEMENT
// =============================================

function stopScrambling() {
  timers.forEach((timer) => clearTimeout(timer));
  timers = [];
}

function stopHintScrambling() {
  hintTimers.forEach((timer) => clearTimeout(timer));
  hintTimers = [];
}

function cancelDigitAnimation(index) {
  const timeout = animationTimeoutsByDigit.get(index);

  if (timeout !== undefined) {
    clearTimeout(timeout);
    animationTimeouts.delete(timeout);
    animationTimeoutsByDigit.delete(index);
  }

  const frame = animationFrames.get(index);

  if (frame !== undefined) {
    cancelAnimationFrame(frame);
    animationFrames.delete(index);
  }

  animatingDigits.delete(index);
}

function clearAllDigitAnimations() {
  [...animationTimeouts].forEach((timer) => clearTimeout(timer));

  animationTimeouts.clear();
  animationTimeoutsByDigit.clear();

  animationFrames.forEach((frame) => cancelAnimationFrame(frame));

  animationFrames.clear();
  animatingDigits.clear();
}

// =============================================
// HINT SYSTEM
// =============================================

function scrambleHint(hint) {
  return Array.from(hint)
    .map((character) => (character === " " ? " " : randomCharacter()))
    .join("");
}

// Check whether a hint's tag is still eligible.

function isHintEligible(hint) {
  if (hint.tag === "day" && lockedSegments.day) return false;

  if (hint.tag === "month" && lockedSegments.month) return false;

  if (hint.tag === "year" && lockedSegments.year) return false;

  return true;
}

// Get normal and alternate hints.
// Normal hints always have priority.
// Alternate hints replace filtered main hints.
// If there still aren't enough, filtered hints are reused.

function getAvailableHints() {
  const availableAlternates = alternateHints.filter(isHintEligible);
  const filteredMainHints = hints.filter((hint) => !isHintEligible(hint));
  const filteredAlternateHints = alternateHints.filter(
    (hint) => !isHintEligible(hint),
  );

  let alternateIndex = 0;
  let filteredMainIndex = 0;
  let filteredAlternateIndex = 0;

  const availableHints = [];

  // First, use eligible main hints and replace filtered
  // main hints with eligible alternate hints.
  for (const hint of hints) {
    if (isHintEligible(hint)) {
      availableHints.push(hint);
    } else if (alternateIndex < availableAlternates.length) {
      availableHints.push(availableAlternates[alternateIndex]);
      alternateIndex++;
    }

    if (availableHints.length === MAX_HINTS) break;
  }

  // Fill remaining spaces with unused eligible alternates.
  while (
    availableHints.length < MAX_HINTS &&
    alternateIndex < availableAlternates.length
  ) {
    availableHints.push(availableAlternates[alternateIndex]);
    alternateIndex++;
  }

  // If there still aren't enough hints, reuse filtered main hints.
  while (
    availableHints.length < MAX_HINTS &&
    filteredMainIndex < filteredMainHints.length
  ) {
    availableHints.push(filteredMainHints[filteredMainIndex]);
    filteredMainIndex++;
  }

  // Finally, reuse filtered alternate hints if necessary.
  while (
    availableHints.length < MAX_HINTS &&
    filteredAlternateIndex < filteredAlternateHints.length
  ) {
    availableHints.push(filteredAlternateHints[filteredAlternateIndex]);
    filteredAlternateIndex++;
  }

  return availableHints;
}

// Check that the JSON contains enough eligible hints
// for every possible combination of unlocked segments.

function validateHintCoverage() {
  const originalSegments = { ...lockedSegments };

  const combinations = [
    { day: false, month: false, year: false },
    { day: true, month: false, year: false },
    { day: false, month: true, year: false },
    { day: false, month: false, year: true },
    { day: true, month: true, year: false },
    { day: true, month: false, year: true },
    { day: false, month: true, year: true },
    { day: true, month: true, year: true },
  ];

  for (const combination of combinations) {
    lockedSegments = combination;

    const available = [
      ...hints.filter(isHintEligible),
      ...alternateHints.filter(isHintEligible),
    ];

    if (available.length < MAX_HINTS) {
      lockedSegments = originalSegments;

      console.warn(
        "Not enough eligible hints. Add more hints to year.json. Every combination of unlocked segments must have at least 14 eligible hints.",
      );
    }
  }

  lockedSegments = originalSegments;
}

// Render exactly 14 hints.

function renderHints() {
  stopHintScrambling();
  hintList.innerHTML = "";

  const displayedHints = getAvailableHints();

  if (displayedHints.length < MAX_HINTS) {
    console.error("Not enough hints in year.json to display 14 hints.");
    return;
  }

  for (let i = 0; i < MAX_HINTS; i++) {
    const hint = displayedHints[i];

    const unlocked = i < attempts;

    const row = document.createElement("div");
    row.className = "hint-row";

    if (unlocked) row.classList.add("unlocked");

    const lock = document.createElement("span");
    lock.className = "hint-lock";
    lock.textContent = unlocked ? "🔓" : "🔒";

    const number = document.createElement("span");
    number.className = "hint-number";
    number.textContent = `${i + 1}.`;

    const text = document.createElement("span");
    text.className = "hint-text";

    if (unlocked) {
      text.textContent = hint.hint;
    } else {
      text.classList.add("redacted");
      text.textContent = scrambleHint(hint.hint);

      function cycleHint() {
        if (i < attempts || gameOver) return;

        text.textContent = scrambleHint(hint.hint);

        hintTimers[i] = setTimeout(cycleHint, 80 + Math.random() * 180);
      }

      hintTimers[i] = setTimeout(cycleHint, 80 + Math.random() * 180);
    }

    row.append(lock, number, text);
    hintList.appendChild(row);
  }
}

// =============================================
// DIGIT ANIMATIONS
// =============================================

function animateDigit(index, delay = 0) {
  cancelDigitAnimation(index);

  const digit = digits[index];

  if (!digit || !secretDate) return;

  animatingDigits.add(index);

  digit.classList.remove("wrong");

  const timeout = setTimeout(() => {
    animationTimeouts.delete(timeout);
    animationTimeoutsByDigit.delete(index);

    if (gameOver && !revealed) {
      animatingDigits.delete(index);
      return;
    }

    const startTime = performance.now();

    function animate(now) {
      if (now - startTime < 1000) {
        digit.textContent = randomCharacter();

        const frame = requestAnimationFrame(animate);
        animationFrames.set(index, frame);
      } else {
        animationFrames.delete(index);

        digit.textContent = secretDate[index];
        digit.classList.remove("wrong");

        if (!digit.classList.contains("winner")) {
          digit.classList.add("correct");
        }

        animatingDigits.delete(index);
      }
    }

    const frame = requestAnimationFrame(animate);
    animationFrames.set(index, frame);
  }, delay);

  animationTimeouts.add(timeout);
  animationTimeoutsByDigit.set(index, timeout);
}

function animateSegment(start, end) {
  for (let i = start; i < end; i++) {
    animateDigit(i, (i - start) * 120);
  }
}

// =============================================
// LOCK CORRECT SEGMENTS
// =============================================

function lockCorrectSegments(guess) {
  const segments = [
    { name: "day", start: 0, end: 2 },
    { name: "month", start: 2, end: 4 },
    { name: "year", start: 4, end: 8 },
  ];

  segments.forEach(({ name, start, end }) => {
    const correct = guess.slice(start, end) === secretDate.slice(start, end);

    if (!correct || lockedSegments[name]) return;

    lockedSegments[name] = true;

    for (let i = start; i < end; i++) {
      digits[i].classList.remove("wrong", "loser", "winner");
      digits[i].classList.add("correct");
    }

    animateSegment(start, end);
  });
}

// =============================================
// DIGIT SCRAMBLING
// =============================================

function startScrambling() {
  if (revealed || gameOver) return;

  digits.forEach((digit, index) => {
    const segment = getSegmentName(index);

    if (lockedSegments[segment]) {
      if (animatingDigits.has(index)) return;

      digit.textContent = secretDate[index];

      digit.classList.remove("wrong", "loser");
      digit.classList.add("correct");

      return;
    }

    if (animatingDigits.has(index)) return;

    function cycle() {
      if (
        revealed ||
        gameOver ||
        lockedSegments[segment] ||
        animatingDigits.has(index)
      ) {
        return;
      }

      digit.textContent = randomCharacter();

      timers[index] = setTimeout(cycle, 80 + Math.random() * 180);
    }

    clearTimeout(timers[index]);
    cycle();
  });
}

// =============================================
// REVEAL DATE — WIN
// =============================================

function revealDate() {
  revealed = true;

  stopScrambling();
  stopHintScrambling();
  clearAllDigitAnimations();

  // All digits turn green together.
  digits.forEach((digit) => {
    digit.classList.remove("wrong", "correct", "loser");
    digit.classList.add("winner");
  });

  digits.forEach((digit, index) => {
    animateDigit(index, index * 120);
  });
}

// =============================================
// REVEAL DATE — LOSS
// =============================================

function showLosingDigits() {
  revealed = true;

  stopScrambling();
  stopHintScrambling();
  clearAllDigitAnimations();

  digits.forEach((digit, index) => {
    digit.textContent = secretDate[index];

    digit.classList.remove("wrong", "correct", "winner");
    digit.classList.add("loser");
  });
}

// =============================================
// INCORRECT GUESS
// =============================================

function wrongGuess(keepRed = false, guess = "") {
  stopScrambling();

  const ranges = {
    day: [0, 2],
    month: [2, 4],
    year: [4, 8],
  };

  digits.forEach((digit, index) => {
    const segment = getSegmentName(index);

    if (lockedSegments[segment]) {
      const [start, end] = ranges[segment];

      const segmentIsWrong =
        guess.slice(start, end) !== secretDate.slice(start, end);

      if (segmentIsWrong) {
        cancelDigitAnimation(index);

        digit.textContent = secretDate[index];

        digit.classList.remove("correct", "wrong", "loser");

        void digit.offsetWidth;
        digit.classList.add("wrong");

        setTimeout(() => {
          if (outcome === "lost" || outcome === "won") return;

          digit.classList.remove("wrong");
          digit.classList.add("correct");
        }, 400);
      } else if (!animatingDigits.has(index)) {
        digit.textContent = secretDate[index];

        digit.classList.remove("wrong", "loser");
        digit.classList.add("correct");
      }

      return;
    }

    cancelDigitAnimation(index);

    digit.textContent = guess[index] || "";

    digit.classList.remove("wrong", "correct", "loser", "winner");

    void digit.offsetWidth;
    digit.classList.add("wrong");
  });

  if (keepRed) return;

  setTimeout(() => {
    if (gameOver || revealed) return;

    digits.forEach((digit, index) => {
      const segment = getSegmentName(index);

      if (!lockedSegments[segment]) {
        digit.classList.remove("wrong");
      }
    });

    startScrambling();
  }, 400);
}

// =============================================
// POPUPS
// =============================================

function showPopup(title, message) {
  popupTitle.textContent = title;
  popupText.textContent = message;
  shareFeedback.textContent = "";

  clearTimeout(popupTimer);

  if (!popup.open) {
    popupTimer = setTimeout(() => {
      if (!popup.open) popup.showModal();
    }, 2000);
  }
}

popupButton.addEventListener("click", () => {
  popup.close();
});

// =============================================
// WINNING POPUP
// =============================================

function showWinningPopup() {
  const result = getWinningMessage();

  showPopup(
    result.title,
    result.message +
      getScorePraise() +
      " The correct date was " +
      formatSecretDate() +
      ". Come back tomorrow to play again.",
  );
}

// =============================================
// SHARING
// =============================================

popupShareButton.addEventListener("click", async () => {
  const shareMessage =
    `I scored ${score} on the JIKAN for ${new Date().toLocaleDateString("en-GB")}!\n\n` +
    `Can you beat me?\n\n` +
    `${window.location.href}`;

  shareFeedback.textContent = "";

  try {
    if (navigator.share) {
      await navigator.share({
        title: "JIKAN - Date Guessing Game",
        text: shareMessage,
      });

      shareFeedback.textContent = "Thanks for sharing!";
    } else if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(shareMessage);

      shareFeedback.textContent = "Result copied to clipboard!";
    } else {
      shareFeedback.textContent = "Sharing isn't available in this browser.";
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      shareFeedback.textContent = "Couldn't share. Try again.";
    }
  }
});

// =============================================
// GAME COMPLETION
// =============================================

function disableGame() {
  gameOver = true;

  input.disabled = true;
  button.disabled = true;
  input.value = "";

  stopScrambling();
  stopHintScrambling();
}

function endGame() {
  if (gameOver) return;

  outcome = "lost";

  disableGame();

  popupShareButton.hidden = true;

  feedback.textContent = "Oops! Try again tomorrow.";
  feedback.classList.add("game-over");

  updateStats();
  renderHints();
  saveGameState();

  showLosingDigits();

  showPopup(
    getRandomItem(gameOverTitles),
    "Oops! Try again tomorrow. The correct date was " +
      formatSecretDate() +
      ".",
  );
}

function winGame() {
  if (gameOver || !secretDate) return;

  outcome = "won";

  // All three segments are now unlocked.
  lockedSegments = {
    day: true,
    month: true,
    year: true,
  };

  disableGame();

  popupShareButton.hidden = false;

  feedback.textContent = "Correct! You guessed the date!";
  feedback.classList.add("game-over");

  updateStats();
  renderHints();
  saveGameState();

  revealDate();
  showWinningPopup();
}

// =============================================
// LOAD SECRET DATE AND HINTS
// =============================================

async function loadSecretDate() {
  try {
    const response = await fetch("year.json");

    if (!response.ok) {
      throw new Error("Could not load year.json");
    }

    const data = await response.json();

    const loadedDate = normalizeDate(String(data.date || "").trim());

    const loadedHints = Array.isArray(data.hints) ? data.hints : [];

    const loadedAlternateHints = Array.isArray(data.alternateHints)
      ? data.alternateHints
      : [];

    if (!loadedDate || !isValidDate(loadedDate)) {
      throw new Error("The date in year.json is invalid.");
    }

    const validHint = (hint) =>
      hint &&
      typeof hint.hint === "string" &&
      hint.hint.trim().length > 0 &&
      ["day", "month", "year", "misc"].includes(hint.tag);

    if (
      !loadedHints.every(validHint) ||
      !loadedAlternateHints.every(validHint)
    ) {
      throw new Error("Every hint must have a valid hint and tag.");
    }

    if (loadedHints.length + loadedAlternateHints.length < MAX_HINTS) {
      throw new Error("year.json must contain at least 14 hints in total.");
    }

    secretDate = loadedDate;
    hints = loadedHints;
    alternateHints = loadedAlternateHints;

    // Restore saved game progress.
    loadGameState();

    // Check that all possible segment combinations
    // have enough eligible hints.
    validateHintCoverage();

    updateStats();
    renderHints();

    // =========================================
    // RESTORE COMPLETED GAME
    // =========================================

    if (gameOver || score <= 0) {
      gameOver = true;

      input.disabled = true;
      button.disabled = true;
      input.value = "";

      stopScrambling();
      stopHintScrambling();

      if (outcome === "won") {
        popupShareButton.hidden = false;

        revealed = false;

        feedback.textContent = "Correct! You guessed the date!";
        feedback.classList.add("game-over");

        revealDate();
        showWinningPopup();
      } else {
        outcome = "lost";

        popupShareButton.hidden = true;

        feedback.textContent = "Oops! Try again tomorrow.";
        feedback.classList.add("game-over");

        showLosingDigits();

        showPopup(
          getRandomItem(gameOverTitles),
          "Oops! Try again tomorrow. The correct date was " +
            formatSecretDate() +
            ".",
        );
      }

      return;
    }

    popupShareButton.hidden = false;

    input.disabled = false;
    button.disabled = false;

    startScrambling();
  } catch (error) {
    console.error(error);

    feedback.textContent =
      "Error loading the secret date or hints. Check year.json.";

    input.disabled = true;
    button.disabled = true;
  }
}

// =============================================
// GUESS SUBMISSION
// =============================================

form.addEventListener("submit", (event) => {
  event.preventDefault();

  if (revealed || gameOver || !secretDate) return;

  const guess = normalizeDate(input.value.trim());

  if (!guess || !isValidDate(guess)) {
    feedback.textContent = "Please enter a valid date (DD/MM/YYYY).";

    return;
  }

  attempts++;
  lastGuess = guess;

  // Check for a completely correct date.
  if (guess === secretDate) {
    winGame();
    return;
  }

  // Lock any correctly guessed segments.
  lockCorrectSegments(guess);

  // Deduct points.
  score = Math.max(0, score - POINT_PENALTY * attempts);

  updateStats();

  // Check for loss.
  if (score === 0) {
    endGame();
    return;
  }

  // If all three segments have been unlocked
  // across multiple guesses, award the win.
  if (lockedSegments.day && lockedSegments.month && lockedSegments.year) {
    winGame();
    return;
  }

  // Update hints after segment unlocking.
  renderHints();

  saveGameState();

  wrongGuess(false, guess);

  input.value = "";
});

// =============================================
// START GAME
// =============================================

loadSecretDate();
