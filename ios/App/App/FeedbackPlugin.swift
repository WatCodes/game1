import Foundation
import Capacitor
import StoreKit
import UIKit

/// Haptics and the App Store rating prompt, written in-app rather than taken
/// from npm for the same reason as GameCenterPlugin: one small file, no new
/// dependency. The JS side is src/ui/feedback.ts (haptics) and
/// src/platform/review.ts (rating prompt).
///
/// Every method resolves even when it does nothing: haptics are decoration,
/// and Apple decides on its own whether a review request actually shows.
@objc(FeedbackPlugin)
public class FeedbackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FeedbackPlugin"
    public let jsName = "Feedback"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "impact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notification", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "selection", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]

    @objc func impact(_ call: CAPPluginCall) {
        let style: UIImpactFeedbackGenerator.FeedbackStyle
        switch call.getString("style") ?? "light" {
        case "medium": style = .medium
        case "heavy": style = .heavy
        case "soft": style = .soft
        case "rigid": style = .rigid
        default: style = .light
        }
        DispatchQueue.main.async {
            UIImpactFeedbackGenerator(style: style).impactOccurred()
            call.resolve()
        }
    }

    @objc func notification(_ call: CAPPluginCall) {
        let type: UINotificationFeedbackGenerator.FeedbackType
        switch call.getString("type") ?? "success" {
        case "warning": type = .warning
        case "error": type = .error
        default: type = .success
        }
        DispatchQueue.main.async {
            UINotificationFeedbackGenerator().notificationOccurred(type)
            call.resolve()
        }
    }

    @objc func selection(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UISelectionFeedbackGenerator().selectionChanged()
            call.resolve()
        }
    }

    /// Asks StoreKit to show the rating sheet. Apple shows it at most three
    /// times a year per person and never in TestFlight, so resolving only
    /// means the request was made.
    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                SKStoreReviewController.requestReview(in: scene)
            }
            call.resolve()
        }
    }
}
