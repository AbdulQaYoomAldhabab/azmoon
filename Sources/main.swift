import AppKit
import SwiftUI
import Combine
import Carbon.HIToolbox
import ServiceManagement
import AVFoundation

// MARK: - Settings (persisted)

final class Settings: ObservableObject {
    private let d = UserDefaults.standard
    @Published var running: Bool { didSet { d.set(running, forKey: "running") } }
    @Published var interval: Double { didSet { d.set(interval, forKey: "interval") } }
    @Published var size: Double { didSet { d.set(size, forKey: "size") } }
    @Published var shuffle: Bool { didSet { d.set(shuffle, forKey: "shuffle") } }
    @Published var sfx: Bool { didSet { d.set(sfx, forKey: "sfx") } }
    @Published var voice: Bool { didSet { d.set(voice, forKey: "voice") } }
    @Published var bubbles: Bool { didSet { d.set(bubbles, forKey: "bubbles") } }
    @Published var enabled: Set<String> { didSet { d.set(Array(enabled), forKey: "enabled") } }
    @Published var lang: Lang { didSet { d.set(lang.rawValue, forKey: "lang"); appLang = lang } }
    @Published var voiceIDs: [String: String] { didSet { d.set(voiceIDs, forKey: "voiceIDs") } }   // lang → voice identifier
    @Published var pitch: Double { didSet { d.set(pitch, forKey: "pitch") } }
    @Published var rate: Double { didSet { d.set(rate, forKey: "rate") } }
    @Published var keepAwake: Bool { didSet { d.set(keepAwake, forKey: "keepAwake") } }

    init() {
        let sysLang: Lang = (Locale.preferredLanguages.first ?? "ar").hasPrefix("ar") ? .ar : .en
        d.register(defaults: ["running": true, "interval": 5.0, "size": 220.0, "shuffle": true, "sfx": true, "voice": true, "bubbles": true,
                              "enabled": Act.allCases.map(\.rawValue), "lang": sysLang.rawValue,
                              "pitch": 1.3, "rate": 0.5, "keepAwake": false])
        running = d.bool(forKey: "running")
        interval = d.double(forKey: "interval")
        size = d.double(forKey: "size")
        shuffle = d.bool(forKey: "shuffle")
        sfx = d.bool(forKey: "sfx")
        voice = d.bool(forKey: "voice")
        bubbles = d.bool(forKey: "bubbles")
        var en = Set(d.stringArray(forKey: "enabled") ?? [])
        // moves added in a newer version start switched on
        let known = Set(d.stringArray(forKey: "knownActs") ?? ["peekBottom", "runAcross", "sidePeek", "dropIn", "dance", "spin",
                                                               "fallApart", "moonwalk", "tip", "hopAcross", "closeUp", "hangTop"])
        let fresh = Set(Act.allCases.map(\.rawValue)).subtracting(known)
        en.formUnion(fresh)
        enabled = en
        lang = Lang(rawValue: d.string(forKey: "lang") ?? "ar") ?? .ar
        voiceIDs = (d.dictionary(forKey: "voiceIDs") as? [String: String]) ?? [:]
        pitch = d.double(forKey: "pitch")
        rate = d.double(forKey: "rate")
        keepAwake = d.bool(forKey: "keepAwake")
        appLang = lang
        d.set(Array(enabled), forKey: "enabled")
        d.set(Act.allCases.map(\.rawValue), forKey: "knownActs")
    }

