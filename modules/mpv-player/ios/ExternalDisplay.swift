import AVFoundation
import UIKit

/// The app's own window scenes, never the external display's.
///
/// Once the app declares an external display scene, a connected TV is a
/// connected scene of the app, and can be the first foreground one.
/// `SceneGeometry` called without a view takes the first foreground scene, so a
/// lookup that has no view to start from comes here instead.
enum ApplicationScenes {
	static func windowScene() -> UIWindowScene? {
		let scenes = UIApplication.shared.connectedScenes
			.compactMap { $0 as? UIWindowScene }
			.filter { $0.session.role == .windowApplication }
		return scenes.first { $0.activationState == .foregroundActive }
			?? scenes.first { $0.activationState == .foregroundInactive }
			?? scenes.first
	}

	static func keyWindow() -> UIWindow? {
		guard let scene = windowScene() else { return nil }
		return scene.windows.first { $0.isKeyWindow } ?? scene.windows.first
	}
}

#if os(iOS)

/// Receives the scene iPadOS connects for a wired external display. Info.plist
/// names it by its Objective-C name (`withExternalDisplayScene.ts`). It shows
/// nothing itself: with no visible window on the scene, iPadOS mirrors the
/// iPad's screen, as it did before the app declared the scene.
@objc(StreamyfinExternalDisplaySceneDelegate)
final class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
	func scene(
		_ scene: UIScene,
		willConnectTo session: UISceneSession,
		options connectionOptions: UIScene.ConnectionOptions
	) {
		guard let windowScene = scene as? UIWindowScene else { return }
		ExternalDisplayCoordinator.shared.sceneDidConnect(windowScene)
	}

	func sceneDidDisconnect(_ scene: UIScene) {
		guard let windowScene = scene as? UIWindowScene else { return }
		ExternalDisplayCoordinator.shared.sceneDidDisconnect(windowScene)
	}
}

/// A player that can lend its video layer to the external display.
protocol ExternalDisplayVideoHost: AnyObject {
	var externalDisplayVideoLayer: AVSampleBufferDisplayLayer? { get }
	var externalDisplayInPictureInPicture: Bool { get }
	/// The layer moved. On `.device` the host puts the layer back into its own
	/// tree; on `.externalDisplay` it shows its placeholder instead.
	func externalDisplayPlacementDidChange(_ placement: ExternalDisplayRoute.Placement)
	/// The layer was laid out on the external display, so the host can fit
	/// its subtitles to the new size.
	func externalDisplayDidLayOutVideo()
}

/// Moves the playing video between the iPad and the external display. Main
/// thread only, like the scenes and windows it handles.
final class ExternalDisplayCoordinator {
	static let shared = ExternalDisplayCoordinator()

	private var scene: UIWindowScene?
	private var window: UIWindow?
	private weak var host: ExternalDisplayVideoHost?
	private var hostEnabled = false
	private(set) var placement: ExternalDisplayRoute.Placement = .device

	private init() {}

	func sceneDidConnect(_ scene: UIWindowScene) {
		self.scene = scene
		reconcile()
	}

	func sceneDidDisconnect(_ scene: UIWindowScene) {
		guard scene === self.scene else { return }
		self.scene = nil
		reconcile()
	}

	/// The host on screen now. `enabled` is the user's setting.
	func attach(_ host: ExternalDisplayVideoHost, enabled: Bool) {
		if let current = self.host, current !== host {
			detach(current)
		}
		self.host = host
		hostEnabled = enabled
		reconcile()
	}

	/// The host is leaving the screen: its layer goes back to it first.
	func detach(_ host: ExternalDisplayVideoHost) {
		guard self.host === host else { return }
		hostEnabled = false
		reconcile()
		self.host = nil
	}

