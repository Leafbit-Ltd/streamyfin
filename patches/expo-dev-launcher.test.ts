import { readFileSync } from "node:fs";
import path from "node:path";

// Pins patches/expo-dev-launcher@58.0.20.patch. expo-dev-launcher 58.0.20 (up
// to 58.1.0 at least) calls the toolbar's axisBehavior behind
// `#if os(iOS) && compiler(>=6.4)`. Xcode 27.0 has the Swift 6.4 compiler but
// the iOS 27.0 SDK, and axisBehavior arrives with the iOS 27.1 SDK, so every
// iOS build on Xcode 27.0 failed with "cannot find 'axisBehavior' in scope"
// (Leafbit-Ltd/paperclip#200). The patch keeps the default toolbar, which
// only changes the dev launcher of a Debug build.
//
// Drop the patch once a release guards the call by the SDK, not the compiler:
// this spec then fails, and the person bumping reads the new guard.

const root = path.dirname(require.resolve("expo-dev-launcher/package.json"));
const toolbar = readFileSync(
  path.join(root, "ios/SwiftUI/Navigation/DevLauncherToolbar.swift"),
  "utf8",
);
const code = toolbar
  .split("\n")
  .filter((line) => !line.trim().startsWith("//"))
  .join("\n");

describe("expo-dev-launcher toolbar", () => {
  it("does not call the iOS 27.1 SDK's axisBehavior", () => {
    expect(code).not.toMatch(/axisBehavior\s*\(/);
  });

  it("still gives the account button its toolbar modifier", () => {
    // The patch keeps verticalBarPreferred() and returns the item unchanged,
    // so the call site in devLauncherToolbar() still compiles.
    expect(code).toMatch(/func verticalBarPreferred\(\)[^{]*\{\s*self\s*\}/);
    expect(code).toContain(".verticalBarPreferred()");
  });
});
