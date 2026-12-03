import { type ConfigPlugin, withInfoPlist } from "expo/config-plugins";

/**
 * Declares a scene for a wired external display (a TV on a USB-C to HDMI
 * adapter), so the iPad player can show its video full screen there instead of
 * the mirrored iPad screen. iPadOS connects that scene to the app's delegate,
 * modules/mpv-player/ios/ExternalDisplay.swift, which shows a window on it only
 * while a video plays; with no window, iPadOS mirrors as before.
 *
 * Only the external display role is added: the application role, the Expo
 * template's scene delegate and UIApplicationSupportsMultipleScenes stay as
 * prebuild wrote them.
 */
export const EXTERNAL_DISPLAY_SCENE_ROLE =
  "UIWindowSceneSessionRoleExternalDisplayNonInteractive";
/** The delegate's @objc name in ExternalDisplay.swift. */
export const EXTERNAL_DISPLAY_SCENE_DELEGATE =
  "StreamyfinExternalDisplaySceneDelegate";
export const EXTERNAL_DISPLAY_SCENE_NAME = "External Display";

type SceneConfiguration = Record<string, unknown>;

interface SceneManifest {
  UIApplicationSupportsMultipleScenes?: boolean;
  UISceneConfigurations?: Record<string, SceneConfiguration[]>;
  [key: string]: unknown;
}

/**
 * The scene manifest with the external display configuration in it, once.
 * Every other key and configuration is kept as it was.
 */
export const withExternalDisplaySceneConfiguration = (
  manifest: SceneManifest | undefined,
): SceneManifest => {
  const configurations = manifest?.UISceneConfigurations ?? {};
  const external = (configurations[EXTERNAL_DISPLAY_SCENE_ROLE] ?? []).filter(
    (entry) => entry.UISceneConfigurationName !== EXTERNAL_DISPLAY_SCENE_NAME,
  );
  return {
    UIApplicationSupportsMultipleScenes: false,
    ...manifest,
    UISceneConfigurations: {
      ...configurations,
      [EXTERNAL_DISPLAY_SCENE_ROLE]: [
        ...external,
        {
          UISceneConfigurationName: EXTERNAL_DISPLAY_SCENE_NAME,
          UISceneDelegateClassName: EXTERNAL_DISPLAY_SCENE_DELEGATE,
        },
      ],
    },
  };
};

const withExternalDisplayScene: ConfigPlugin = (config) =>
  withInfoPlist(config, (plist) => {
    plist.modResults.UIApplicationSceneManifest =
      withExternalDisplaySceneConfiguration(
        plist.modResults.UIApplicationSceneManifest as
          | SceneManifest
          | undefined,
      ) as unknown as typeof plist.modResults.UIApplicationSceneManifest;
    return plist;
  });

export default withExternalDisplayScene;
