import Foundation

// Where the iPad player shows its video: on the iPad, or full screen on a wired
// external display. Every condition must hold for the TV; any one missing keeps
// the video on the device, which is how the player behaved before.
@main
enum ExternalDisplayRouteTests {
	typealias Placement = ExternalDisplayRoute.Placement

	static func main() {
		var cases = 0
		func expect(
			_ expected: Placement,
			enabled: Bool = true,
			isPad: Bool = true,
			hasExternalScene: Bool = true,
			hasVideo: Bool = true,
			inPictureInPicture: Bool = false,
			_ label: String
		) {
			cases += 1
			let actual = ExternalDisplayRoute.placement(
				enabled: enabled,
				isPad: isPad,
				hasExternalScene: hasExternalScene,
				hasVideo: hasVideo,
				inPictureInPicture: inPictureInPicture
			)
			precondition(actual == expected, "\(label): got \(actual), expected \(expected)")
		}

		// The feature: an iPad playing a video with a TV connected.
		expect(.externalDisplay, "iPad, TV connected, video playing")

		// Each missing condition keeps the video on the device.
		expect(.device, enabled: false, "setting turned off")
		expect(.device, isPad: false, "iPhone keeps mirroring")
		expect(.device, hasExternalScene: false, "no external display")
		expect(.device, hasVideo: false, "no player on screen")
		expect(.device, inPictureInPicture: true, "picture in picture owns the layer")

		// Nothing at all: the app as it was.
		expect(
			.device, enabled: false, isPad: false, hasExternalScene: false, hasVideo: false,
			"nothing connected, nothing playing")

		print("ExternalDisplayRouteTests: \(cases) placements passed")
	}
}
