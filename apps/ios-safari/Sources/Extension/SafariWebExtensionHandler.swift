import Foundation
import SafariServices
import PassportCore

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private let router = NativeMessageRouter()

    func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let message: [String: Any]

        if #available(iOS 15.0, macOS 11.0, *) {
            message = (request?.userInfo?[SFExtensionMessageKey] as? [String: Any]) ?? [:]
        } else {
            message = (request?.userInfo?["message"] as? [String: Any]) ?? [:]
        }

        let reply = router.handle(rawMessage: message)
        let response = NSExtensionItem()
        if #available(iOS 15.0, macOS 11.0, *) {
            response.userInfo = [SFExtensionMessageKey: reply]
        } else {
            response.userInfo = ["message": reply]
        }

        context.completeRequest(returningItems: [response], completionHandler: nil)
    }
}