    var enabledActs: [Act] { Act.allCases.filter { enabled.contains($0.rawValue) } }
    var voiceID: String? { voiceIDs[lang.rawValue] }
}

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    static var shared: AppDelegate!
    let settings = Settings()
    let phrases = PhraseStore()
    var stage: Stage!
    private var statusItem: NSStatusItem!
    private var popover: NSPopover?
    private var quickMenu: NSMenu!
    private var pending: DispatchWorkItem?
    private var lastAct: Act?
    private var orderIndex = 0
    private var bag = Set<AnyCancellable>()
    private var hotKey: EventHotKeyRef?
    private var awakeToken: NSObjectProtocol?
    var spriteImage: NSImage!

    func applicationDidFinishLaunching(_ n: Notification) {
        AppDelegate.shared = self
        guard let url = Bundle.main.url(forResource: "azmoon", withExtension: "png"),
              let img = NSImage(contentsOf: url),
              let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
            NSLog("Azmoon: sprite missing"); NSApp.terminate(nil); return
        }
        spriteImage = img
        stage = Stage(sprite: cg)
        stage.phrases = phrases

        setupStatusItem()
        registerHotKey()

        settings.$running.dropFirst().sink { [weak self] on in
            DispatchQueue.main.async { self?.runningChanged(on) }
        }.store(in: &bag)
        settings.$interval.dropFirst().sink { [weak self] _ in
            DispatchQueue.main.async { if self?.stage.isPlaying == false { self?.scheduleNext() } }
        }.store(in: &bag)
        settings.$size.sink { [weak self] v in self?.stage?.spriteHeight = v }.store(in: &bag)
        settings.$sfx.sink { [weak self] v in self?.stage?.sfxOn = v }.store(in: &bag)
        settings.$voice.sink { [weak self] v in self?.stage?.voiceOn = v }.store(in: &bag)
        settings.$bubbles.sink { [weak self] v in self?.stage?.bubblesOn = v }.store(in: &bag)
        settings.$pitch.sink { [weak self] v in self?.stage?.pitch = Float(v) }.store(in: &bag)
        settings.$rate.sink { [weak self] v in self?.stage?.rate = Float(v) }.store(in: &bag)
        settings.$keepAwake.sink { [weak self] on in self?.setKeepAwake(on) }.store(in: &bag)
        Publishers.CombineLatest(settings.$lang, settings.$voiceIDs).sink { [weak self] lang, ids in
            self?.stage?.lang = lang
            self?.stage?.voiceID = ids[lang.rawValue]
            DispatchQueue.main.async { self?.updateStatusIcon() }
        }.store(in: &bag)

        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "--play"), i + 1 < args.count, let act = Act(rawValue: args[i + 1]) {
            play(act)
            if let kind = ProcessInfo.processInfo.environment["AZMOON_TEST"] {
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { self.stage.debugInteract(kind) }
            }
        } else {
            if !UserDefaults.standard.bool(forKey: "seenPanel") || args.contains("--panel") {
                UserDefaults.standard.set(true, forKey: "seenPanel")
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.showPanel() }
            }
            if settings.running { play(pick() ?? .peekBottom) }
        }
    }

    // MARK: keep awake

    /// While on, the screen and the Mac never go to sleep from sitting idle (closing a laptop lid still sleeps it).
    private func setKeepAwake(_ on: Bool) {
        if on, awakeToken == nil {
            awakeToken = ProcessInfo.processInfo.beginActivity(
                options: [.idleDisplaySleepDisabled, .idleSystemSleepDisabled],
                reason: "Azmoon: keep the device awake")
        } else if !on, let token = awakeToken {
            ProcessInfo.processInfo.endActivity(token)
            awakeToken = nil
        }
    }

    // MARK: scheduling

    private func runningChanged(_ on: Bool) {
        updateStatusIcon()
        if on { play(pick() ?? .peekBottom) }
        else { pending?.cancel(); stage.stop() }
    }

    func scheduleNext() {
        pending?.cancel()
        guard settings.running else { return }
        let item = DispatchWorkItem { [weak self] in
            guard let self, self.settings.running else { return }
            if let act = self.pick() { self.play(act) } else { self.scheduleNext() }
        }
        pending = item
        DispatchQueue.main.asyncAfter(deadline: .now() + settings.interval, execute: item)
    }

    func play(_ act: Act) {
        pending?.cancel()
        lastAct = act
        stage.play(act) { [weak self] in self?.scheduleNext() }
    }

    private func pick() -> Act? {
        let acts = settings.enabledActs
        guard !acts.isEmpty else { return nil }
        if settings.shuffle {
            let pool = acts.count > 1 ? acts.filter { $0 != lastAct } : acts
            return pool.randomElement()
        }
        orderIndex = (orderIndex) % acts.count
        defer { orderIndex += 1 }
        return acts[orderIndex]
    }

    func cancelPending() { pending?.cancel() }

    @objc func toggleRunning() { settings.running.toggle() }
    @objc func playNow() { if let a = pick() { play(a) } }
    @objc func tryAct(_ sender: NSMenuItem) { if let a = Act(rawValue: sender.representedObject as? String ?? "") { play(a) } }
    @objc func quit() { NSApp.terminate(nil) }

    // MARK: menu bar

    private func setupStatusItem() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let url = Bundle.main.url(forResource: "head", withExtension: "png"), let head = NSImage(contentsOf: url) {
            head.size = NSSize(width: 22, height: 22)
            statusItem.button?.image = head
        } else {
            statusItem.button?.title = "💀"
        }
        statusItem.button?.imagePosition = .imageOnly
        statusItem.button?.target = self
        statusItem.button?.action = #selector(statusClicked)
        statusItem.button?.sendAction(on: [.leftMouseUp, .rightMouseUp])
        quickMenu = NSMenu()
        quickMenu.delegate = self
        updateStatusIcon()
    }

    /// Left click → drop-down control panel. Right click (or ⌃-click) → quick menu.
    @objc private func statusClicked() {
        let ev = NSApp.currentEvent
        if ev?.type == .rightMouseUp || ev?.modifierFlags.contains(.control) == true {
            popover?.performClose(nil)
            statusItem.menu = quickMenu
            statusItem.button?.performClick(nil)
            statusItem.menu = nil
        } else {
            togglePanel()
        }
    }

    private func updateStatusIcon() {
        guard statusItem != nil else { return }
        statusItem.button?.appearsDisabled = !settings.running   // head fades while he sleeps
        statusItem.button?.toolTip = settings.running ? L("عَظْمون شغّال", "Azmoon is awake") : L("عَظْمون نايم", "Azmoon is asleep")
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        menu.userInterfaceLayoutDirection = settings.lang == .ar ? .rightToLeft : .leftToRight
        let toggle = NSMenuItem(title: settings.running ? L("⏸  نوّم عَظْمون (إيقاف)", "⏸  Put Azmoon to sleep")
                                                        : L("▶️  صحّي عَظْمون (تشغيل)", "▶️  Wake Azmoon up"),
                                action: #selector(toggleRunning), keyEquivalent: "b")
        toggle.keyEquivalentModifierMask = [.control, .option, .command]
        toggle.target = self
        menu.addItem(toggle)
        let now = NSMenuItem(title: L("✨  حركة الحين", "✨  Do something now"), action: #selector(playNow), keyEquivalent: "")
        now.target = self
        menu.addItem(now)

        let tryItem = NSMenuItem(title: L("🎬  جرّب حركة", "🎬  Try a move"), action: nil, keyEquivalent: "")
        let sub = NSMenu()
        for a in Act.allCases {
            let it = NSMenuItem(title: "\(a.emoji)  \(a.title)", action: #selector(tryAct(_:)), keyEquivalent: "")
            it.representedObject = a.rawValue
            it.target = self
            it.state = settings.enabled.contains(a.rawValue) ? .on : .off
            sub.addItem(it)
        }
        tryItem.submenu = sub
        menu.addItem(tryItem)

        let p = NSMenuItem(title: L("⚙️  لوحة التحكم…", "⚙️  Control panel…"), action: #selector(showPanel), keyEquivalent: ",")
        p.target = self
        menu.addItem(p)
        menu.addItem(.separator())
        let q = NSMenuItem(title: L("خروج", "Quit"), action: #selector(quit), keyEquivalent: "q")
        q.target = self
        menu.addItem(q)
    }

    // MARK: control panel

    private func togglePanel() {
        if popover?.isShown == true { popover?.performClose(nil) } else { showPanel() }
    }

    @objc func showPanel() {
        guard let button = statusItem.button else { return }
        if popover == nil {
            let p = NSPopover()
            p.behavior = .transient          // closes when you click anywhere else
            p.animates = true
            let host = NSHostingController(rootView: ControlPanel(settings: settings, phrases: phrases, sprite: spriteImage))
            host.sizingOptions = .preferredContentSize
            p.contentViewController = host
            p.contentSize = host.view.fittingSize   // size it before showing so it opens downward, not off-screen
            popover = p
        }
        NSApp.activate(ignoringOtherApps: true)
        popover?.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        popover?.contentViewController?.view.window?.makeKey()
    }

    // MARK: global hotkey ⌃⌥⌘B (no accessibility permission needed)

    private func registerHotKey() {
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in
            DispatchQueue.main.async { AppDelegate.shared.toggleRunning() }
            return noErr
        }, 1, &spec, nil, nil)
        let id = EventHotKeyID(signature: OSType(0x415A4D4E), id: 1)
        RegisterEventHotKey(UInt32(kVK_ANSI_B), UInt32(cmdKey | optionKey | controlKey), id,
                            GetApplicationEventTarget(), 0, &hotKey)
    }
}

// MARK: - SwiftUI control panel

struct ControlPanel: View {
    @ObservedObject var settings: Settings
    @ObservedObject var phrases: PhraseStore
    let sprite: NSImage
    @State private var tab = ProcessInfo.processInfo.environment["AZMOON_TAB"] == "1" ? 1 : 0

    var body: some View {
        let _ = settings.lang   // re-render when the language changes
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 14) {
                Image(nsImage: sprite).resizable().scaledToFit().frame(height: 78)
                VStack(alignment: .leading, spacing: 3) {
                    Text(L("عَظْمون", "Azmoon")).font(.system(size: 26, weight: .heavy, design: .rounded))
                    Text(L("هيكل عظمي مشاغب يطلع لك كل شوي عشان يكسر مود الشغل الطويل.",
                           "A cheeky skeleton who pops up now and then to break up long work sessions."))
                        .font(.callout).foregroundStyle(.secondary)
                    Text(L("اضغط عليه يضحك، امسكه واسحبه وارميه 😈", "Click him to tickle, drag him around and throw him 😈"))
                        .font(.caption.bold()).foregroundStyle(.teal)
                    Text(L("إيقاف/تشغيل سريع من أي مكان:", "Quick on/off from anywhere:") + "  \u{2066}⌃⌥⌘B\u{2069}")
                        .font(.caption).foregroundStyle(.secondary)
                }
                Spacer()
                Picker("", selection: $settings.lang) {
                    ForEach(Lang.allCases) { Text($0.name).tag($0) }
                }.pickerStyle(.segmented).labelsHidden().frame(width: 150)
            }

            Picker("", selection: $tab) {
                Text(L("🎬 الحركات والإعدادات", "🎬 Moves & settings")).tag(0)
                Text(L("🗣️ الكلام والصوت", "🗣️ Speech & voice")).tag(1)
            }.pickerStyle(.segmented).labelsHidden()

            Group {
                if tab == 0 { MovesTab(settings: settings) } else { SpeechTab(settings: settings, phrases: phrases) }
            }.frame(maxHeight: .infinity, alignment: .top)

            Divider()
            HStack {
                Button(L("✨ حركة الحين", "✨ Do something now")) { AppDelegate.shared.playNow() }
                Spacer()
                Text(L("كليك يمين على الراس = قائمة سريعة", "Right-click the head = quick menu")).font(.caption).foregroundStyle(.secondary)
                Spacer()
                Button(L("خروج", "Quit")) { NSApp.terminate(nil) }
            }
        }
        .padding(18)
        .frame(width: 620, height: 700)
        .environment(\.layoutDirection, settings.lang == .ar ? .rightToLeft : .leftToRight)
    }
}

