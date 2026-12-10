# expo-dev-launcher Does Not Compile on Xcode 27.0 Without Our Patch

**Date**: 2026-12-10
**Category**: build-and-tooling
**Key files**: `patches/expo-dev-launcher@58.0.20.patch`, `patches/expo-dev-launcher.test.ts`, `node_modules/expo-dev-launcher/ios/SwiftUI/Navigation/DevLauncherToolbar.swift`

## Detail

`expo-dev-launcher` 58.0.20 (58.0.21 and 58.1.0 too) calls the toolbar's `axisBehavior(.verticalPreferred)` behind `#if os(iOS) && compiler(>=6.4)` and `#available(iOS 27.1, *)`. Xcode 27.0 has the Swift 6.4 compiler but only the iOS 27.0 SDK, and `axisBehavior` is in the iOS 27.1 SDK, so `xcodebuild` fails with `cannot find 'axisBehavior' in scope` (seen in a Debug simulator build). Every other target compiles. Expo's CI builds on a later Xcode, so upstream does not see it. The mac-sandbox VM image has Xcode 27.0 (27A266a).

`#available` is a run time check: it does not keep a symbol the SDK lacks out of the compile. Only `#if` does, and Swift has no `#if` for an SDK version, so the compiler version was a proxy that breaks when one compiler ships with two SDKs.

The patch makes `verticalBarPreferred()` return the item unchanged, so the dev launcher's account button keeps the default toolbar. Drop it once a release guards the call some other way: the spec in `patches/` must fail against that version, and the build must pass on Xcode 27.0.
