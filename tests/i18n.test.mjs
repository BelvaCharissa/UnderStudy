import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { interfaceTexts } from "./keys.mjs";

const texts = interfaceTexts();
const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();

for (const language of ["id", "hi"]) {
  const dictionary = JSON.parse(fs.readFileSync(`src/lib/i18n/${language}.json`, "utf8"));

  test(`${language}: every interface text is translated`, () => {
    assert.deepEqual(texts.filter((x) => !dictionary[x]), []);
  });

  test(`${language}: translations keep the same placeholders`, () => {
    assert.deepEqual(Object.entries(dictionary).filter(([en, other]) => holes(en) !== holes(other)).map(([en]) => en), []);
  });
}
