import SwiftUI
import WebKit
import UniformTypeIdentifiers

/// 웹 앱과 이어 주는 곳: 들어온 파일 · 내보내기 · 복사
final class Bridge: NSObject {
    static let shared = Bridge()
    weak var webView: WKWebView?
    var loaded = false
    var pending: [String] = []          // 페이지가 다 열리기 전에 들어온 파일
    var incoming: [String: Data] = [:]  // bboard://app/__incoming/<키> 로 웹 앱이 읽어 감

    func run(_ js: String) {
        if loaded, let w = webView { w.evaluateJavaScript(js, completionHandler: nil) } else { pending.append(js) }
    }
    func flush() { let p = pending; pending = []; p.forEach { run($0) } }

    func openIncoming(_ url: URL) {
        let ok = url.startAccessingSecurityScopedResource()
        defer { if ok { url.stopAccessingSecurityScopedResource() } }
        guard let data = try? Data(contentsOf: url) else { return }
        let key = UUID().uuidString
        incoming[key] = data
        let name = url.lastPathComponent.replacingOccurrences(of: "'", with: "")
        run("BB.openIncoming('bboard://app/__incoming/\(key)', '\(name)')")
    }
}

/// 앱 안의 www 폴더를 bboard://app/ 주소로 보여 줌 (IndexedDB 저장이 이 주소에 묶임)
final class SchemeHandler: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.url(forResource: "www", withExtension: nil)!

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        var data: Data?
        if path.hasPrefix("/__incoming/") {
            let key = String(path.dropFirst("/__incoming/".count))
            data = Bridge.shared.incoming.removeValue(forKey: key)
        } else {
            let f = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
            if f.path.hasPrefix(root.standardizedFileURL.path) { data = try? Data(contentsOf: f) }
        }
        guard let body = data else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: [:])!)
            task.didFinish(); return
        }
        let type = UTType(filenameExtension: (path as NSString).pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let mime = path.hasSuffix(".js") ? "text/javascript" : path.hasSuffix(".webmanifest") ? "application/manifest+json" : type
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                        headerFields: ["Content-Type": mime, "Content-Length": "\(body.count)", "Cache-Control": "no-cache"])!)
        task.didReceive(body)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

struct BoardWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(SchemeHandler(), forURLScheme: "bboard")
        cfg.websiteDataStore = .default()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        let uc = cfg.userContentController
        uc.add(context.coordinator, name: "bbhost")  // 단독 실행판 표시
        uc.add(context.coordinator, name: "bboard")  // 복사 (인트라넷 아이패드 앱과 같은 이름)
        let w = WKWebView(frame: .zero, configuration: cfg)
        w.navigationDelegate = context.coordinator
        w.uiDelegate = context.coordinator
        w.scrollView.bounces = false
        w.scrollView.contentInsetAdjustmentBehavior = .never
        w.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) { w.isInspectable = true }
        Bridge.shared.webView = w
        w.load(URLRequest(url: URL(string: "bboard://app/index.html")!))
        return w
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
        var dlFile: URL?

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { Bridge.shared.loaded = true; Bridge.shared.flush() }
        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { Bridge.shared.loaded = false }

        // 복사: 그림 · 글
        func userContentController(_ uc: WKUserContentController, didReceive m: WKScriptMessage) {
            guard m.name == "bboard", let b = m.body as? [String: Any], let cmd = b["cmd"] as? String else { return }
            if cmd == "copyText", let t = b["text"] as? String { UIPasteboard.general.string = t }
            if cmd == "copyImage", let s = b["data"] as? String, let i = s.range(of: "base64,"),
               let d = Data(base64Encoded: String(s[i.upperBound...])), let img = UIImage(data: d) { UIPasteboard.general.image = img }
        }

        // 주소 이동: 앱 주소는 그대로, 인터넷 주소는 Safari, 내려받기(.bboard 저장)는 파일 앱으로 내보내기
        func webView(_ webView: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if a.shouldPerformDownload { decisionHandler(.download); return }
            if let u = a.request.url, let s = u.scheme, s == "http" || s == "https" || s == "mailto" {
                UIApplication.shared.open(u); decisionHandler(.cancel); return
            }
            decisionHandler(.allow)
        }
        func webView(_ webView: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            decisionHandler(r.canShowMIMEType ? .allow : .download)
        }
        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
        func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let f = dir.appendingPathComponent(suggestedFilename.isEmpty ? "보드.bboard" : suggestedFilename)
            dlFile = f; completionHandler(f)
        }
        func downloadDidFinish(_ download: WKDownload) {
            guard let f = dlFile, let top = Coordinator.topVC() else { return }
            let picker = UIDocumentPickerViewController(forExporting: [f], asCopy: true)   // 저장할 곳 고르기 (나의 iPad · iCloud Drive …)
            top.present(picker, animated: true)
        }
        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            Coordinator.alert("저장하지 못했습니다: \(error.localizedDescription)")
        }

        // window.open (다른 주소) → Safari
        func webView(_ webView: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let u = a.request.url, u.scheme != "bboard" { UIApplication.shared.open(u) }
            return nil
        }
        // alert · confirm · prompt
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "확인", style: .default) { _ in completionHandler() })
            Coordinator.present(a) ?? completionHandler()
        }
        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "취소", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "확인", style: .default) { _ in completionHandler(true) })
            Coordinator.present(a) ?? completionHandler(false)
        }
        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: "취소", style: .cancel) { _ in completionHandler(nil) })
            a.addAction(UIAlertAction(title: "확인", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
            Coordinator.present(a) ?? completionHandler(nil)
        }

        static func topVC() -> UIViewController? {
            let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
            var v = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
            while let p = v?.presentedViewController { v = p }
            return v
        }
        @discardableResult static func present(_ vc: UIViewController) -> Void? {
            guard let t = topVC() else { return nil }
            t.present(vc, animated: true); return ()
        }
        static func alert(_ m: String) {
            let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "확인", style: .default)); present(a)
        }
    }
}