struct MovesTab: View {
    @ObservedObject var settings: Settings
    @State private var loginItem = SMAppService.mainApp.status == .enabled

    private var intervals: [(String, Double)] {
        [(L("٥ ث", "5s"), 5), (L("١٥ ث", "15s"), 15), (L("دقيقة", "1m"), 60), (L("٥ د", "5m"), 300), (L("١٥ د", "15m"), 900), (L("ساعة", "1h"), 3600)]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            GroupBox {
                VStack(alignment: .leading, spacing: 10) {
                    Toggle(isOn: $settings.running) {
                        Text(settings.running ? L("شغّال 💀", "Awake 💀") : L("نايم 💤", "Asleep 💤")).font(.headline)
                    }.toggleStyle(.switch)
                    HStack {
                        Text(L("يطلع كل:", "Appears every:"))
                        Picker("", selection: $settings.interval) {
                            ForEach(intervals, id: \.1) { Text($0.0).tag($0.1) }
                        }.pickerStyle(.segmented).labelsHidden()
                    }
                    HStack {
                        Text(L("الحجم:", "Size:"))
                        Slider(value: $settings.size, in: 120...420)
                        Text(verbatim: String(Int(settings.size))).monospacedDigit().frame(width: 36)
                    }
                    HStack(spacing: 16) {
                        Picker(L("الترتيب:", "Order:"), selection: $settings.shuffle) {
                            Text(L("عشوائي", "Random")).tag(true)
                            Text(L("بالترتيب", "In order")).tag(false)
                        }.pickerStyle(.radioGroup).horizontalRadioGroupLayout()
                        Spacer()
                    }
                    HStack(spacing: 16) {
                        Toggle(L("مؤثرات صوتية", "Sound effects"), isOn: $settings.sfx)
                        Toggle(L("يتكلّم", "Talks"), isOn: $settings.voice)
                        Toggle(L("فقاعات الكلام", "Text bubbles"), isOn: $settings.bubbles)
                        Spacer()
                        Toggle(L("يشتغل مع بداية الجهاز", "Open at login"), isOn: $loginItem)
                            .onChange(of: loginItem) { _, on in
                                do { if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } }
                                catch { loginItem = SMAppService.mainApp.status == .enabled }
                            }
                    }
                    Toggle(L("خلّي الجهاز صاحي دايماً (بدون نوم)", "Keep the device awake (never sleep)"), isOn: $settings.keepAwake)
                        .help(L("الشاشة والجهاز ما ينامون طول ما عَظْمون مفتوح. قفل غطاء اللابتوب ينوّمه عادي.",
                                "The screen and the computer stay awake while Azmoon is open. Closing a laptop lid still sleeps it."))
                }.padding(6)
            }

