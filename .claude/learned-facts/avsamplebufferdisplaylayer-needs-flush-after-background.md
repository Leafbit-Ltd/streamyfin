# The Display Layer Drops Every Frame After the App Returns, Until It Is Flushed

**Date**: 2026-11-30
**Category**: native-modules
**Key files**: `modules/mpv-player/ios/DisplayLayerRecovery.swift`,
`MPVLayerRenderer.swift` (`recoverDisplayLayerAfterForeground`),
`PlayerEngine.swift` (`handleDidBecomeActive`)

## Detail

When the app goes to the background (Home, another app, the screen locked; on
Apple TV, the TV/Home button), iOS and tvOS stop the `AVSampleBufferDisplayLayer`'s decoder and sets
`requiresFlushToResumeDecoding`. The status does not have to become `failed`. From
then on the layer drops every sample buffer it is given, with no error, until
someone calls `flush`.

MPVKit's `vo_avfoundation` (`0004-avfoundation-video-output.patch`) enqueues in
`draw_frame` without checking either property, and flushes only on
`VOCTRL_RESET`, which mpv sends on a seek. So mpv plays on, the audio is heard,
and the picture stays black until the user seeks. The KVO observer on
`status == .failed` does not see this case.

Fix: as the app becomes active, outside PiP, flush the layer if it needs it. A
playing file then shows the next frame mpv draws. A paused one draws nothing more,
so it gets an exact seek to mpv's own `time-pos`, which shows the same frame again.
tvOS pauses on the way out (`handleDidEnterBackground`), so it always takes the
paused path. The layer flags are read on main; the decision reads the load state,
which only the mpv queue may touch, so it is made there.

The simulator (Xcode 27.0, iOS 27.0) never sets the flag: a build without the fix
shows the picture on return there too. Check this on a device.

## Symptom pattern

Back in the app the player is black; play resumes the audio with no picture; a
skip back or forward brings the picture back. Every time, with no wait needed.
