// Mud Home meals (Rohith, 14 Dec 2026 7:50 PM IST): 3 meals a day are included in every bed price.
// The retired "Meals optional (+₹3,500)" wording and the "Ghar ka khana" chip must not come back anywhere in the app code.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mealsInfo, mealsLabel, THREE_MEALS_LABEL } from "./meals.ts";
import { VIBES } from "./vibes.ts";

const SRC = fileURLToPath(new URL("../../", import.meta.url));
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(tsx?|json)$/.test(f) && !/\.test\.ts$/.test(f) && !f.endsWith("routeTree.gen.ts") ? [p] : [];
  });
}

test("the Mud Home label is exactly '3 meals included'", () => {
  assert.equal(THREE_MEALS_LABEL, "3 meals included");
  assert.equal(mealsLabel(mealsInfo({ food: true, mudHome: true })), "3 meals included");
  assert.ok((VIBES as readonly string[]).includes("3 meals included"));
  assert.ok(!(VIBES as readonly string[]).includes("Ghar ka khana"));
});

test("no 'Meals optional', '+₹3,500', optional meals or 'Ghar ka khana' text is left in the app code", () => {
  const bad = /meals? optional|optional meals|food is optional|\+₹\s?3,500|ghar ka khana/i;
  const hits = files(SRC).filter((f) => bad.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits, []);
});
