import Foundation

/// What the renderer does when the display layer reports a failure.
///
/// iOS fails the layer when it takes the app's video resources away: the app
/// leaves the screen, and on a device picture in picture too. The layer then
/// reports AVErrorOperationInterrupted with requiresFlushToResumeDecoding, and
/// shows none of the frames mpv keeps sending until it is flushed (Apple's
/// documented recovery; VLC and WebKit flush there). mpv's frames are already
/// decoded, so the next one shows right after the flush.
enum DisplayLayerRecovery: Equatable {
    case none
    case flush
    /// Interrupted while nothing shows the video: the next frame would fail the
    /// layer again. Flushed once the layer can be seen: an activation, picture in
    /// picture starting, or the player view joining a window.
    case flushWhenVisible
    /// A failure no flush clears keeps the earlier recovery: a decoder reset,
    /// within `DecoderResetBudget`, whose last reset of a run stays on software
    /// decoding (written for AV1 on an Apple TV, which has no hardware decoder
    /// for it).
    case resetDecoder

    /// `visible`: the window scene holding the layer is in the foreground and
    /// active, or picture in picture shows the video.
    static func action(failed: Bool, requiresFlush: Bool, visible: Bool) -> DisplayLayerRecovery {
        if requiresFlush { return visible ? .flush : .flushWhenVisible }
        return failed ? .resetDecoder : .none
    }

    /// Redraws of a paused frame per return to the screen. While iOS still
    /// withholds the resources a redraw fails the layer again, which asks for
    /// another flush: without a limit the two would chase each other.
    static let maxPausedRedraws = 3

    /// The mpv command that draws the frame at `position` again, or nil when the
    /// position is not usable.
    static func redrawSeekCommand(position: Double) -> [String]? {
        guard position.isFinite, position >= 0 else { return nil }
        return ["seek", String(position), "absolute+exact"]
    }
}
