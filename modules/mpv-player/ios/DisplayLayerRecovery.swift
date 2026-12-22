import Foundation

/// Decides how the iOS player gets its picture back when the app returns to the
/// foreground, independent of mpv and AVFoundation.
///
/// When the app goes to the background, iOS stops the display layer's decoder and
/// sets `requiresFlushToResumeDecoding`. From then on the layer drops every sample
/// buffer it is given, without an error, until someone calls `flush`. mpv's
/// avfoundation video output flushes the layer only on a seek (`VOCTRL_RESET`), so
/// audio plays on over a black picture until the user seeks. A layer whose status
/// is `failed` also needs a flush before it takes buffers again.
///
/// After the flush, a playing file shows the next frame mpv draws. A paused one
/// draws nothing more, so it gets an exact seek to the position it is at: mpv
/// decodes that same frame again and shows it, with no jump in position.
enum DisplayLayerRecovery {
    struct Plan: Equatable {
        /// Whether to flush the display layer.
        var flush: Bool
        /// Whether to seek exactly to the current position, so a paused player
        /// shows its frame again.
        var redrawSeek: Bool

        static let nothing = Plan(flush: false, redrawSeek: false)
    }

    /// What to do as the app becomes active.
    ///
    /// - Parameters:
    ///   - requiresFlush: the layer's `requiresFlushToResumeDecoding`.
    ///   - failed: whether the layer's status is `failed`.
    ///   - paused: whether mpv is paused.
    ///   - hasVideo: whether a file is loaded and mpv is running, so there is a
    ///     frame to show and a position to seek to.
    ///   - inPictureInPicture: whether Picture in Picture is showing the layer.
    ///     PiP owns the layer then, and its own recovery is left as it is.
    static func plan(
        requiresFlush: Bool,
        failed: Bool,
        paused: Bool,
        hasVideo: Bool,
        inPictureInPicture: Bool
    ) -> Plan {
        guard hasVideo, !inPictureInPicture else { return .nothing }
        // A healthy layer is left alone: becoming active also follows Control
        // Centre and notification banners, which do not stop the decoder.
        guard requiresFlush || failed else { return .nothing }
        return Plan(flush: true, redrawSeek: paused)
    }

    /// The mpv command that redraws the frame at `position`, or nil when the
    /// position is not usable.
    static func redrawSeekCommand(position: Double) -> [String]? {
        guard position.isFinite, position >= 0 else { return nil }
        return ["seek", String(position), "absolute+exact"]
    }
}
