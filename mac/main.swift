// Kitaplığım, masaüstü süsü. Sitenin yalnızca raf halini (?sus) saydam bir pencerede gösterir.
import Cocoa
import ServiceManagement
import WebKit

let site = URL(string: ProcessInfo.processInfo.environment["KITAPLIK_SITE"] ?? "https://melik3kara.github.io/bookmatch/")!
let prefs = UserDefaults.standard

final class ShelfWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    // Rafın üst kenarı ekranın dışına taşabilsin.
    override func constrainFrameRect(_ rect: NSRect, to screen: NSScreen?) -> NSRect { rect }
}

final class ShelfView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let sizes: [(name: String, size: NSSize)] = [("Küçük", NSSize(width: 460, height: 330)), ("Orta", NSSize(width: 700, height: 390)), ("Büyük, iki raf", NSSize(width: 900, height: 780))]
    var shelf: ShelfWindow!, shelfView: ShelfView!
    var room: NSWindow?, roomView: WKWebView?
    var status: NSStatusItem!, lastDown: NSEvent?, wasInside = false, lastMove = 0.0, wanted: String?
    let menu = NSMenu()

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMainMenu()
        menu.delegate = self
        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        status.button?.image = NSImage(systemSymbolName: "books.vertical", accessibilityDescription: "Kitaplığım")
        status.menu = menu

        let start = sizes[1].size, screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        shelf = ShelfWindow(contentRect: NSRect(x: screen.maxX - start.width - 40, y: screen.minY + 40, width: start.width, height: start.height), styleMask: [.borderless, .resizable], backing: .buffered, defer: false)
        shelf.isOpaque = false
        shelf.backgroundColor = .clear
        shelf.hasShadow = false
        shelf.isReleasedWhenClosed = false
        shelf.minSize = NSSize(width: 380, height: 310)
        shelf.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        shelf.setFrameUsingName("raf")
        shelf.setFrameAutosaveName("raf")
        if !NSScreen.screens.contains(where: { $0.frame.intersects(shelf.frame) }) { shelf.setFrameOrigin(NSPoint(x: screen.maxX - shelf.frame.width - 40, y: screen.minY + 40)) }

        shelfView = ShelfView(frame: .zero, configuration: config())
        shelfView.setValue(false, forKey: "drawsBackground")
        shelfView.navigationDelegate = self
        shelf.contentView = shelfView
        applyLevel()
        loadShelf()
        shelf.orderFrontRegardless()

        NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .mouseMoved]) { [weak self] e in
            if e.type == .leftMouseDown { self?.lastDown = e } else { self?.mouseMoved() }
            return e
        }
        NSEvent.addGlobalMonitorForEvents(matching: .mouseMoved) { [weak self] _ in self?.mouseMoved() }
        NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in self?.loadShelf() }
        if !prefs.bool(forKey: "acildi") { prefs.set(true, forKey: "acildi"); openRoom() }
    }
    func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool { openRoom(); return false }

    // ---------- raf ----------
    func config() -> WKWebViewConfiguration {
        let c = WKWebViewConfiguration()
        c.websiteDataStore = .default() // iki pencere aynı hesabı ve kitapları görür
        c.userContentController.add(self, name: "kitaplik")
        return c
    }
    func loadShelf() {
        var u = URLComponents(url: site, resolvingAgainstBaseURL: false)!
        u.queryItems = [URLQueryItem(name: "sus", value: "1")]
        shelfView.load(URLRequest(url: u.url!))
    }
    func applyLevel() {
        shelf.level = prefs.bool(forKey: "ustte") ? .floating : NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
    }
    // Süs öndeki pencere olmadığında da kitaplar fareye tepki versin.
    func mouseMoved() {
        let now = ProcessInfo.processInfo.systemUptime, p = NSEvent.mouseLocation
        var inside = shelf.frame.contains(p)
        if inside { inside = NSWindow.windowNumber(at: p, belowWindowWithWindowNumber: 0) == shelf.windowNumber }
        if inside {
            guard now - lastMove > 0.03 else { return }
            lastMove = now
            js(shelfView, "appMouse(\(p.x - shelf.frame.minX), \(shelf.frame.maxY - p.y))")
        } else if wasInside { js(shelfView, "appMouse(-1, -1)") }
        wasInside = inside
    }
    func js(_ v: WKWebView?, _ s: String) { v?.evaluateJavaScript(s, completionHandler: nil) }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.host == site.host ?? "", let d = m.body as? [String: Any] else { return }
        if d["tasi"] != nil, let e = lastDown, NSEvent.pressedMouseButtons & 1 == 1 { shelf.performDrag(with: e) }
        if d["menu"] != nil { menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil) }
        if let id = d["kitap"] as? String { wanted = id; openRoom() }
    }

    // ---------- kitaplığın tamamı ----------
    @objc func openRoom() {
        if room == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            w.title = "Kitaplığım"
            w.isReleasedWhenClosed = false
            w.minSize = NSSize(width: 400, height: 500)
            w.center()
            w.setFrameAutosaveName("kitaplik")
            w.delegate = self
            let v = WKWebView(frame: .zero, configuration: config())
            v.navigationDelegate = self
            v.uiDelegate = self
            w.contentView = v
            v.load(URLRequest(url: site))
            room = w; roomView = v
        } else { showWanted() }
        NSApp.setActivationPolicy(.regular)
        room?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    func showWanted() {
        guard let id = wanted, let d = try? JSONSerialization.data(withJSONObject: [id]), let s = String(data: d, encoding: .utf8) else { return }
        wanted = nil
        js(roomView, "ready.then(() => openById(\(s)[0]))")
    }
    func windowWillClose(_ n: Notification) { room = nil; roomView = nil; NSApp.setActivationPolicy(.accessory); loadShelf() }
    func windowDidResignKey(_ n: Notification) { if room != nil { loadShelf() } }

    // ---------- sayfa olayları ----------
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) { if v === roomView { showWanted() } }
    func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        if (e as NSError).code == NSURLErrorCancelled { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self, weak v] in // internet gelince yeniden dener
            guard let self, let v else { return }
            if v === self.shelfView { self.loadShelf() } else if v === self.roomView { v.load(URLRequest(url: site)) }
        }
    }
    func webViewWebContentProcessDidTerminate(_ v: WKWebView) { if v === shelfView { loadShelf() } else { v.load(URLRequest(url: site)) } }
    func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
        if a.shouldPerformDownload { return done(.download) }
        guard let u = a.request.url, a.targetFrame?.isMainFrame ?? true else { return done(.allow) }
        if u.host == site.host || u.scheme == "about" || u.scheme == "blob" { return done(.allow) }
        if u.scheme == "https" { NSWorkspace.shared.open(u) }
        done(.cancel)
    }
    func webView(_ v: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler done: @escaping (URL?) -> Void) {
        let p = NSSavePanel(); p.nameFieldStringValue = name
        p.begin { ok in
            guard ok == .OK, let u = p.url else { return done(nil) }
            try? FileManager.default.removeItem(at: u) // üzerine yazmayı panel zaten sordu
            done(u)
        }
    }
    func webView(_ v: WKWebView, runOpenPanelWith q: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping ([URL]?) -> Void) {
        let p = NSOpenPanel(); p.allowsMultipleSelection = q.allowsMultipleSelection
        p.begin { done($0 == .OK ? p.urls : nil) }
    }

    // ---------- menüler ----------
    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ s: Selector, on: Bool = false, tag: Int = 0) { let i = m.addItem(withTitle: t, action: s, keyEquivalent: ""); i.target = self; i.state = on ? .on : .off; i.tag = tag }
        add("Kitaplığı aç", #selector(openRoom))
        m.addItem(.separator())
        for (i, s) in sizes.enumerated() { add(s.name, #selector(resize(_:)), on: shelf.frame.size == s.size, tag: i) }
        m.addItem(.separator())
        add("Pencerelerin üstünde dursun", #selector(toggleTop), on: prefs.bool(forKey: "ustte"))
        add("Mac açılınca gelsin", #selector(toggleLogin), on: SMAppService.mainApp.status == .enabled)
        m.addItem(.separator())
        add("Kapat", #selector(quit))
    }
    @objc func resize(_ i: NSMenuItem) {
        let s = sizes[i.tag].size, f = shelf.frame
        shelf.setFrame(NSRect(x: f.maxX - s.width, y: f.minY, width: s.width, height: s.height), display: true, animate: true)
    }
    @objc func toggleTop() { prefs.set(!prefs.bool(forKey: "ustte"), forKey: "ustte"); applyLevel(); shelf.orderFrontRegardless() }
    @objc func toggleLogin() {
        do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } }
        catch { NSAlert(error: error).runModal() }
    }
    @objc func quit() { NSApp.terminate(nil) }
    func buildMainMenu() { // kopyala, yapıştır, kapat kısayolları için
        let bar = NSMenu(), app = NSMenu(), edit = NSMenu(title: "Düzen"), win = NSMenu(title: "Pencere")
        app.addItem(withTitle: "Kitaplığım'ı kapat", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        edit.addItem(withTitle: "Geri al", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Kes", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Kopyala", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Yapıştır", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Tümünü seç", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        win.addItem(withTitle: "Pencereyi kapat", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        for m in [app, edit, win] { let i = NSMenuItem(); i.submenu = m; bar.addItem(i) }
        NSApp.mainMenu = bar
    }
}

let app = NSApplication.shared, delegate = App()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
