import assert from "node:assert/strict";

import { STRATEGY } from "../strategy-data.js";
import {
  FrozenStrategyGame,
  InconsistentFeedbackError,
  buildCodes,
  feedbackCode,
  isGloballyValidFeedback,
  scoreCodes,
} from "../engine.js";

const codes = buildCodes();
assert.equal(codes.length, 5040);
assert.equal(new Set(codes).size, 5040);
assert.equal(STRATEGY.nodes.length, 1644);
assert.equal(
  STRATEGY.resultSha256,
  "0d058995f43be81013826354b1cf9f2765db7729107f3a048ddccd306312c984",
);

const distribution = new Map();
for (const secret of codes) {
  const game = new FrozenStrategyGame(STRATEGY);
  let outcome = null;
  for (let guard = 0; guard < 7 && !game.done; guard += 1) {
    const { guess } = game.snapshot();
    const { r, s } = scoreCodes(secret, guess);
    outcome = game.submitFeedback(r, s);
  }
  assert.equal(game.done, true, `Strategy did not finish for ${secret}`);
  assert.equal(game.secret, secret, `Strategy identified the wrong secret for ${secret}`);
  const step = outcome.completion.successfulGuessStep;
  distribution.set(step, (distribution.get(step) ?? 0) + 1);
}

assert.deepEqual(
  Object.fromEntries(distribution),
  { 1: 1, 2: 4, 3: 58, 4: 557, 5: 2396, 6: 1969, 7: 55 },
);

const inconsistent = new FrozenStrategyGame(STRATEGY);
const exact = inconsistent.submitFeedback(4, 4);
assert.equal(exact.secret, "0123");
assert.equal(exact.completion.successfulGuessStep, 1);

const impossibleBranch = new FrozenStrategyGame(STRATEGY);
impossibleBranch.submitFeedback(0, 0);
const node = STRATEGY.nodes[impossibleBranch.nodeIndex];
const available = new Set(node[2].filter((_value, index) => index % 2 === 0));
let missingPair = null;
for (let r = 0; r <= 4 && missingPair === null; r += 1) {
  for (let s = 0; s <= 4; s += 1) {
    if (isGloballyValidFeedback(r, s) && !available.has(feedbackCode(r, s))) {
      missingPair = { r, s };
      break;
    }
  }
}
assert.notEqual(missingPair, null);
assert.throws(
  () => impossibleBranch.submitFeedback(missingPair.r, missingPair.s),
  InconsistentFeedbackError,
);
assert.equal(impossibleBranch.guesses, 1);

console.log("Verified all 5,040 secrets through the browser strategy engine.");
console.log(`Decision nodes: ${STRATEGY.nodes.length}`);
console.log(`Successful-guess distribution: ${JSON.stringify(Object.fromEntries(distribution))}`);
console.log(`Reference SHA-256: ${STRATEGY.resultSha256}`);
