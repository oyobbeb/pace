import AppKit
import Foundation
import WebKit

private final class RejectRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession, task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest
    ) async -> URLRequest? {
        nil
    }
}

@MainActor
private final class WorkspacePage: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    let index: URL
    private let backend = URL(string: "http://127.0.0.1:8080/api/handoff")!
    private let session: URLSession

    init(index: URL) {
        self.index = index.resolvingSymlinksInPath().standardizedFileURL
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.urlCredentialStorage = nil
        config.httpCookieStorage = nil
        config.connectionProxyDictionary = [:]
        config.timeoutIntervalForRequest = 15
        session = URLSession(configuration: config, delegate: RejectRedirects(), delegateQueue: nil)
    }

    private func isWorkspacePage(_ url: URL?) -> Bool {
        guard let url, url.isFileURL, url.host == nil || url.host == "" || url.host == "localhost" else {
            return false
        }
        return url.resolvingSymlinksInPath().standardizedFileURL.path == index.path
    }

    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
        guard action.targetFrame?.isMainFrame == true, isWorkspacePage(action.request.url) else {
            return .cancel
        }
        return .allow
    }

    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
        replyHandler: @escaping @MainActor (Any?, String?) -> Void
    ) {
        guard message.frameInfo.isMainFrame, isWorkspacePage(message.frameInfo.request.url),
              let envelope = message.body as? [String: Any],
              let operation = envelope["operation"] as? String else {
            replyHandler(nil, "PACE 화면에서 호출한 요청만 처리할 수 있어요.")
            return
        }
        let request: URLRequest
        switch operation {
        case "snapshot":
            request = URLRequest(url: backend)
        case "createTask", "reassignTask", "sendMessage", "setLeave":
            guard let payload = envelope["payload"] as? [String: Any],
                  JSONSerialization.isValidJSONObject(payload),
                  let data = try? JSONSerialization.data(withJSONObject: payload) else {
                replyHandler(nil, "요청 내용을 읽을 수 없어요.")
                return
            }
            var post = URLRequest(url: backend.appendingPathComponent(operation))
            post.httpMethod = "POST"
            post.setValue("application/json", forHTTPHeaderField: "Content-Type")
            post.httpBody = data
            request = post
        default:
            replyHandler(nil, "지원하지 않는 작업이에요.")
            return
        }

        Task {
            do {
                let (data, response) = try await session.data(for: request)
                guard let http = response as? HTTPURLResponse, http.mimeType == "application/json",
                      let body = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                    replyHandler(nil, "로컬 PACE 서버의 응답을 읽을 수 없어요.")
                    return
                }
                replyHandler(["status": http.statusCode, "body": body], nil)
            } catch {
                replyHandler(nil, "로컬 PACE 서버에 연결할 수 없어요. 서버가 실행 중인지 확인해 주세요.")
            }
        }
    }
}

@MainActor
private final class AppDelegate: NSObject, NSApplicationDelegate {
    private var window: NSWindow?
    private var webView: WKWebView?

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenus()
        guard let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else {
            let alert = NSAlert()
            alert.messageText = "PACE 화면을 찾을 수 없어요."
            alert.informativeText = "앱 번들의 Resources/web/index.html 파일을 확인해 주세요."
            alert.runModal()
            NSApp.terminate(nil)
            return
        }

        let page = WorkspacePage(index: index)
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.userContentController.addUserScript(WKUserScript(
            source: "document.documentElement.dataset.host = 'mac';",
            injectionTime: .atDocumentEnd, forMainFrameOnly: true
        ))
        configuration.userContentController.addScriptMessageHandler(page, contentWorld: .page, name: "paceAPI")
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = page

        let frame = NSRect(x: 0, y: 0, width: 1180, height: 760)
        let mainWindow = NSWindow(
            contentRect: frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false
        )
        mainWindow.title = "PACE"
        mainWindow.contentMinSize = NSSize(width: 520, height: 440)
        mainWindow.isReleasedWhenClosed = false
        mainWindow.appearance = NSAppearance(named: .aqua)
        let paper = NSColor(srgbRed: 0.975, green: 0.973, blue: 0.967, alpha: 1)
        mainWindow.backgroundColor = paper
        mainWindow.isOpaque = true
        view.underPageBackgroundColor = paper
        mainWindow.contentView = view
        if !mainWindow.setFrameUsingName("PACE.workspace") { mainWindow.center() }
        mainWindow.setFrameAutosaveName("PACE.workspace")
        window = mainWindow
        webView = view
        showWorkspace(nil)
        view.loadFileURL(page.index, allowingReadAccessTo: page.index.deletingLastPathComponent())
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        showWorkspace(nil)
        return true
    }

    @objc private func showWorkspace(_ sender: Any?) {
        window?.deminiaturize(sender)
        window?.makeKeyAndOrderFront(sender)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func reloadWorkspace(_ sender: Any?) {
        webView?.reload()
    }

    private func installMenus() {
        let main = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            let submenu = NSMenu(title: title)
            item.submenu = submenu
            main.addItem(item)
            return submenu
        }
        let app = menu("PACE")
        app.addItem(withTitle: "PACE 정보", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "PACE 가리기", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "PACE 종료", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let file = menu("파일")
        file.addItem(withTitle: "워크스페이스 열기", action: #selector(showWorkspace(_:)), keyEquivalent: "o").target = self
        file.addItem(withTitle: "창 닫기", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")

        let edit = menu("편집")
        edit.addItem(withTitle: "잘라내기", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "복사", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "붙여넣기", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "전체 선택", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")

        let view = menu("보기")
        view.addItem(withTitle: "새로 고침", action: #selector(reloadWorkspace(_:)), keyEquivalent: "r").target = self
        let windows = menu("윈도우")
        windows.addItem(withTitle: "최소화", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "확대/축소", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = main
    }
}

private let application = NSApplication.shared
private let delegate = AppDelegate()
application.setActivationPolicy(.regular)
application.delegate = delegate
application.run()
