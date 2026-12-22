import Foundation

/// Decides whether the iPad player shows its video full screen on a wired
/// external display (a TV on a USB-C to HDMI adapter), independent of UIKit.
///
/// iPadOS mirrors the iPad's screen on such a display unless the app draws its
/// own content there. The app declares an external display scene
/// (`plugins/withExternalDisplayScene.ts`), and while this decides yes the
/// player moves its display layer into a window on that scene. While it decides
/// no, that scene has no visible window and iPadOS mirrors as before.
enum ExternalDisplayRoute {
    /// What the iPad's player shows where the video was.
    enum Placement: Equatable {
        /// The video plays on the iPad, as it always did.
        case device
        /// The video plays on the external display; the iPad shows the
        /// controls over a "Playing on TV" placeholder.
        case externalDisplay
    }

    /// - Parameters:
    ///   - enabled: the "Show video full screen on external display" setting.
    ///   - isPad: whether the device is an iPad. iPhone keeps mirroring.
    ///   - hasExternalScene: whether iPadOS connected an external display scene
    ///     to the app. With Stage Manager's extended display it connects an
    ///     application scene instead, where the app's own window already is.
    ///   - hasVideo: whether a player with a video layer is on screen.
    ///   - inPictureInPicture: whether Picture in Picture shows the layer. PiP
    ///     owns the layer then, and moving it would break PiP.
    static func placement(
        enabled: Bool,
        isPad: Bool,
        hasExternalScene: Bool,
        hasVideo: Bool,
        inPictureInPicture: Bool
    ) -> Placement {
        guard enabled, isPad, hasExternalScene, hasVideo, !inPictureInPicture else {
            return .device
        }
        return .externalDisplay
    }
}
