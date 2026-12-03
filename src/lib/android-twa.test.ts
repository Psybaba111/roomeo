import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const root = new URL("../../", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), "utf8");
const manifest = JSON.parse(read("public/manifest.webmanifest"));

test("manifest has required TWA/PWA fields", () => {
  assert.equal(manifest.name, "Roomeo");
  assert.equal(manifest.short_name, "Roomeo");
  assert.equal(manifest.id, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
});

test("manifest icons exist, are PNG, and cover 192/512 any + maskable", () => {
  const seen = new Set<string>();
  for (const icon of manifest.icons) {
    const file = new URL("public" + icon.src, root);
    assert.ok(existsSync(file), `${icon.src} missing`);
    const buf = readFileSync(file);
    assert.equal(buf.subarray(1, 4).toString(), "PNG");
    const [w, h] = icon.sizes.split("x").map(Number);
    assert.equal(buf.readUInt32BE(16), w);
    assert.equal(buf.readUInt32BE(20), h);
    seen.add(`${icon.sizes}:${icon.purpose}`);
  }
  for (const k of ["192x192:any", "512x512:any", "512x512:maskable"]) assert.ok(seen.has(k), k);
});

test("assetlinks.json targets com.athiti.roomeo with a valid SHA-256", () => {
  const links = JSON.parse(read("public/.well-known/assetlinks.json"));
  assert.equal(links.length, 1);
  assert.equal(links[0].target.namespace, "android_app");
  assert.equal(links[0].target.package_name, "com.athiti.roomeo");
  assert.ok(links[0].relation.includes("delegate_permission/common.handle_all_urls"));
  for (const fp of links[0].target.sha256_cert_fingerprints) {
    assert.match(fp, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  }
});

test("document head links the new manifest", () => {
  const rootRoute = read("src/routes/__root.tsx");
  assert.ok(rootRoute.includes('href: "/manifest.webmanifest"'));
  assert.ok(!rootRoute.includes("/__grok/manifest.webmanifest"));
});

test("Android project uses the agreed package and version", () => {
  const gradle = read("android/app/build.gradle");
  assert.ok(gradle.includes("applicationId 'com.athiti.roomeo'"));
  assert.ok(gradle.includes("versionCode 1"));
  assert.ok(gradle.includes("versionName '1.0.0'"));
  assert.ok(read("android/app/src/main/AndroidManifest.xml").includes("https://roomeo-eosin.vercel.app/"));
});

test("no keystores or signing secrets are tracked", () => {
  const files = execSync("git ls-files", { cwd: root, encoding: "utf8" }).split("\n");
  assert.deepEqual(files.filter((f) => /\.(keystore|jks)$/i.test(f) || /keystore\.properties$/.test(f)), []);
  const ignore = read(".gitignore");
  assert.ok(ignore.includes("*.keystore") && ignore.includes("*.jks"));
});
