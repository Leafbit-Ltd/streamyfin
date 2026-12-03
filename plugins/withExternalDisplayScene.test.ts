import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  EXTERNAL_DISPLAY_SCENE_DELEGATE,
  EXTERNAL_DISPLAY_SCENE_ROLE,
  withExternalDisplaySceneConfiguration,
} from "./withExternalDisplayScene";

// expo/config-plugins pulls in the xcode package, which Jest cannot parse;
// only the pure helper is under test here, the mod runs at prebuild.
jest.mock("expo/config-plugins", () => ({
  withInfoPlist: (config: unknown) => config,
}));

// The manifest the Expo SDK 58 template writes: the application role only.
const templateManifest = () => ({
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      {
        UISceneConfigurationName: "Default Configuration",
        UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate",
      },
    ],
  },
});

const externalEntry = {
  UISceneConfigurationName: "External Display",
  UISceneDelegateClassName: "StreamyfinExternalDisplaySceneDelegate",
};

test("adds the external display role and keeps the application role", () => {
  expect(withExternalDisplaySceneConfiguration(templateManifest())).toEqual({
    UIApplicationSupportsMultipleScenes: false,
    UISceneConfigurations: {
      ...templateManifest().UISceneConfigurations,
      UIWindowSceneSessionRoleExternalDisplayNonInteractive: [externalEntry],
    },
  });
});

test("adds it once when prebuild runs the plugin again", () => {
  const once = withExternalDisplaySceneConfiguration(templateManifest());
  expect(withExternalDisplaySceneConfiguration(once)).toEqual(once);
});

test("keeps a multiple scenes setting it did not write", () => {
  const manifest = {
    ...templateManifest(),
    UIApplicationSupportsMultipleScenes: true,
  };
  expect(
    withExternalDisplaySceneConfiguration(manifest)
      .UIApplicationSupportsMultipleScenes,
  ).toBe(true);
});

test("writes a whole manifest when there is none", () => {
  expect(withExternalDisplaySceneConfiguration(undefined)).toEqual({
    UIApplicationSupportsMultipleScenes: false,
    UISceneConfigurations: {
      UIWindowSceneSessionRoleExternalDisplayNonInteractive: [externalEntry],
    },
  });
});

// Info.plist names the delegate by its Objective-C name. A rename on either
// side leaves iPadOS with a class it cannot find, and the TV mirrors again
// with no error anywhere.
test("names the delegate class the native module declares", () => {
  const swift = readFileSync(
    join(__dirname, "../modules/mpv-player/ios/ExternalDisplay.swift"),
    "utf8",
  );
  expect(swift).toContain(`@objc(${EXTERNAL_DISPLAY_SCENE_DELEGATE})`);
  expect(EXTERNAL_DISPLAY_SCENE_ROLE).toBe(
    "UIWindowSceneSessionRoleExternalDisplayNonInteractive",
  );
});