            HStack {
                Text(L("الحركات", "Moves") + " (\(settings.enabled.count)/\(Act.allCases.count))").font(.headline)
                Spacer()
                Button(L("اختر الكل", "Select all")) { settings.enabled = Set(Act.allCases.map(\.rawValue)) }
                Button(L("إلغاء الكل", "Select none")) { settings.enabled = [] }
                Button(L("▶︎ جرّب الكل بالتتابع", "▶︎ Play them all")) { playAllDemo() }
            }

            ScrollView {
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 8) {
                ForEach(Act.allCases) { act in
                    HStack {
                        Toggle(isOn: Binding(
                            get: { settings.enabled.contains(act.rawValue) },
                            set: { on in if on { settings.enabled.insert(act.rawValue) } else { settings.enabled.remove(act.rawValue) } })) {
                            Text("\(act.emoji)  \(act.title)")
                        }.toggleStyle(.checkbox)
                        Spacer()
                        Button(L("جرّب", "Try")) { AppDelegate.shared.play(act) }.controlSize(.small)
                    }
                    .padding(.horizontal, 10).padding(.vertical, 7)
                    .background(RoundedRectangle(cornerRadius: 8).fill(Color.primary.opacity(0.05)))
                }
            }
            }

            if settings.enabled.isEmpty {
                Text(L("اختر حركة وحدة على الأقل عشان يطلع عَظْمون 🙂", "Pick at least one move so Azmoon can show up 🙂")).foregroundStyle(.orange)
            }
        }
    }

    private func playAllDemo() {
        let acts = Act.allCases
        func step(_ i: Int) {
            guard i < acts.count else { AppDelegate.shared.scheduleNext(); return }
            AppDelegate.shared.cancelPending()
            AppDelegate.shared.stage.play(acts[i]) { DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { step(i + 1) } }
        }
        step(0)
    }
}

