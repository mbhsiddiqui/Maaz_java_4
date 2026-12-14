import test from "node:test";
import assert from "node:assert/strict";
import { normalize, musicGain, effectGain, readPreferences, savePreferences } from "../src/settings/preferences.ts";

test("absent, malformed and null settings use safe defaults", () => {
  const defaults = normalize(null, false);
  for (const raw of ["{", "null", "[]", "42"]) assert.deepEqual(normalize(raw, false), defaults);
});

test("invalid values are normalized individually", () => {
  assert.deepEqual(normalize(JSON.stringify({
    master: 109.7, effects: -7, music: 12.51, quality: "Ultra", muted: "false", reduced: 1,
  }), false), { master: 100, music: 13, effects: 0, quality: "High", muted: false, reduced: false });
});

test("system reduction overrides persisted false", () => {
  assert.equal(normalize('{"reduced":false}', true).reduced, true);
});

test("test output follows master and effects independently of music", () => {
  const preferences = normalize('{"master":50,"effects":80,"music":0}', false);
  assert.equal(effectGain(preferences), 0.4);
  assert.equal(effectGain({ ...preferences, muted: true }), 0);
});

test("unavailable storage does not break reads or writes", () => {
  const prefs = readPreferences();
  assert.deepEqual(prefs, normalize(null, false));
  assert.equal(savePreferences(prefs), false);
});

test("music and effects scale independently under master and mute", () => {
  const settings = normalize('{"master":50,"music":80,"effects":20}', false);
  assert.equal(musicGain(settings), .4);
  assert.equal(effectGain(settings), .1);
  assert.equal(musicGain({ ...settings, effects: 0 }), .4);
  assert.equal(effectGain({ ...settings, music: 0 }), .1);
  assert.equal(musicGain({ ...settings, muted: true }), 0);
  assert.equal(effectGain({ ...settings, muted: true }), 0);
});