	/// Decide again, after something the decision reads has changed.
	func reconcile() {
		let wanted = ExternalDisplayRoute.placement(
			enabled: hostEnabled,
			isPad: UIDevice.current.userInterfaceIdiom == .pad,
			hasExternalScene: scene != nil,
			hasVideo: host?.externalDisplayVideoLayer != nil,
			inPictureInPicture: host?.externalDisplayInPictureInPicture ?? false
		)
		guard wanted != placement else { return }
		switch wanted {
		case .externalDisplay:
			// The decision above already checked all three.
			guard let scene, let host, let layer = host.externalDisplayVideoLayer else { return }
			placement = wanted
			showWindow(on: scene, with: layer)
			host.externalDisplayPlacementDidChange(.externalDisplay)
		case .device:
			placement = wanted
			// The host takes the layer back before the window goes, so the
			// layer is never out of a tree while mpv draws into it.
			host?.externalDisplayPlacementDidChange(.device)
			window?.isHidden = true
			window = nil
			Logger.shared.log("External display: video back on the device", type: "Info")
		}
	}

	private func showWindow(on scene: UIWindowScene, with layer: AVSampleBufferDisplayLayer) {
		// The TV's own best mode, its native resolution and refresh rate,
		// rather than one picked to match the iPad's mirror.
		let screen = scene.screen
		if let preferred = screen.preferredMode, screen.currentMode != preferred {
			screen.currentMode = preferred
		}
		let controller = ExternalVideoViewController(videoLayer: layer)
		controller.onLayout = { [weak self] in
			self?.host?.externalDisplayDidLayOutVideo()
		}
		let window = UIWindow(windowScene: scene)
		window.backgroundColor = .black
		window.rootViewController = controller
		window.isHidden = false
		self.window = window
		Logger.shared.log(
			"External display: video on the external display (\(Int(screen.bounds.width))x\(Int(screen.bounds.height)))",
			type: "Info")
	}
}

/// What the iPad shows where the video was while it plays on the TV. The
/// player's controls stay over it.
final class ExternalDisplayPlaceholderView: UIView {
	private let label = UILabel()

	override init(frame: CGRect) {
		super.init(frame: frame)
		backgroundColor = .black
		isUserInteractionEnabled = false

		let icon = UIImageView(image: UIImage(systemName: "tv"))
		icon.tintColor = UIColor(white: 1, alpha: 0.6)
		icon.contentMode = .scaleAspectFit
		icon.preferredSymbolConfiguration = UIImage.SymbolConfiguration(pointSize: 56, weight: .regular)

		label.textColor = UIColor(white: 1, alpha: 0.8)
		label.font = UIFont.preferredFont(forTextStyle: .title3)
		label.adjustsFontForContentSizeCategory = true
		label.textAlignment = .center
		label.numberOfLines = 0

		let stack = UIStackView(arrangedSubviews: [icon, label])
		stack.axis = .vertical
		stack.alignment = .center
		stack.spacing = 12
		stack.translatesAutoresizingMaskIntoConstraints = false
		addSubview(stack)
		NSLayoutConstraint.activate([
			stack.centerXAnchor.constraint(equalTo: centerXAnchor),
			stack.centerYAnchor.constraint(equalTo: centerYAnchor),
			stack.leadingAnchor.constraint(greaterThanOrEqualTo: leadingAnchor, constant: 24),
			stack.trailingAnchor.constraint(lessThanOrEqualTo: trailingAnchor, constant: -24),
		])
		isAccessibilityElement = true
		accessibilityTraits = .staticText
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) {
		fatalError("init(coder:) is not supported")
	}

	var text: String {
		get { label.text ?? "" }
		set {
			label.text = newValue
			accessibilityLabel = newValue
		}
	}
}

/// Full screen and black behind the video. The layer keeps its gravity, so a
/// fitted video is letterboxed to the TV's shape.
private final class ExternalVideoViewController: UIViewController {
	private let videoLayer: AVSampleBufferDisplayLayer
	var onLayout: (() -> Void)?

	init(videoLayer: AVSampleBufferDisplayLayer) {
		self.videoLayer = videoLayer
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) {
		fatalError("init(coder:) is not supported")
	}

	override func viewDidLoad() {
		super.viewDidLoad()
		view.backgroundColor = .black
		view.layer.addSublayer(videoLayer)
	}

	override func viewDidLayoutSubviews() {
		super.viewDidLayoutSubviews()
		CATransaction.begin()
		CATransaction.setDisableActions(true)
		videoLayer.frame = view.bounds
		videoLayer.contentsScale = view.traitCollection.displayScale
		CATransaction.commit()
		onLayout?()
	}
}

#endif