struct SpeechTab: View {
    @ObservedObject var settings: Settings
    @ObservedObject var phrases: PhraseStore
    @State private var line: Line = .poke

    private var voices: [AVSpeechSynthesisVoice] { Voices.available(settings.lang) }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            GroupBox {
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text(L("الصوت:", "Voice:"))
                        Picker("", selection: Binding(
                            get: { settings.voiceIDs[settings.lang.rawValue] ?? "" },
                            set: { settings.voiceIDs[settings.lang.rawValue] = $0.isEmpty ? nil : $0 })) {
                            Text(L("تلقائي (أفضل صوت مثبّت)", "Automatic (best installed)")).tag("")
                            ForEach(voices, id: \.identifier) { Text(Voices.label($0)).tag($0.identifier) }
                        }.labelsHidden()
                        Button(L("▶︎ اسمع", "▶︎ Listen")) {
                            AppDelegate.shared.stage.preview(phrases.random(.peek, settings.lang).spoken)
                        }
                    }
                    HStack {
                        Text(L("حدّة الصوت:", "Pitch:"))
                        Slider(value: $settings.pitch, in: 0.6...2.0)
                        Text(String(format: "%.1f", settings.pitch)).monospacedDigit().frame(width: 30)
                        Text(L("السرعة:", "Speed:"))
                        Slider(value: $settings.rate, in: 0.3...0.65)
                    }
                    if Voices.onlyBasic(settings.lang) || voices.isEmpty {
                        HStack(alignment: .top) {
                            Text(L("⚠️ صوت العربي المثبّت عندك هو النسخة المبسّطة (Majed compact) ولهذا النطق ضعيف. نزّل «Majed (محسّن)» من إعدادات الأصوات وبعدها اختاره هنا.",
                                   "⚠️ Only a basic voice is installed for this language, so it sounds robotic. Download an Enhanced/Premium voice in Spoken Content settings, then pick it here."))
                                .font(.caption).foregroundStyle(.orange).fixedSize(horizontal: false, vertical: true)
                            Spacer()
                            Button(L("افتح إعدادات الأصوات", "Open voice settings")) { openVoiceSettings() }.controlSize(.small)
                        }
                    }
                }.padding(4)
            }

            HStack {
                Text(L("الموقف:", "Situation:")).font(.headline)
                Picker("", selection: $line) {
                    ForEach(Line.allCases) { Text($0.title).tag($0) }
                }.labelsHidden().frame(maxWidth: 260)
                Spacer()
                if phrases.isCustom(line, settings.lang) {
                    Button(L("↺ استرجاع الافتراضي", "↺ Restore defaults")) { phrases.reset(line, settings.lang) }.controlSize(.small)
                }
                Button(L("＋ عبارة", "＋ Phrase")) {
                    var l = phrases.list(line, settings.lang)
                    l.append(Phrase(text: ""))
                    phrases.set(line, settings.lang, l)
                }.controlSize(.small)
            }
            Text(L("السطر الأول: اللي يطلع في الفقاعة. السطر الثاني (اختياري): طريقة النطق، اكتبها بالفصحى وبالتشكيل عشان ينطقها صح.",
                   "Top line: what shows in the bubble. Second line (optional): how to say it, e.g. spell it out phonetically."))
                .font(.caption).foregroundStyle(.secondary)

            ScrollView {
                VStack(spacing: 8) {
                    ForEach(phrases.list(line, settings.lang)) { ph in
                        PhraseRow(phrase: ph, lang: settings.lang,
                                  onChange: { new in update(new) },
                                  onDelete: { remove(ph) })
                    }
                }.padding(.vertical, 2)
            }
        }
    }

    private func update(_ p: Phrase) {
        var l = phrases.list(line, settings.lang)
        if let i = l.firstIndex(where: { $0.id == p.id }) { l[i] = p; phrases.set(line, settings.lang, l) }
    }

    private func remove(_ p: Phrase) {
        phrases.set(line, settings.lang, phrases.list(line, settings.lang).filter { $0.id != p.id })
    }

    private func openVoiceSettings() {
        for s in ["x-apple.systempreferences:com.apple.Accessibility-Settings.extension?SpokenContent",
                  "x-apple.systempreferences:com.apple.preference.universalaccess?SpokenContent"] {
            if let u = URL(string: s), NSWorkspace.shared.open(u) { return }
        }
    }
}

