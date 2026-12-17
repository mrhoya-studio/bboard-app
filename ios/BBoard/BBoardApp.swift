// B-Board 아이패드 앱 — 앱 안에 넣은 B-Board 웹 앱(www)을 WKWebView 로 실행 (인터넷 필요 없음)
// 파일 앱에서 .bboard 를 누르면 이 앱으로 열림 · 저장은 파일 앱 위치를 골라 내보내기
import SwiftUI

@main
struct BBoardApp: App {
    var body: some Scene {
        WindowGroup {
            BoardWebView()
                .ignoresSafeArea()
                .onOpenURL { url in Bridge.shared.openIncoming(url) }
        }
    }
}
