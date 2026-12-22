import Foundation

@main
enum DisplayLayerRecoveryTests {
    typealias Plan = DisplayLayerRecovery.Plan

    static func expect(_ actual: Plan, _ expected: Plan, _ label: String) {
        precondition(actual == expected, "\(label): got \(actual), expected \(expected)")
    }

    static func expect(_ actual: [String]?, _ expected: [String]?, _ label: String) {
        precondition(actual == expected, "\(label): got \(String(describing: actual)), expected \(String(describing: expected))")
    }

    static func plan(
        requiresFlush: Bool = false,
        failed: Bool = false,
        paused: Bool = false,
        hasVideo: Bool = true,
        inPictureInPicture: Bool = false
    ) -> Plan {
        DisplayLayerRecovery.plan(
            requiresFlush: requiresFlush,
            failed: failed,
            paused: paused,
            hasVideo: hasVideo,
            inPictureInPicture: inPictureInPicture
        )
    }

    static func main() {
        // The reported bug: back from the background while playing, the layer
        // drops every frame until it is flushed. The next frame mpv draws shows,
        // so no seek and no gap in the audio.
        expect(plan(requiresFlush: true), Plan(flush: true, redrawSeek: false), "playing, needs flush")
        // Paused: nothing more is drawn after a flush, so redraw the same frame.
        expect(plan(requiresFlush: true, paused: true), Plan(flush: true, redrawSeek: true), "paused, needs flush")
        // A failed layer also takes no buffers until it is flushed.
        expect(plan(failed: true), Plan(flush: true, redrawSeek: false), "playing, failed")
        expect(plan(failed: true, paused: true), Plan(flush: true, redrawSeek: true), "paused, failed")

        // A healthy layer is left alone (Control Centre, a banner, a call
        // declined): a flush there would blank a picture that is showing.
        expect(plan(), .nothing, "playing, healthy")
        expect(plan(paused: true), .nothing, "paused, healthy")

        // Picture in Picture owns the layer: unchanged.
        expect(plan(requiresFlush: true, inPictureInPicture: true), .nothing, "in PiP")
        expect(plan(failed: true, paused: true, inPictureInPicture: true), .nothing, "in PiP, paused, failed")

        // Nothing loaded: no frame to show and no position to seek to.
        expect(plan(requiresFlush: true, paused: true, hasVideo: false), .nothing, "no video")

        // The redraw seek goes to the exact position, never a keyframe near it.
        expect(DisplayLayerRecovery.redrawSeekCommand(position: 754.25),
               ["seek", "754.25", "absolute+exact"], "seek command")
        expect(DisplayLayerRecovery.redrawSeekCommand(position: 0),
               ["seek", "0.0", "absolute+exact"], "start of file")
        // An unknown position is never sent to mpv.
        expect(DisplayLayerRecovery.redrawSeekCommand(position: -1), nil, "negative position")
        expect(DisplayLayerRecovery.redrawSeekCommand(position: .nan), nil, "NaN position")
        expect(DisplayLayerRecovery.redrawSeekCommand(position: .infinity), nil, "infinite position")

        print("DisplayLayerRecoveryTests passed")
    }
}