struct PhraseRow: View {
    let phrase: Phrase
    let lang: Lang
    let onChange: (Phrase) -> Void
    let onDelete: () -> Void
    @State private var text = ""
    @State private var speech = ""

    var body: some View {
        HStack(alignment: .center, spacing: 8) {
            VStack(spacing: 4) {
                TextField(L("النص في الفقاعة", "Bubble text"), text: $text)
                    .textFieldStyle(.roundedBorder)
                    .onChange(of: text) { _, v in guard v != phrase.text else { return }; var p = phrase; p.text = v; p.speech = speech; onChange(p) }
                TextField(L("النطق (اختياري) — مثال: مَاذَا تَفْعَلُ؟", "Pronunciation (optional)"), text: $speech)
                    .textFieldStyle(.roundedBorder).font(.callout)
                    .onChange(of: speech) { _, v in guard v != phrase.speech else { return }; var p = phrase; p.text = text; p.speech = v; onChange(p) }
            }
            Button { AppDelegate.shared.stage.preview(speech.trimmingCharacters(in: .whitespaces).isEmpty ? text : speech) } label: {
                Image(systemName: "play.circle.fill").font(.title2)
            }.buttonStyle(.borderless).help(L("اسمع", "Listen"))
            Button(role: .destructive, action: onDelete) { Image(systemName: "trash") }
                .buttonStyle(.borderless).help(L("حذف", "Delete"))
        }
        .padding(8)
        .background(RoundedRectangle(cornerRadius: 8).fill(Color.primary.opacity(0.05)))
        .onAppear { text = phrase.text; speech = phrase.speech }
    }
}

// MARK: - entry

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
