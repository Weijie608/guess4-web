import { STRATEGY } from "./strategy-data.js";
import {
  FeedbackError,
  FrozenStrategyGame,
  InconsistentFeedbackError,
  isGloballyValidFeedback,
} from "./engine.js";

const elements = {
  stepCount: document.querySelector("#step-count"),
  status: document.querySelector("#status"),
  candidateCount: document.querySelector("#candidate-count"),
  computerGuess: document.querySelector("#computer-guess"),
  form: document.querySelector("#feedback-form"),
  rChoices: document.querySelector("#r-choices"),
  sChoices: document.querySelector("#s-choices"),
  clearFeedback: document.querySelector("#clear-feedback"),
  submitFeedback: document.querySelector("#submit-feedback"),
  feedbackError: document.querySelector("#feedback-error"),
  resultPanel: document.querySelector("#result-panel"),
  resultKicker: document.querySelector("#result-kicker"),
  revealedSecret: document.querySelector("#revealed-secret"),
  resultCopy: document.querySelector("#result-copy"),
  newGame: document.querySelector("#new-game"),
  historyList: document.querySelector("#history-list"),
  historyCaption: document.querySelector("#history-caption"),
};

const game = new FrozenStrategyGame(STRATEGY);
let selectedR = null;
let selectedS = null;

function digitTiles(code, className = "digit-tile") {
  const fragment = document.createDocumentFragment();
  for (const digit of code) {
    const tile = document.createElement("span");
    tile.className = className;
    tile.textContent = digit;
    fragment.append(tile);
  }
  return fragment;
}

function setChoiceState(container, selected, other, isR) {
  for (const button of container.querySelectorAll("button")) {
    const value = Number(button.dataset.value);
    const r = isR ? value : other;
    const s = isR ? other : value;
    const disabled = other !== null && !isGloballyValidFeedback(r, s);
    button.disabled = disabled;
    button.setAttribute("aria-pressed", String(value === selected));
  }
}

function renderFeedbackChoices() {
  setChoiceState(elements.rChoices, selectedR, selectedS, true);
  setChoiceState(elements.sChoices, selectedS, selectedR, false);
  elements.submitFeedback.disabled = selectedR === null || selectedS === null;
}

function clearError() {
  elements.feedbackError.textContent = "";
  elements.form.classList.remove("shake");
}

function showError(message) {
  elements.feedbackError.textContent = message;
  elements.form.classList.remove("shake");
  void elements.form.offsetWidth;
  elements.form.classList.add("shake");
}

function clearSelection() {
  selectedR = null;
  selectedS = null;
  clearError();
  renderFeedbackChoices();
}

function chooseValue(container, value) {
  if (container === elements.rChoices) {
    selectedR = selectedR === value ? null : value;
  } else {
    selectedS = selectedS === value ? null : value;
  }
  clearError();
  renderFeedbackChoices();
}

function renderCurrentGuess() {
  const state = game.snapshot();
  elements.stepCount.textContent = String(state.nextGuessNumber);
  elements.candidateCount.textContent = state.candidateCount.toLocaleString("en-US");
  elements.computerGuess.replaceChildren(digitTiles(state.guess));
  elements.computerGuess.setAttribute("aria-label", `Computer guess ${state.guess}`);
  elements.status.textContent =
    state.nextGuessNumber === 1
      ? "Hold your secret in mind. Score my first guess."
      : `I narrowed it to ${state.candidateCount.toLocaleString("en-US")} possible codes.`;
}

function addHistoryItem(event) {
  const item = document.createElement("li");
  item.className = "history-item";

  const number = document.createElement("span");
  number.className = "history-number";
  number.textContent = String(event.guessNumber).padStart(2, "0");

  const summary = document.createElement("div");
  summary.className = "history-summary";
  const code = document.createElement("div");
  code.className = "history-code";
  code.append(digitTiles(event.guess, "history-digit"));
  const count = document.createElement("small");
  count.textContent = `${event.candidateCountBefore.toLocaleString("en-US")} possible before`;
  summary.append(code, count);

  const feedback = document.createElement("span");
  feedback.className = "history-feedback";
  feedback.setAttribute("aria-label", `${event.r} r, ${event.s} s`);
  const r = document.createElement("strong");
  r.className = "feedback-r";
  r.textContent = `${event.r}r`;
  const s = document.createElement("strong");
  s.className = "feedback-s";
  s.textContent = `${event.s}s`;
  feedback.append(r, s);

  item.append(number, summary, feedback);
  elements.historyList.prepend(item);
  const noun = event.guessNumber === 1 ? "answer" : "answers";
  elements.historyCaption.textContent = `${event.guessNumber} feedback ${noun}`;
}

function finishGame(event) {
  elements.form.hidden = true;
  elements.resultPanel.hidden = false;
  elements.revealedSecret.replaceChildren(digitTiles(event.secret, "result-digit"));

  if (event.completion.kind === "exact") {
    elements.status.textContent = "Exact match — 4r, 4s.";
    elements.resultKicker.textContent = "Code confirmed";
    elements.resultCopy.textContent =
      `You answered 4r 4s on guess ${event.completion.successfulGuessStep}. ` +
      `Strict successful-guess total: ${event.completion.successfulGuessStep}.`;
    elements.resultPanel.dataset.state = "exact";
  } else {
    elements.status.textContent = "Only one possible code remains.";
    elements.resultKicker.textContent = "Your code must be";
    elements.resultCopy.textContent =
      `Determined after ${event.completion.determinedAfter} computer ` +
      `${event.completion.determinedAfter === 1 ? "guess" : "guesses"}. ` +
      `The final exact guess makes the strict successful-guess total ` +
      `${event.completion.successfulGuessStep}.`;
    elements.resultPanel.dataset.state = "inferred";
  }
}

function startGame() {
  game.reset();
  selectedR = null;
  selectedS = null;
  elements.form.hidden = false;
  elements.resultPanel.hidden = true;
  delete elements.resultPanel.dataset.state;
  elements.revealedSecret.replaceChildren();
  elements.resultCopy.textContent = "";
  elements.historyList.replaceChildren();
  elements.historyCaption.textContent = "No feedback yet";
  renderFeedbackChoices();
  renderCurrentGuess();
}

for (const button of elements.rChoices.querySelectorAll("button")) {
  button.addEventListener("click", () => chooseValue(elements.rChoices, Number(button.dataset.value)));
}
for (const button of elements.sChoices.querySelectorAll("button")) {
  button.addEventListener("click", () => chooseValue(elements.sChoices, Number(button.dataset.value)));
}

elements.clearFeedback.addEventListener("click", clearSelection);
elements.newGame.addEventListener("click", startGame);
elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();

  if (selectedR === null || selectedS === null) {
    showError("Choose both r and s before submitting.");
    return;
  }

  try {
    const result = game.submitFeedback(selectedR, selectedS);
    addHistoryItem(result);
    clearSelection();
    if (result.done) finishGame(result);
    else renderCurrentGuess();
  } catch (error) {
    if (error instanceof InconsistentFeedbackError || error instanceof FeedbackError) {
      showError(error.message);
      return;
    }
    throw error;
  }
});

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The game remains fully usable when offline installation is unavailable.
    });
  });
}

startGame();
