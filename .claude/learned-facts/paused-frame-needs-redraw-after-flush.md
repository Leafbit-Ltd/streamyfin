# A Paused Frame Needs a Redraw After the Flush

**Date**: 2026-12-27
**Category**: native-modules
**Key files**: `modules/mpv-player/ios/MPVLayerRenderer.swift`, `modules/mpv-player/ios/DisplayLayerRecovery.swift`, `tests/native/DisplayLayerRecoveryTests.swift`

## Detail

See `display-layer-interrupted-needs-flush` for why the display layer is flushed when the app comes back. A playing file shows its next frame right after that flush. A paused one sends no frame, so the player stays black until play. After the flush, `redrawPausedFrame` seeks exactly to mpv's own `time-pos`: mpv decodes the same frame again and shows it, with no jump in position.

If iOS still withholds the resources, the redrawn frame fails the layer again and it asks for another flush. The redraws are therefore limited per return to the screen (`maxPausedRedraws`). Picture in picture is left alone.

Read in code, not yet confirmed on a device (Leafbit-Ltd/paperclip#163). Upstream's open streamyfin/streamyfin#2701 solves the same case by switching the video track off and on; drop this redraw if that lands.
