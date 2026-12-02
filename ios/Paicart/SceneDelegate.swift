import UIKit
import React

// iOS 27 SDK requires UIScene lifecycle adoption: an app without a scene
// delegate is terminated at launch. The React Native factory is still created
// in AppDelegate; the scene only owns the window it renders into.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard
      let windowScene = scene as? UIWindowScene,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate,
      let factory = appDelegate.reactNativeFactory
    else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window

    // A cold start from a link arrives here rather than in launchOptions.
    var launchOptions: [UIApplication.LaunchOptionsKey: Any] = [:]
    if let url = connectionOptions.urlContexts.first?.url {
      launchOptions[.url] = url
    }
#if SCREENSHOTS
    // App Store screenshot builds only (built with -DSCREENSHOTS; never part of
    // a shipping archive): start on the screen named by an environment
    // variable, so `simctl launch` can open any route without iOS's
    // "Open in Paicart?" prompt.
    if launchOptions[.url] == nil,
       let raw = ProcessInfo.processInfo.environment["PAICART_START_URL"],
       let url = URL(string: raw) {
      launchOptions[.url] = url
    }
#endif

    factory.startReactNative(
      withModuleName: "Paicart",
      in: window,
      launchOptions: launchOptions
    )
  }

  // Links opened while the app is running (paicart://…) go to React Native's
  // Linking module.
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let context = URLContexts.first else { return }
    RCTLinkingManager.application(
      UIApplication.shared,
      open: context.url,
      options: [:]
    )
  }
}
