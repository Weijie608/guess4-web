export const DIGITS = "0123456789";
export const LENGTH = 4;
export const WIN_FEEDBACK = 24;

export class FeedbackError extends Error {}
export class InconsistentFeedbackError extends Error {}
export class StrategyDataError extends Error {}

export function buildCodes() {
  const codes = [];
  for (let a = 0; a < 10; a += 1) {
    for (let b = 0; b < 10; b += 1) {
      if (b === a) continue;
      for (let c = 0; c < 10; c += 1) {
        if (c === a || c === b) continue;
        for (let d = 0; d < 10; d += 1) {
          if (d === a || d === b || d === c) continue;
          codes.push(`${a}${b}${c}${d}`);
        }
      }
    }
  }
  return codes;
}

export function feedbackCode(r, s) {
  return r * 5 + s;
}

export function isGloballyValidFeedback(r, s) {
  return (
    Number.isInteger(r) &&
    Number.isInteger(s) &&
    r >= 0 &&
    r <= LENGTH &&
    s >= 0 &&
    s <= LENGTH &&
    r <= s &&
    !(r === 3 && s === 4) &&
    (r !== 4 || s === 4)
  );
}

export function scoreCodes(secret, guess) {
  let r = 0;
  let s = 0;
  for (let index = 0; index < LENGTH; index += 1) {
    if (secret[index] === guess[index]) r += 1;
    if (secret.includes(guess[index])) s += 1;
  }
  return { r, s };
}

function targetForFeedback(node, code) {
  const transitions = node[2];
  for (let index = 0; index < transitions.length; index += 2) {
    if (transitions[index] === code) return transitions[index + 1];
  }
  return null;
}

export class FrozenStrategyGame {
  constructor(strategy) {
    if (
      strategy?.schema !== 1 ||
      strategy?.policy !== "candidate_d4_targeted_best55" ||
      strategy?.codeLength !== LENGTH ||
      strategy?.codeCount !== 5040 ||
      !Array.isArray(strategy?.nodes) ||
      !Number.isInteger(strategy?.root)
    ) {
      throw new StrategyDataError("The frozen strategy data is incompatible.");
    }
    this.strategy = strategy;
    this.codes = buildCodes();
    this.reset();
  }

  reset() {
    this.nodeIndex = this.strategy.root;
    this.guesses = 0;
    this.done = false;
    this.secret = null;
    this.completion = null;
    return this.snapshot();
  }

  snapshot() {
    const node = this.strategy.nodes[this.nodeIndex];
    if (!node) throw new StrategyDataError(`Missing strategy node ${this.nodeIndex}.`);
    return {
      done: this.done,
      guesses: this.guesses,
      nextGuessNumber: this.guesses + 1,
      guessId: node[0],
      guess: this.codes[node[0]],
      candidateCount: node[1],
      secret: this.secret,
      completion: this.completion,
    };
  }

  submitFeedback(r, s) {
    if (this.done) throw new FeedbackError("The game is already complete.");
    if (!isGloballyValidFeedback(r, s)) {
      throw new FeedbackError("That r/s pair is not possible for a four-digit code.");
    }

    const before = this.snapshot();
    const code = feedbackCode(r, s);
    const node = this.strategy.nodes[this.nodeIndex];
    const target = targetForFeedback(node, code);
    if (target === null) {
      throw new InconsistentFeedbackError(
        "That answer conflicts with your earlier feedback. Check your secret and try again.",
      );
    }

    this.guesses += 1;
    const event = {
      guessNumber: this.guesses,
      guessId: before.guessId,
      guess: before.guess,
      candidateCountBefore: before.candidateCount,
      r,
      s,
      done: false,
    };

    if (code === WIN_FEEDBACK) {
      const expectedTarget = -(before.guessId + 1);
      if (target !== expectedTarget) {
        throw new StrategyDataError("The winning transition is damaged.");
      }
      this.done = true;
      this.secret = before.guess;
      this.completion = {
        kind: "exact",
        determinedAfter: this.guesses,
        successfulGuessStep: this.guesses,
      };
      event.done = true;
      event.secret = this.secret;
      event.completion = this.completion;
      return event;
    }

    if (target < 0) {
      const secretId = -target - 1;
      const secret = this.codes[secretId];
      if (!secret) throw new StrategyDataError(`Invalid singleton target ${target}.`);
      this.done = true;
      this.secret = secret;
      this.completion = {
        kind: "inferred",
        determinedAfter: this.guesses,
        successfulGuessStep: this.guesses + 1,
      };
      event.done = true;
      event.secret = this.secret;
      event.completion = this.completion;
      return event;
    }

    if (!this.strategy.nodes[target]) {
      throw new StrategyDataError(`Missing child strategy node ${target}.`);
    }
    this.nodeIndex = target;
    event.next = this.snapshot();
    return event;
  }
}
