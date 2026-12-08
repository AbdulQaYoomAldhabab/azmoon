import AppKit
import QuartzCore
import AVFoundation

// MARK: - Animation catalogue

enum Act: String, CaseIterable, Identifiable {
    case peekBottom, runAcross, sidePeek, dropIn, dance, spin, fallApart,
         moonwalk, tip, hopAcross, closeUp, hangTop,
         headChase, laugh, stretch, drink, nap, sneak, armWave

    var id: String { rawValue }

    var title: String {
        switch self {
        case .peekBottom: return L("يطلّ من تحت", "Peek from below")
        case .runAcross:  return L("يجري من طرف لطرف", "Run across")
        case .sidePeek:   return L("يتلصّص من الجنب", "Side peek")
        case .dropIn:     return L("ينزل من فوق ويسلّم", "Drop in & wave")
        case .dance:      return L("يرقص", "Dance")
        case .spin:       return L("قفزة ولفّة", "Spin jump")
        case .fallApart:  return L("يتفكّك ويرجع يتركّب", "Fall apart & rebuild")
        case .moonwalk:   return L("مون ووك", "Moonwalk")
        case .tip:        return L("نصيحة استراحة", "Break tip")
        case .hopAcross:  return L("ينطّ عبر الشاشة", "Hop across")
        case .closeUp:    return L("يقرّب عليك", "Close-up")
        case .hangTop:    return L("معلّق من فوق", "Hang from the top")
        case .headChase:  return L("يطير راسه ويلحقه", "Head chase")
        case .laugh:      return L("يضحك", "Laugh")
        case .stretch:    return L("يتمطّى", "Stretch")
        case .drink:      return L("يشرب مويه", "Drink water")
        case .nap:        return L("قيلولة", "Nap")
        case .sneak:      return L("يتسلّل", "Sneak across")
        case .armWave:    return L("يلوّح بذراعه المفكوكة", "Detached-arm wave")
        }
    }

    var emoji: String {
        switch self {
        case .peekBottom: return "👀"
        case .runAcross:  return "🏃"
        case .sidePeek:   return "🫣"
        case .dropIn:     return "🪂"
        case .dance:      return "💃"
        case .spin:       return "🌀"
        case .fallApart:  return "🦴"
        case .moonwalk:   return "🕺"
        case .tip:        return "💬"
        case .hopAcross:  return "🐸"
        case .closeUp:    return "🔍"
        case .hangTop:    return "🦇"
        case .headChase:  return "💀"
        case .laugh:      return "😂"
        case .stretch:    return "🙆"
        case .drink:      return "💧"
        case .nap:        return "😴"
        case .sneak:      return "🥷"
        case .armWave:    return "👋"
        }
    }
}

/// What the arms, legs and head are doing (the body's path is animated separately).
enum Pose {
    case rest, idle, wave, run(Double), walk(Double), dance(Double), flail, dangle, dizzy, jump, look, shrug
    case laugh, moonwalk, peekUp, peekDown, talk, stretch, drink, sleep, sneak, twirl, armWave
    case headPop, headless, headCatch, collapse, pile, reassemble, hang, fall, headRoll, skull
}

// MARK: - Helpers

private func rnd(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a < b ? CGFloat.random(in: a...b) : a }
private func P(_ x: CGFloat, _ y: CGFloat) -> NSValue { NSValue(point: CGPoint(x: x, y: y)) }
private let easeIn = CAMediaTimingFunction(name: .easeIn)
private let easeOut = CAMediaTimingFunction(name: .easeOut)
private let easeInOut = CAMediaTimingFunction(name: .easeInEaseOut)
private let linear = CAMediaTimingFunction(name: .linear)

/// Keyframes given as (seconds, value). Times are normalised to `dur`.
private func kf(_ path: String, _ frames: [(Double, Any)], _ dur: Double,
                ease: CAMediaTimingFunction? = easeInOut,
                discrete: Bool = false) -> CAKeyframeAnimation {
    let a = CAKeyframeAnimation(keyPath: path)
    a.values = frames.map { $0.1 }
    a.keyTimes = frames.map { NSNumber(value: min(1, max(0, $0.0 / dur))) }
    if discrete { a.calculationMode = .discrete }
    else if let e = ease, frames.count > 1 {
        a.timingFunctions = Array(repeating: e, count: frames.count - 1)
    }
    a.duration = dur
    return a
}

private func group(_ layer: CALayer, _ dur: Double, _ anims: [CAAnimation], delay: Double = 0, key: String = "act") {
    let g = CAAnimationGroup()
    g.animations = anims
    g.duration = dur
    g.beginTime = CACurrentMediaTime() + delay
    g.fillMode = .both
    g.isRemovedOnCompletion = false
    layer.add(g, forKey: key)
}

/// Renders an image at retina resolution using AppKit drawing (handles Arabic shaping + emoji).
private func render(_ size: CGSize, scale: CGFloat, _ draw: (CGRect) -> Void) -> CGImage? {
    guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil,
                                     pixelsWide: Int(size.width * scale),
                                     pixelsHigh: Int(size.height * scale),
                                     bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
                                     isPlanar: false, colorSpaceName: .deviceRGB,
                                     bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
    rep.size = size
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    draw(CGRect(origin: .zero, size: size))
    NSGraphicsContext.restoreGraphicsState()
    return rep.cgImage
}

private func loadCG(_ name: String) -> CGImage? {
    guard let url = Bundle.main.url(forResource: name, withExtension: "png"),
          let img = NSImage(contentsOf: url) else { return nil }
    return img.cgImage(forProposedRect: nil, context: nil, hints: nil)
}

// MARK: - Window plumbing (click-through except on the skeleton itself)

final class OverlayPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class StageView: NSView {
    weak var stage: Stage?
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with e: NSEvent) { stage?.mouseDown(convert(e.locationInWindow, from: nil)) }
    override func mouseDragged(with e: NSEvent) { stage?.mouseDragged(convert(e.locationInWindow, from: nil)) }
    override func mouseUp(with e: NSEvent) { stage?.mouseUp(convert(e.locationInWindow, from: nil)) }
}

// MARK: - Stage

final class Stage {
    let sprite: CGImage
    var spriteHeight: CGFloat = 220
    var sfxOn = true
    var voiceOn = true
    var bubblesOn = true          // show the speech-bubble text (speech itself is controlled by voiceOn)
    var lang: Lang = .ar
    var phrases: PhraseStore?
    var voiceID: String?          // nil → best installed voice for `lang`
    var pitch: Float = 1.3
    var rate: Float = 0.5

    private let window: OverlayPanel
    private let root: CALayer
    private var generation = 0
    private(set) var isPlaying = false
    private var afterAct: (() -> Void)?
    private weak var actor: CALayer?

    // rig
    // hand-drawn animation frames (v3 sheets: 8 columns of 384×416 cells, character 396 px, feet 10 px above the bottom)
    // Frames are decoded per move on first use and dropped again when the move ends (only "idle" stays),
    // so an idle Azmoon holds a few MB instead of every sheet.
    private var clipCache: [String: [CGImage]] = [:]
    private let hasFrames = Bundle.main.url(forResource: "idle", withExtension: "png", subdirectory: "clips") != nil
    private var bonePiecesCache: [(img: CGImage, pivot: CGPoint)]?
    private static let cellW: CGFloat = 384, cellH: CGFloat = 416, footFromBottom: CGFloat = 10, charPx: CGFloat = 396
    private var alphaMask: [UInt8] = []
    private var maskW = 0, maskH = 0

    // sound
    private var sounds: [String: NSSound] = [:]
    private var playingSounds: [NSSound] = []
    private let synth = AVSpeechSynthesizer()

    // interaction
    private var pressed = false
    private var pressPoint = CGPoint.zero
    private var dragging = false
    private var dragLeft = false
    private var dragRot: Double = 0
    private var dragVel = CGVector.zero
    private var lastDrag = CGPoint.zero
    private var lastDragTime: CFTimeInterval = 0
    private var hoverTimer: Timer?

    private var W: CGFloat { root.bounds.width }
    private var H: CGFloat { root.bounds.height }
    /// Layer size: one sprite-sheet cell, scaled so the character itself is `spriteHeight` tall.
    private var h: CGFloat { !hasFrames ? spriteHeight : spriteHeight * Stage.cellH / Stage.charPx }
    private var w: CGFloat { !hasFrames ? spriteHeight * CGFloat(sprite.width) / CGFloat(sprite.height) : h * Stage.cellW / Stage.cellH }
    private var idleFrame: CGImage { clip("idle").first ?? sprite }
    private var floorY: CGFloat = 0
    private var scale: CGFloat = 2

    init(sprite: CGImage) {
        self.sprite = sprite
        window = OverlayPanel(contentRect: NSScreen.main?.frame ?? .zero,
                              styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        window.ignoresMouseEvents = true
        window.level = .screenSaver
        window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        window.isReleasedWhenClosed = false
        window.hidesOnDeactivate = false
        let v = StageView()
        v.wantsLayer = true
        window.contentView = v
        root = v.layer!
        v.stage = self

        loadRig()
        loadSounds()

        let t = Timer(timeInterval: 1.0 / 30, repeats: true) { [weak self] _ in self?.tick() }
        RunLoop.main.add(t, forMode: .common)
        hoverTimer = t
    }

    /// Decodes one move's frames (a strip of 384×416 cells) on first use.
    private func clip(_ name: String) -> [CGImage] {
        if let c = clipCache[name] { return c }
        guard let url = Bundle.main.url(forResource: name, withExtension: "png", subdirectory: "clips"),
              let src = CGImageSourceCreateWithURL(url as CFURL, nil),
              let strip = CGImageSourceCreateImageAtIndex(src, 0, [kCGImageSourceShouldCacheImmediately: true] as CFDictionary)
        else { clipCache[name] = []; return [] }
        let cw = Int(Stage.cellW), ch = strip.height
        let frames = (0..<(strip.width / cw)).compactMap { strip.cropping(to: CGRect(x: $0 * cw, y: 0, width: cw, height: ch)) }
        clipCache[name] = frames
        return frames
    }

    /// Forget every decoded move except the idle pose.
    private func purgeFrames() {
        clipCache = clipCache.filter { $0.key == "idle" }
        bonePiecesCache = nil
    }

    /// His 16 separate bone layers in stack order (bottom → top), drawn in their assembled positions.
    private func loadBonePieces() -> [(img: CGImage, pivot: CGPoint)] {
        if let b = bonePiecesCache { return b }
        let names = ["skull", "neck-bandana", "ribcage", "lower-spine", "pelvis", "right-upper-arm", "right-forearm-hand", "left-upper-arm",
                     "left-forearm-hand", "right-thigh", "right-shin-orange-sneaker", "left-thigh", "left-shin-teal-sneaker",
                     "right-shoulder", "left-shoulder", "spare-bone"]
        let order = ["spare-bone", "right-shin-orange-sneaker", "left-shin-teal-sneaker", "right-thigh", "left-thigh", "lower-spine",
                     "pelvis", "right-forearm-hand", "left-forearm-hand", "right-upper-arm", "left-upper-arm", "right-shoulder",
                     "left-shoulder", "ribcage", "neck-bandana", "skull"]
        let pivots: [String: CGPoint] = [
            "skull": CGPoint(x: 197, y: 148), "neck-bandana": CGPoint(x: 193, y: 175), "ribcage": CGPoint(x: 192, y: 200),
            "lower-spine": CGPoint(x: 192, y: 230), "pelvis": CGPoint(x: 192, y: 251), "right-upper-arm": CGPoint(x: 160, y: 175),
            "right-forearm-hand": CGPoint(x: 139, y: 216), "left-upper-arm": CGPoint(x: 225, y: 177), "left-forearm-hand": CGPoint(x: 244, y: 216),
            "right-thigh": CGPoint(x: 161, y: 253), "right-shin-orange-sneaker": CGPoint(x: 161, y: 302), "left-thigh": CGPoint(x: 220, y: 253),
            "left-shin-teal-sneaker": CGPoint(x: 222, y: 302), "right-shoulder": CGPoint(x: 160, y: 174), "left-shoulder": CGPoint(x: 225, y: 176),
            "spare-bone": CGPoint(x: 189, y: 174)]
        let layers = clip("layers0") + clip("layers1")
        clipCache["layers0"] = nil; clipCache["layers1"] = nil
        var out: [(img: CGImage, pivot: CGPoint)] = []
        if layers.count == names.count {
            for n in order { if let i = names.firstIndex(of: n), let pv = pivots[n] { out.append((layers[i], pv)) } }
        }
        bonePiecesCache = out
        return out
    }

    private func loadRig() {
        _ = clip("idle")
        // hit-testing mask: union alpha of the upright poses, precomputed by tools/split_v3.py
        if let url = Bundle.main.url(forResource: "hitmask", withExtension: "png", subdirectory: "clips"),
           let src = CGImageSourceCreateWithURL(url as CFURL, nil), let m = CGImageSourceCreateImageAtIndex(src, 0, nil) {
            maskW = m.width; maskH = m.height
            alphaMask = [UInt8](repeating: 0, count: maskW * maskH)
            alphaMask.withUnsafeMutableBytes { buf in
                guard let ctx = CGContext(data: buf.baseAddress, width: maskW, height: maskH, bitsPerComponent: 8, bytesPerRow: maskW,
                                          space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return }
                ctx.draw(m, in: CGRect(x: 0, y: 0, width: maskW, height: maskH))
            }
        } else {
            maskW = sprite.width; maskH = sprite.height
            alphaMask = [UInt8](repeating: 0, count: maskW * maskH)
            alphaMask.withUnsafeMutableBytes { buf in
                guard let ctx = CGContext(data: buf.baseAddress, width: maskW, height: maskH, bitsPerComponent: 8, bytesPerRow: maskW,
                                          space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.alphaOnly.rawValue) else { return }
                ctx.draw(sprite, in: CGRect(x: 0, y: 0, width: maskW, height: maskH))
            }
        }
    }

    private func loadSounds() {
        for n in ["pop", "boing", "rattle", "crumble", "step", "whoosh", "slide", "slideup", "thud",
                  "giggle", "yelp", "tada", "sparkle", "dizzy"] {
            if let url = Bundle.main.url(forResource: n, withExtension: "wav", subdirectory: "sfx"),
               let s = NSSound(contentsOf: url, byReference: true) { sounds[n] = s }
        }
    }

    // MARK: lifecycle

    func stop() {
        generation += 1
        isPlaying = false
        dragging = false
        pressed = false
        afterAct = nil
        synth.stopSpeaking(at: .immediate)
        clear()
        purgeFrames()
        window.ignoresMouseEvents = true
        window.orderOut(nil)
    }

    private func clear() {
        CATransaction.begin(); CATransaction.setDisableActions(true)
        root.sublayers?.forEach { $0.removeAllAnimations(); $0.removeFromSuperlayer() }
        CATransaction.commit()
    }

    func play(_ act: Act, completion: @escaping () -> Void) {
        generation += 1
        dragging = false
        pressed = false
        clear()
        afterAct = completion

        // Follow the mouse to whichever screen the user is on.
        let mouse = NSEvent.mouseLocation
        let screen = NSScreen.screens.first { $0.frame.contains(mouse) } ?? NSScreen.main ?? NSScreen.screens[0]
        window.setFrame(screen.frame, display: false)
        root.frame = CGRect(origin: .zero, size: screen.frame.size)
        floorY = screen.visibleFrame.minY - screen.frame.minY   // sits on top of the Dock
        scale = screen.backingScaleFactor
        window.ignoresMouseEvents = true
        window.orderFrontRegardless()
        isPlaying = true

        CATransaction.begin(); CATransaction.setDisableActions(true)
        let dur = perform(act)
        CATransaction.commit()
        finish(after: dur)
    }

    /// Ends the current act/reaction after `dur` unless something newer took over.
    private func finish(after dur: Double) {
        let gen = generation
        DispatchQueue.main.asyncAfter(deadline: .now() + dur + 0.1) { [weak self] in
            guard let self, self.generation == gen, !self.dragging else { return }
            self.isPlaying = false
            self.clear()
            self.purgeFrames()
            self.window.ignoresMouseEvents = true
            self.window.orderOut(nil)
            let cb = self.afterAct
            self.afterAct = nil
            cb?()
        }
    }

    private func perform(_ act: Act) -> Double {
        switch act {
        case .peekBottom: return peekBottom()
        case .runAcross:  return runAcross()
        case .sidePeek:   return sidePeek()
        case .dropIn:     return dropIn()
        case .dance:      return dance()
        case .spin:       return spin()
        case .fallApart:  return fallApart()
        case .moonwalk:   return moonwalk()
        case .tip:        return tip()
        case .hopAcross:  return hopAcross()
        case .closeUp:    return closeUp()
        case .hangTop:    return hangTop()
        case .headChase:  return headChase()
        case .laugh:      return laugh()
        case .stretch:    return stretch()
        case .drink:      return drink()
        case .nap:        return nap()
        case .sneak:      return sneak()
        case .armWave:    return armWave()
        }
    }

    // MARK: - Rig

    /// Container (moves) → rig (faces left/right) → body (plays hand-drawn frames). Anchor sits at the feet.
    @discardableResult
    private func makeBones(facingLeft: Bool = false) -> CALayer {
        let c = makeFigure(facingLeft: facingLeft)
        actor = c
        return c
    }

    /// A sprite layer stack (container → rig → body) that is not the clickable actor (e.g. his loose skull).
    private func makeFigure(facingLeft: Bool = false) -> CALayer {
        let c = CALayer()
        c.bounds = CGRect(x: 0, y: 0, width: w, height: h)
        c.anchorPoint = CGPoint(x: 0.5, y: !hasFrames ? 0 : Stage.footFromBottom / Stage.cellH)
        c.position = CGPoint(x: -9999, y: -9999)
        let rig = CALayer()
        rig.name = "rig"
        rig.frame = c.bounds
        if facingLeft { rig.transform = CATransform3DMakeScale(-1, 1, 1) }
        c.addSublayer(rig)
        let body = CALayer()
        body.name = "body"
        body.frame = rig.bounds
        body.contents = idleFrame
        body.contentsScale = scale
        body.contentsGravity = .resize
        body.minificationFilter = .trilinear
        body.magnificationFilter = .linear
        rig.addSublayer(body)
        c.shadowColor = NSColor.black.cgColor
        c.shadowOpacity = 0.25
        c.shadowRadius = 8
        c.shadowOffset = CGSize(width: 0, height: -4)
        root.addSublayer(c)
        return c
    }

    /// Which hand-drawn frame to show for a pose, `t` seconds into it.
    private func frame(_ pose: Pose, _ t: Double) -> CGImage {
        func loop(_ name: String, _ fps: Double, _ order: [Int]? = nil) -> CGImage {
            let f = clip(name); guard !f.isEmpty else { return idleFrame }
            let seq = order ?? Array(0..<f.count)
            return f[seq[Int(max(0, t) * fps) % seq.count] % f.count]
        }
        func once(_ name: String, _ fps: Double, _ order: [Int]) -> CGImage {
            let f = clip(name); guard !f.isEmpty else { return idleFrame }
            return f[order[min(order.count - 1, Int(max(0, t) * fps))] % f.count]
        }
        switch pose {
        case .rest:            return idleFrame
        case .idle:            return loop("idle", 8)
        case .wave:            return t < 0.2 ? once("wave", 10, [0, 1]) : loop("wave", 10, [2, 3, 4, 5])
        case .run(let p):      return loop("runRight", min(18, max(11, 8 / (2 * p) * 1.3)))
        case .walk(let p):     return loop("runRight", min(11, max(6, 8 / (2 * p))))
        case .dance(let beat): return loop("dance", min(16, max(10, 2 / beat * 2)))
        case .flail, .fall:    return loop("fall", 12)
        case .dangle:          return loop("dangle", 12)
        case .dizzy:           return once("landDizzy", 9, [0, 1, 2, 3, 4, 5, 6, 5, 6, 7])
        case .jump:            return once("jump", 12, [0, 1, 2, 3, 4, 5, 6, 7])
        case .look:            return loop("review", 7)
        case .shrug:           return once("waiting", 8, [0, 1, 2, 3, 4, 5])
        case .laugh:           return loop("laugh", 12)
        case .moonwalk:        return loop("moonwalk", 12)
        case .peekUp:          return t < 0.5 ? once("peek", 10, [0, 1, 2, 3, 4]) : loop("peek", 3, [4, 4, 3, 4, 4, 4])
        case .peekDown:        return once("peek", 10, [5, 1, 0])
        case .talk:            return loop("talk", 9, [0, 1, 2, 3, 1, 0, 2, 1, 0, 0])
        case .stretch:         return once("stretch", 6, [0, 1, 2, 3, 4, 5, 5, 6, 7])
        case .drink:           return once("drink", 7, [0, 1, 2, 3, 4, 5, 6, 7])
        case .sleep:           return loop("sleep", 5)
        case .sneak:           return loop("sneak", 10)
        case .twirl:           return loop("spin", 14)
        case .armWave:         return once("armWave", 6, [0, 1, 2, 1, 2, 1, 2, 1, 2, 3])
        case .headPop:         return once("headPop", 12, [0, 1, 2, 3, 4, 5, 6, 7])
        case .headless:        return loop("headless", 14)
        case .headCatch:       return once("headCatch", 10, [0, 1, 2, 3, 4, 5, 6, 7])
        case .collapse:        return once("collapse", 12, [0, 1, 2, 3, 4, 5, 6, 7])
        case .pile:            return loop("pile", 5)
        case .reassemble:      return once("reassemble", 12, [0, 1, 2, 3, 4, 5, 6, 7])
        case .hang:            return loop("hang", 10)
        case .headRoll:        return loop("headRoll", 14)
        case .skull:           return clip("headRoll").first ?? idleFrame
        }
    }

    /// Plays hand-drawn frames over `dur`, following timed pose segments.
    private func limbs(_ c: CALayer, _ segs: [(Double, Pose)], _ dur: Double, key: String = "act") {
        guard hasFrames, !segs.isEmpty,
              let body = c.sublayers?.first(where: { $0.name == "rig" })?.sublayers?.first(where: { $0.name == "body" }) else { return }
        let step = 1.0 / 30
        var values: [CGImage] = [], times: [NSNumber] = []
        var t = 0.0
        while t <= dur {
            var idx = 0
            for (j, sg) in segs.enumerated() where sg.0 <= t { idx = j }
            let img = frame(segs[idx].1, t - segs[idx].0)
            if values.last !== img { values.append(img); times.append(NSNumber(value: t / dur)) }
            t += step
        }
        let a = CAKeyframeAnimation(keyPath: "contents")
        a.values = values
        a.keyTimes = times
        a.calculationMode = .discrete
        a.duration = dur
        group(body, dur, [a], key: key)
    }

    /// Discrete facing changes over the act: (time, facesLeft).
    private func facing(_ c: CALayer, _ frames: [(Double, Bool)], _ dur: Double) {
        guard let rig = c.sublayers?.first(where: { $0.name == "rig" }) else { return }
        group(rig, dur, [kf("transform.scale.x", frames.map { ($0.0, $0.1 ? -1.0 : 1.0) }, dur, discrete: true)], key: "face")
    }

    // MARK: - Sound & voice

    private func sfx(_ name: String, at t: Double = 0, volume: Float = 1) {
        guard sfxOn else { return }
        let gen = generation
        let fire = { [weak self] in
            guard let self, self.generation == gen, self.sfxOn,
                  let s = self.sounds[name]?.copy() as? NSSound else { return }
            s.volume = volume
            self.playingSounds.removeAll { !$0.isPlaying }
            self.playingSounds.append(s)
            s.play()
        }
        if t <= 0 { fire() } else { DispatchQueue.main.asyncAfter(deadline: .now() + t, execute: fire) }
    }

    private func line(_ l: Line) -> Phrase {
        phrases?.random(l, lang) ?? defaultPhrases[lang]?[l]?.first ?? Phrase(text: "💀")
    }

    /// Text the voice should read: emoji and symbols removed.
    static func speakable(_ text: String) -> String {
        var scalars = String.UnicodeScalarView()
        for u in text.unicodeScalars {
            let p = u.properties
            if p.isEmojiPresentation || u.value == 0xFE0F || u.value == 0x200D || p.generalCategory == .otherSymbol { continue }
            if p.isEmoji && !(u.value < 0x80) { continue }
            scalars.append(u)
        }
        return String(scalars).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func utterance(_ spoken: String) -> AVSpeechUtterance? {
        guard let voice = Voices.best(lang, preferred: voiceID) else { return nil }
        let u = AVSpeechUtterance(string: spoken)
        u.voice = voice
        u.pitchMultiplier = pitch
        u.rate = rate
        u.volume = 0.9
        return u
    }

    private func say(_ phrase: Phrase, at t: Double) {
        let spoken = Stage.speakable(phrase.spoken)
        guard voiceOn, !spoken.isEmpty else { return }
        let gen = generation
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, t)) { [weak self] in
            guard let self, self.generation == gen, self.voiceOn, let u = self.utterance(spoken) else { return }
            self.synth.stopSpeaking(at: .immediate)
            self.synth.speak(u)
        }
    }

    /// Speaks right away (used by the phrase editor's ▶︎ button), even while he's hidden.
    func preview(_ text: String) {
        let spoken = Stage.speakable(text)
        guard !spoken.isEmpty, let u = utterance(spoken) else { return }
        synth.stopSpeaking(at: .immediate)
        synth.speak(u)
    }

    // MARK: - Bubbles & particles

    /// Speech bubble whose tail points at `anchor`; also spoken aloud.
    private func bubble(_ phrase: Phrase, near anchor: CGPoint, from t0: Double, to t1: Double,
                        fontSize: CGFloat = 20, tailLeft: Bool = true, speak: Bool = true) {
        if speak { say(phrase, at: t0) }
        guard bubblesOn else { return }
        let text = phrase.text
        let rtl = text.unicodeScalars.contains { (0x0600...0x06FF).contains($0.value) }
        let font = NSFont.systemFont(ofSize: fontSize, weight: .bold)
        let para = NSMutableParagraphStyle()
        para.alignment = .center
        para.baseWritingDirection = rtl ? .rightToLeft : .leftToRight
        let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor(calibratedWhite: 0.12, alpha: 1), .paragraphStyle: para]
        let str = NSAttributedString(string: text, attributes: attrs)
        let maxW: CGFloat = 300
        let tb = str.boundingRect(with: CGSize(width: maxW, height: 400), options: [.usesLineFragmentOrigin, .usesFontLeading])
        let pad: CGFloat = 16, tail: CGFloat = 14
        let size = CGSize(width: ceil(tb.width) + pad * 2, height: ceil(tb.height) + pad * 1.4 + tail)
        guard let img = render(size, scale: scale, { r in
            let body = CGRect(x: 2, y: tail, width: r.width - 4, height: r.height - tail - 2)
            let path = NSBezierPath(roundedRect: body, xRadius: 18, yRadius: 18)
            let tx = tailLeft ? body.minX + 30 : body.maxX - 30
            let t = NSBezierPath()
            t.move(to: CGPoint(x: tx - 10, y: tail + 1))
            t.line(to: CGPoint(x: tx + (tailLeft ? -14 : 14), y: 1))
            t.line(to: CGPoint(x: tx + 10, y: tail + 1))
            t.close()
            path.append(t)
            NSColor.white.setFill(); path.fill()
            NSColor(calibratedRed: 0.10, green: 0.62, blue: 0.56, alpha: 1).setStroke()
            path.lineWidth = 3; path.stroke()
            NSColor.white.setFill()
            NSBezierPath(rect: CGRect(x: tx - 8.5, y: tail - 1, width: 17, height: 5)).fill()
            str.draw(with: CGRect(x: pad, y: tail + pad * 0.7, width: r.width - pad * 2, height: tb.height),
                     options: [.usesLineFragmentOrigin, .usesFontLeading])
        }) else { return }

        let l = CALayer()
        l.contents = img
        l.contentsScale = scale
        l.bounds = CGRect(origin: .zero, size: size)
        l.anchorPoint = CGPoint(x: tailLeft ? 30 / size.width : 1 - 30 / size.width, y: 0)
        var p = CGPoint(x: anchor.x, y: anchor.y)
        let leftEdge = p.x - l.anchorPoint.x * size.width
        if leftEdge < 8 { p.x += 8 - leftEdge }
        let rightEdge = p.x + (1 - l.anchorPoint.x) * size.width
        if rightEdge > W - 8 { p.x -= rightEdge - (W - 8) }
        p.y = min(max(p.y, 8), H - size.height - 8)
        l.position = p
        l.opacity = 0
        root.addSublayer(l)
        let d = t1 + 0.01
        group(l, d, [
            kf("opacity", [(0, 0), (t0, 0), (t0 + 0.12, 1), (t1 - 0.15, 1), (t1, 0)], d, ease: linear),
            kf("transform.scale", [(0, 0.3), (t0, 0.3), (t0 + 0.18, 1.08), (t0 + 0.3, 1), (t1 - 0.15, 1), (t1, 0.6)], d),
        ])
    }

    /// Floating emoji particle.
    private func emoji(_ s: String, at p: CGPoint, start: Double, life: Double = 1.4,
                       rise: CGFloat = 90, size: CGFloat = 30, drift: CGFloat = 0) {
        let font = NSFont.systemFont(ofSize: size)
        let str = NSAttributedString(string: s, attributes: [.font: font])
        let sz = str.size()
        let box = CGSize(width: ceil(sz.width) + 4, height: ceil(sz.height) + 4)
        guard let img = render(box, scale: scale, { _ in str.draw(at: CGPoint(x: 2, y: 2)) }) else { return }
        let l = CALayer()
        l.contents = img
        l.contentsScale = scale
        l.bounds = CGRect(origin: .zero, size: box)
        l.position = p
        l.opacity = 0
        root.addSublayer(l)
        let d = start + life
        group(l, d, [
            kf("opacity", [(0, 0), (start, 0), (start + 0.15, 1), (d - 0.35, 1), (d, 0)], d, ease: linear),
            kf("position", [(0, P(p.x, p.y)), (start, P(p.x, p.y)), (d, P(p.x + drift, p.y + rise))], d, ease: easeOut),
            kf("transform.scale", [(0, 0.4), (start, 0.4), (start + 0.25, 1.1), (d, 0.9)], d),
            kf("transform.rotation.z", [(0, 0.0), (start, 0.0), (d, Double(rnd(-0.6, 0.6)))], d),
        ])
    }

    /// A wiggle around `base`, used for waving / giggling.
    private func wiggle(base: Double = 0, from a: Double, to b: Double, amp: Double = 0.08, period: Double = 0.4) -> [(Double, Any)] {
        var f: [(Double, Any)] = [(a, base)]
        var t = a + period / 2, s = 1.0
        while t < b - period / 2 { f.append((t, base + amp * s)); s = -s; t += period / 2 }
        f.append((b, base))
        return f
    }

    /// Body bob + lean for a run between t0 and t1, with footstep sounds.
    private func runFrames(from t0: Double, to t1: Double, dir: CGFloat, period p: Double = 0.36,
                           hop: CGFloat = 0.07, steps: Bool = true) -> (ys: [(Double, Any)], rs: [(Double, Any)]) {
        var ys: [(Double, Any)] = [], rs: [(Double, Any)] = []
        var t = t0, up = false
        while t < t1 {
            ys.append((t, floorY + (up ? h * hop : 0)))
            rs.append((t, Double(-dir) * (0.1 + (up ? 0.04 : -0.02))))
            if !up && steps { sfx("step", at: t, volume: 0.35) }
            up.toggle(); t += p / 4
        }
        ys.append((t1, floorY)); rs.append((t1, Double(-dir) * 0.1))
        return (ys, rs)
    }

    /// His real bones (separate layers) fly apart from a standing figure at x, pile up, then fly back.
    private func crumble(x: CGFloat, breakT: Double, landT: Double, rebuildT: Double, backT: Double, d: Double) {
        let bonePieces = loadBonePieces()
        guard !bonePieces.isEmpty else { return }
        let cellBottom = floorY - h * Stage.footFromBottom / Stage.cellH
        for (i, piece) in bonePieces.enumerated() {
            let ax = piece.pivot.x / Stage.cellW, ay = 1 - piece.pivot.y / Stage.cellH
            let home = CGPoint(x: x + (ax - 0.5) * w, y: cellBottom + ay * h)
            let l = CALayer()
            l.bounds = CGRect(x: 0, y: 0, width: w, height: h)
            l.anchorPoint = CGPoint(x: ax, y: ay)
            l.position = home
            l.contents = piece.img
            l.contentsScale = scale
            l.contentsGravity = .resize
            l.minificationFilter = .trilinear
            l.opacity = 0
            root.addSublayer(l)
            let isSkull = i == bonePieces.count - 1
            let pile = CGPoint(x: home.x + rnd(-w * 0.85, w * 0.85), y: floorY + h * (isSkull ? 0.1 : rnd(0.01, 0.06)))
            let pop = CGPoint(x: (home.x + pile.x) / 2, y: max(home.y, pile.y) + h * rnd(0.1, 0.45))
            let spinA = isSkull ? Double(rnd(-0.5, 0.5)) : Double(rnd(-3.5, 3.5))
            let stagger = Double.random(in: 0...0.08) + (1 - Double(ay)) * 0.1
            let fall = breakT + stagger, land = landT + stagger
            let back0 = rebuildT + Double(i) * 0.02
            group(l, d, [
                kf("opacity", [(0, 0.0), (breakT, 1.0), (backT, 0.0), (d, 0.0)], d, discrete: true),
                kf("position", [(0, P(home.x, home.y)), (breakT, P(home.x, home.y)), (fall + (land - fall) * 0.4, P(pop.x, pop.y)),
                                (land, P(pile.x, pile.y)), (land + 0.12, P(pile.x, pile.y + h * 0.05)), (land + 0.24, P(pile.x, pile.y)),
                                (back0, P(pile.x, pile.y)), (back0 + (backT - back0) * 0.5, P((pile.x + home.x) / 2, max(home.y, pile.y) + h * 0.25)),
                                (backT, P(home.x, home.y)), (d, P(home.x, home.y))], d),
                kf("transform.rotation.z", [(0, 0.0), (breakT, 0.0), (land, spinA), (back0, spinA), (backT, 0.0), (d, 0.0)], d),
            ])
        }
        sfx("crumble", at: breakT)
        sfx("rattle", at: rebuildT, volume: 0.8)
    }

    // MARK: - Acts

    private func peekBottom() -> Double {
        let d = 4.4
        let x = rnd(w, W - w)
        let c = makeBones(facingLeft: Bool.random())
        let y0 = h * Stage.footFromBottom / Stage.cellH          // cell bottom on the screen edge
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, y0), (3.85, y0), (4.25, y0 - h * 0.4), (d, y0 - h * 0.4)], d, ease: easeIn),
            kf("transform.rotation.z", [(0, 0.0)] + wiggle(from: 0.8, to: 3.4, amp: 0.04, period: 0.9) + [(d, 0.0)], d),
        ])
        limbs(c, [(0, .peekUp), (3.6, .peekDown)], d)
        bubble(line(.peek), near: CGPoint(x: x + w * 0.3, y: h * 0.64), from: 0.7, to: 3.4)
        sfx("pop", at: 0.2)
        return d
    }

    private func runAcross() -> Double {
        let right = Bool.random()
        let dir: CGFloat = right ? 1 : -1
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let d = Double((W + 2 * w) / 820)
        let c = makeBones(facingLeft: !right)
        let f = runFrames(from: 0, to: d, dir: dir)
        group(c, d, [
            kf("position.x", [(0, x0), (d, x1)], d, ease: linear),
            kf("position.y", f.ys, d, ease: easeOut),
            kf("transform.rotation.z", f.rs, d),
        ])
        limbs(c, [(0, .run(0.36))], d)
        for i in 1...6 {
            let ti = d * Double(i) / 7
            let px = x0 + (x1 - x0) * CGFloat(ti / d) - dir * w * 0.35
            emoji("💨", at: CGPoint(x: px, y: floorY + 12), start: ti, life: 0.7, rise: 18, size: 26, drift: -dir * 30)
        }
        sfx("whoosh", at: 0.05, volume: 0.6)
        return d
    }

    private func sidePeek() -> Double {
        let d = 4.0
        let fromLeft = Bool.random()
        let s: CGFloat = fromLeft ? 1 : -1
        let y = rnd(H * 0.2, H * 0.55)
        let lean = Double(-s) * 0.5
        let hidden = fromLeft ? -w - h * 0.6 : W + w + h * 0.6
        let peek = fromLeft ? -w * 0.05 : W + w * 0.05
        let c = makeBones(facingLeft: !fromLeft)
        group(c, d, [
            kf("position.y", [(0, y), (d, y)], d),
            kf("position.x", [(0, hidden), (0.5, peek + s * 12), (0.65, peek), (3.2, peek), (3.8, hidden), (d, hidden)], d),
            kf("transform.rotation.z", [(0, lean)] + wiggle(base: lean, from: 0.7, to: 3.0, amp: 0.05, period: 0.7) + [(d, lean)], d),
        ])
        limbs(c, [(0, .idle), (0.6, .wave), (3.1, .idle)], d)
        let head = CGPoint(x: peek + s * sin(0.5) * h * 0.85, y: y + cos(0.5) * h * 0.85)
        bubble(line(.sidePeek),
               near: CGPoint(x: head.x + s * 50, y: head.y + 10), from: 0.8, to: 3.1, tailLeft: fromLeft)
        sfx("pop", at: 0.3)
        return d
    }

    private func dropIn() -> Double {
        let d = 3.6
        let x = rnd(w, W - w)
        let c = makeBones(facingLeft: Bool.random())
        let top = H + 40
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, top), (0.6, floorY), (0.75, floorY), (0.9, floorY + h * 0.08), (1.0, floorY), (2.6, floorY), (2.75, floorY), (3.3, top + h), (d, top + h)], d, ease: easeIn),
            kf("transform.scale.y", [(0, 1.15), (0.58, 1.15), (0.68, 0.72), (0.82, 1.08), (1.0, 1.0), (2.55, 1.0), (2.7, 0.8), (2.85, 1.15), (d, 1.1)], d),
            kf("transform.scale.x", [(0, 0.9), (0.58, 0.9), (0.68, 1.2), (0.82, 0.95), (1.0, 1.0), (2.55, 1.0), (2.7, 1.12), (2.85, 0.9), (d, 0.9)], d),
            kf("transform.rotation.z", [(0, 0.0)] + wiggle(from: 1.05, to: 2.5, amp: 0.05, period: 0.8) + [(d, 0.0)], d),
        ])
        limbs(c, [(0, .flail), (0.7, .idle), (1.0, .wave), (2.6, .idle), (2.8, .flail)], d)
        bubble(line(.drop),
               near: CGPoint(x: x + w * 0.3, y: floorY + h + 4), from: 1.0, to: 2.6)
        emoji("💥", at: CGPoint(x: x - w * 0.4, y: floorY + 10), start: 0.6, life: 0.6, rise: 20, size: 34)
        sfx("slide", at: 0, volume: 0.7)
        sfx("boing", at: 0.6)
        sfx("slideup", at: 2.75, volume: 0.7)
        return d
    }

    private func dance() -> Double {
        let d = 5.4
        let x = W / 2 + rnd(-W * 0.25, W * 0.25)
        let c = makeBones()
        let hid = floorY - h - 30
        let beat = 0.3
        var ys: [(Double, Any)] = [(0, hid), (0.5, floorY)]
        var rs: [(Double, Any)] = [(0, 0.0), (0.6, 0.0)]
        var t = 0.6, k = 0
        while t < 4.5 {
            ys.append((t + beat / 2, floorY + h * 0.08)); ys.append((t + beat, floorY))
            rs.append((t + beat, (k % 2 == 0 ? 1.0 : -1.0) * 0.18))
            if k % 2 == 0 { sfx("step", at: t + beat, volume: 0.4) }
            t += beat; k += 1
        }
        ys += [(4.7, floorY), (5.2, hid), (d, hid)]
        rs += [(4.6, 0.0), (d, 0.0)]
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", ys, d),
            kf("transform.rotation.z", rs, d),
        ])
        limbs(c, [(0, .idle), (0.6, .dance(beat)), (4.6, .wave)], d)
        var flips: [(Double, Bool)] = [(0, false)]
        var ft = 0.6, left = false
        while ft < 4.6 { left.toggle(); flips.append((ft, left)); ft += beat * 4 }
        flips.append((4.6, false))
        facing(c, flips, d)
        for i in 0..<9 {
            let st = 0.7 + Double(i) * 0.42
            emoji(["🎵", "🎶", "✨"][i % 3], at: CGPoint(x: x + rnd(-w, w), y: floorY + h * rnd(0.5, 1.0)), start: st, life: 1.3, rise: 80, size: 30, drift: rnd(-30, 30))
        }
        sfx("rattle", at: 0.6, volume: 0.6)
        sfx("rattle", at: 2.4, volume: 0.6)
        sfx("tada", at: 4.4)
        say(line(.dance), at: 0.5)
        return d
    }

    private func spin() -> Double {
        let d = 3.9
        let x = rnd(w * 1.2, W - w * 1.2)
        let dir = Bool.random() ? 1.0 : -1.0
        let c = makeBones(facingLeft: dir > 0)
        let hid = floorY - h - 30
        let peak = min(floorY + h * 1.1, H - h - 20)
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, hid), (0.5, floorY), (0.85, floorY), (1.25, peak), (1.65, floorY), (3.3, floorY), (3.8, hid), (d, hid)], d),
            kf("transform.scale.y", [(0, 1.0), (0.6, 1.0), (0.82, 0.75), (0.95, 1.12), (1.6, 1.0), (1.7, 0.78), (1.88, 1.05), (2.0, 1.0), (d, 1.0)], d),
            kf("transform.scale.x", [(0, 1.0), (0.6, 1.0), (0.82, 1.15), (0.95, 0.92), (1.6, 1.0), (1.7, 1.15), (1.88, 0.97), (2.0, 1.0), (d, 1.0)], d),
        ])
        limbs(c, [(0, .idle), (0.8, .twirl), (1.72, .rest), (1.8, .wave), (3.2, .idle)], d)
        bubble(line(.spin),
               near: CGPoint(x: x + w * 0.3, y: floorY + h + 4), from: 1.9, to: 3.2)
        for i in 0..<6 {
            let a = CGFloat(i) / 6 * 2 * .pi
            emoji("✨", at: CGPoint(x: x + cos(a) * w * 0.7, y: floorY + h * 0.5 + sin(a) * h * 0.5), start: 1.65, life: 0.9, rise: 30, size: 24)
        }
        sfx("boing", at: 0.85)
        sfx("whoosh", at: 0.95, volume: 0.7)
        sfx("tada", at: 1.65)
        sfx("sparkle", at: 1.7)
        return d
    }

    private func fallApart() -> Double {
        let d = 6.0
        let x = rnd(w * 1.5, W - w * 1.5)
        let c = makeBones()
        let hid = floorY - h - 30
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, hid), (0.5, floorY), (5.45, floorY), (5.9, hid), (d, hid)], d),
            kf("transform.rotation.z", [(0, 0.0)] + wiggle(from: 0.55, to: 1.3, amp: 0.04) + [(1.4, 0.0), (4.4, 0.0)] + wiggle(from: 4.45, to: 5.3, amp: 0.05) + [(d, 0.0)], d),
        ])
        // drawn bone-by-bone collapse → pile (skull looks around) → reassembly
        limbs(c, [(0, .idle), (0.5, .wave), (1.4, .collapse), (2.1, .pile), (3.7, .reassemble), (4.4, .wave), (5.3, .idle)], d)
        bubble(line(.oops), near: CGPoint(x: x + w * 0.3, y: floorY + h + 4), from: 0.6, to: 1.4)
        bubble(line(.back), near: CGPoint(x: x + w * 0.3, y: floorY + h + 4), from: 4.45, to: 5.35)
        emoji("🦴", at: CGPoint(x: x + w * 0.6, y: floorY + 30), start: 2.2, life: 1.0, rise: 50, size: 30)
        sfx("crumble", at: 1.5)
        sfx("rattle", at: 3.7, volume: 0.8)
        sfx("tada", at: 4.4)
        return d
    }

    private func moonwalk() -> Double {
        let right = Bool.random()
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let d = Double((W + 2 * w) / 380)
        let c = makeBones(facingLeft: !right)      // drawn facing left while sliding right
        let dir: Double = right ? 1 : -1
        var sy: [(Double, Any)] = [], ys: [(Double, Any)] = []
        var t = 0.0, k = 0
        while t < d {
            sy.append((t, k % 2 == 0 ? 1.0 : 0.96)); ys.append((t, floorY + (k % 2 == 0 ? 0 : 3)))
            if k % 2 == 0 { sfx("step", at: t, volume: 0.25) }
            t += 0.35; k += 1
        }
        sy.append((d, 1.0)); ys.append((d, floorY))
        group(c, d, [
            kf("position.x", [(0, x0), (d, x1)], d, ease: linear),
            kf("position.y", ys, d),
            kf("transform.scale.y", sy, d),
            kf("transform.rotation.z", [(0, dir * 0.06), (d, dir * 0.06)], d),
        ])
        limbs(c, [(0, .moonwalk)], d)
        for i in 0..<5 {
            let ti = d * (Double(i) + 0.5) / 5
            let px = x0 + (x1 - x0) * CGFloat(ti / d)
            emoji(["🎵", "🎶"][i % 2], at: CGPoint(x: px, y: floorY + h * 1.0), start: ti, life: 1.2, rise: 60, size: 26)
        }
        say(line(.moonwalk), at: 0.6)
        return d
    }

    private func tip() -> Double {
        let d = 5.6
        let onRight = Bool.random()
        let x = onRight ? W - w * 0.9 : w * 0.9
        let c = makeBones(facingLeft: onRight)
        let hid = -h - 30, up = -h * 0.1
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, hid), (0.5, up + h * 0.05), (0.7, up), (4.9, up), (5.5, hid), (d, hid)], d),
            kf("transform.rotation.z", [(0, 0.0)] + wiggle(from: 0.8, to: 1.8, amp: 0.05, period: 0.8) + [(d, 0.0)], d),
        ])
        limbs(c, [(0, .flail), (0.6, .wave), (1.4, .talk), (4.8, .idle)], d)
        bubble(line(.tip), near: CGPoint(x: x + (onRight ? -w * 0.25 : w * 0.25), y: up + h + 6),
               from: 0.8, to: 4.8, fontSize: 21, tailLeft: !onRight)
        sfx("pop", at: 0.3)
        return d
    }

    private func hopAcross() -> Double {
        let d = 3.8
        let right = Bool.random()
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let hops = 4
        let c = makeBones(facingLeft: !right)
        let path = CGMutablePath()
        path.move(to: CGPoint(x: x0, y: floorY))
        let peak = min(h * 1.3, H - floorY - h - 10)
        for i in 1...hops {
            let a = x0 + (x1 - x0) * CGFloat(i - 1) / CGFloat(hops)
            let b = x0 + (x1 - x0) * CGFloat(i) / CGFloat(hops)
            path.addQuadCurve(to: CGPoint(x: b, y: floorY), control: CGPoint(x: (a + b) / 2, y: floorY + peak * 2))
        }
        let pos = CAKeyframeAnimation(keyPath: "position")
        pos.path = path
        pos.calculationMode = .cubicPaced
        pos.duration = d
        var sy: [(Double, Any)] = [(0, 1.0)], sx: [(Double, Any)] = [(0, 1.0)], rz: [(Double, Any)] = [(0, 0.0)]
        let dir: Double = right ? -1 : 1
        let hopT = d / Double(hops)
        for i in 1..<hops {
            let lt = hopT * Double(i)
            sy += [(lt - 0.12, 1.1), (lt, 0.75), (lt + 0.12, 1.08)]
            sx += [(lt - 0.12, 0.93), (lt, 1.2), (lt + 0.12, 0.95)]
            rz += [(lt - 0.25, dir * 0.2), (lt, 0.0), (lt + 0.2, dir * -0.12)]
            sfx("boing", at: lt, volume: 0.7)
        }
        sy.append((d, 1.0)); sx.append((d, 1.0)); rz.append((d, 0.0))
        group(c, d, [pos, kf("transform.scale.y", sy, d), kf("transform.scale.x", sx, d), kf("transform.rotation.z", rz, d)])
        limbs(c, [(0, .run(hopT))], d)
        for i in 1..<hops {
            emoji("💫", at: CGPoint(x: x0 + (x1 - x0) * CGFloat(i) / CGFloat(hops), y: floorY + 8), start: hopT * Double(i), life: 0.6, rise: 25, size: 24)
        }
        sfx("boing", at: 0.0, volume: 0.7)
        say(line(.hop), at: 0.3)
        return d
    }

    private func closeUp() -> Double {
        let d = 3.8
        let x = W / 2, y = H / 2 - h * 0.7
        let c = makeBones(facingLeft: Bool.random())
        group(c, d, [
            kf("position", [(0, P(x, y)), (d, P(x, y))], d),
            kf("transform.scale", [(0, 0.05), (0.5, 1.6), (0.65, 1.45), (0.8, 1.5), (3.0, 1.5), (3.6, 0.01), (d, 0.01)], d),
            kf("opacity", [(0, 0.0), (0.25, 1.0), (3.4, 1.0), (3.6, 0.0), (d, 0.0)], d, ease: linear),
            kf("transform.rotation.z", [(0, -0.6), (0.5, 0.0)] + wiggle(from: 0.8, to: 2.9, amp: 0.04, period: 0.9) + [(3.6, 3.0), (d, 3.0)], d),
        ])
        limbs(c, [(0, .flail), (0.6, .wave), (1.3, .talk), (3.0, .flail)], d)
        bubble(line(.closeUp),
               near: CGPoint(x: x + w * 0.45, y: y + h * 1.5 + 6), from: 0.8, to: 3.0, fontSize: 24)
        sfx("pop", at: 0.1)
        sfx("whoosh", at: 3.0, volume: 0.6)
        return d
    }

    private func hangTop() -> Double {
        let d = 4.4
        let x = rnd(w * 1.2, W - w * 1.2)
        let c = makeBones(facingLeft: Bool.random())
        c.anchorPoint = CGPoint(x: 0.5, y: 1 - Stage.footFromBottom / Stage.cellH)   // drawn upside down, feet at the top
        let hid = H + h + 30, down = H + h * 0.02
        group(c, d, [
            kf("position.x", [(0, x), (d, x)], d),
            kf("position.y", [(0, hid), (0.55, down - h * 0.08), (0.75, down + h * 0.02), (0.9, down), (3.7, down), (4.3, hid), (d, hid)], d),
            kf("transform.rotation.z", [(0, 0.0)] + wiggle(from: 0.9, to: 3.6, amp: 0.12, period: 1.1) + [(d, 0.0)], d),
        ])
        limbs(c, [(0, .hang)], d)
        bubble(line(.hang), near: CGPoint(x: x + w * 0.55, y: down - h * 0.8), from: 1.0, to: 3.5)
        sfx("slide", at: 0, volume: 0.6)
        sfx("slideup", at: 3.65, volume: 0.6)
        return d
    }

    // MARK: - v3 moves

    /// Runs, his skull pops off and rolls away, he chases it headless, catches it and puts it back.
    private func headChase() -> Double {
        let right = Bool.random()
        let dir: CGFloat = right ? 1 : -1
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let v: CGFloat = 560
        let xa = right ? W * 0.22 : W * 0.78
        let ta = Double(abs(xa - x0) / v)
        let tp = ta + 0.68                                   // head-pop clip done
        let xb = xa + dir * w * 0.25
        // the loose skull
        let sk = makeFigure(facingLeft: !right)
        sk.anchorPoint = CGPoint(x: 0.5, y: 1 - 300 / Stage.cellH)   // spin around the skull's centre
        let rollR = h * 73 / Stage.cellH                          // skull radius
        let skullFloor = floorY + rollR                           // centre height when resting on the floor
        let t0 = ta + 0.42, tl = t0 + 0.45
        let s0 = CGPoint(x: xa + dir * w * 0.5, y: floorY + h * 0.85)
        let sl = CGPoint(x: xa + dir * w * 1.35, y: skullFloor)
        let xs = right ? W * 0.72 : W * 0.28
        let tr = tl + 0.25 + Double(abs(xs - sl.x) / 620)
        let xc = xs - dir * w * 0.02
        let tc = max(tp + Double(abs(xc - xb) / 470), tr + 0.35)
        let catchEnd = tc + 1.7
        let d = catchEnd + Double(abs(x1 - xc) / v)
        let turns = Double(abs(xs - sl.x) / rollR) * 0.6
        group(sk, d, [
            kf("opacity", [(0, 0.0), (t0, 1.0), (tc, 0.0), (d, 0.0)], d, discrete: true),
            kf("position", [(0, P(s0.x, s0.y)), (t0, P(s0.x, s0.y)), (t0 + 0.22, P((s0.x + sl.x) / 2, s0.y + h * 0.3)), (tl, P(sl.x, sl.y)),
                            (tl + 0.12, P(sl.x + dir * w * 0.15, sl.y + h * 0.12)), (tl + 0.25, P(sl.x + dir * w * 0.3, sl.y)),
                            (tr, P(xs, skullFloor)), (tr + 0.12, P(xs + dir * 6, skullFloor + 6)), (tr + 0.22, P(xs, skullFloor)), (d, P(xs, skullFloor))], d),
            kf("transform.rotation.z", [(0, 0.0), (t0, 0.0), (tr, Double(-dir) * turns), (tr + 0.22, Double(-dir) * (turns + 0.15)), (d, Double(-dir) * (turns + 0.15))], d),
        ])
        limbs(sk, [(0, .headRoll), (tr, .skull)], d)
        // the body
        let c = makeBones(facingLeft: !right)
        let fIn = runFrames(from: 0, to: ta, dir: dir, period: 0.34)
        let fChase = runFrames(from: tp, to: tc, dir: dir, period: 0.34)
        let fOut = runFrames(from: catchEnd, to: d, dir: dir, period: 0.34)
        let ys = fIn.ys + [(tp - 0.01, floorY)] + fChase.ys + [(catchEnd - 0.01, floorY)] + fOut.ys
        let rs = fIn.rs + [(ta + 0.1, 0.0), (tp - 0.01, 0.0)] + fChase.rs + [(tc + 0.1, 0.0), (catchEnd - 0.01, 0.0)] + fOut.rs
        group(c, d, [
            kf("position.x", [(0, x0), (ta, xa), (tp, xb), (tc, xc), (catchEnd, xc), (d, x1)], d, ease: linear),
            kf("position.y", ys, d, ease: easeOut),
            kf("transform.rotation.z", rs, d),
        ])
        limbs(c, [(0, .run(0.34)), (ta, .headPop), (tp, .headless), (tc, .headCatch), (tc + 0.85, .wave), (catchEnd, .run(0.34))], d)
        say(line(.headPop), at: ta + 0.35)
        emoji("😱", at: CGPoint(x: xa, y: floorY + h * 1.05), start: ta + 0.3, life: 1.0, rise: 40, size: 34)
        bubble(line(.headCatch), near: CGPoint(x: xc + w * 0.3, y: floorY + h + 4), from: tc + 0.7, to: catchEnd)
        sfx("pop", at: ta + 0.35)
        sfx("boing", at: tl, volume: 0.7)
        sfx("rattle", at: tl + 0.1, volume: 0.5)
        sfx("thud", at: tr, volume: 0.5)
        sfx("tada", at: tc + 0.6)
        return d
    }

    /// Walks in from an edge, does a stand-up performance (`segs` over `length` s), walks off the other side.
    private func visit(_ length: Double, _ segs: [(Double, Pose)], line l: Line?, bubble b: (Double, Double) = (0.2, 2.4),
                       extras: (CGFloat, Double) -> Void = { _, _ in }) -> Double {
        let right = Bool.random()
        let dir: CGFloat = right ? 1 : -1
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let spot = right ? rnd(W * 0.3, W * 0.55) : rnd(W * 0.45, W * 0.7)
        let v: CGFloat = 430
        let a = Double(abs(spot - x0) / v), e = a + length, d = e + Double(abs(x1 - spot) / v)
        let c = makeBones(facingLeft: !right)
        let fIn = runFrames(from: 0, to: a, dir: dir, period: 0.48, hop: 0.04)
        let fOut = runFrames(from: e, to: d, dir: dir, period: 0.48, hop: 0.04)
        group(c, d, [
            kf("position.x", [(0, x0), (a, spot), (e, spot), (d, x1)], d, ease: linear),
            kf("position.y", fIn.ys + [(e - 0.01, floorY)] + fOut.ys, d, ease: easeOut),
            kf("transform.rotation.z", fIn.rs + [(a + 0.12, 0.0), (e - 0.01, 0.0)] + fOut.rs, d),
        ])
        limbs(c, [(0, .walk(0.48))] + segs.map { (a + $0.0, $0.1) } + [(e, .walk(0.48))], d)
        if let l { bubble(line(l), near: CGPoint(x: spot + w * 0.3, y: floorY + h + 4), from: a + b.0, to: a + b.1) }
        extras(spot, a)
        return d
    }

    private func laugh() -> Double {
        visit(3.0, [(0, .laugh)], line: .laugh, bubble: (0.2, 2.8)) { x, a in
            sfx("giggle", at: a + 0.2); sfx("giggle", at: a + 1.5, volume: 0.8)
            for i in 0..<4 {
                emoji(["😂", "🤣"][i % 2], at: CGPoint(x: x + rnd(-w * 0.6, w * 0.6), y: floorY + h * rnd(0.6, 1.0)),
                      start: a + 0.3 + Double(i) * 0.6, life: 1.1, rise: 50, size: 28)
            }
        }
    }

    private func stretch() -> Double {
        visit(2.7, [(0, .stretch), (1.6, .idle)], line: .stretch, bubble: (0.3, 2.6)) { x, a in
            sfx("sparkle", at: a + 0.6, volume: 0.6)
            emoji("✨", at: CGPoint(x: x, y: floorY + h * 1.05), start: a + 0.6, life: 1.0, rise: 30, size: 26)
        }
    }

    private func drink() -> Double {
        visit(2.3, [(0, .drink), (1.25, .idle)], line: .drink, bubble: (0.1, 2.2)) { x, a in
            for i in 0..<3 {
                emoji("💧", at: CGPoint(x: x + rnd(-w * 0.2, w * 0.2), y: floorY + h * 0.55), start: a + 0.6 + Double(i) * 0.15,
                      life: 0.7, rise: -40, size: 20)
            }
            sfx("pop", at: a + 0.6, volume: 0.5)
        }
    }

    private func armWave() -> Double {
        visit(2.5, [(0, .armWave), (1.7, .wave)], line: .armWave, bubble: (0.2, 2.4)) { _, a in
            sfx("rattle", at: a + 0.1, volume: 0.6)
            sfx("rattle", at: a + 1.5, volume: 0.6)
        }
    }

    private func nap() -> Double {
        visit(4.2, [(0, .sleep), (3.5, .shrug)], line: .nap, bubble: (0.3, 2.4)) { x, a in
            for i in 0..<5 {
                emoji("💤", at: CGPoint(x: x + w * 0.25, y: floorY + h * 0.8), start: a + 0.4 + Double(i) * 0.6, life: 1.2, rise: 60, size: 24, drift: 30)
            }
            sfx("boing", at: a + 3.5, volume: 0.7)
        }
    }

    private func sneak() -> Double {
        let right = Bool.random()
        let x0 = right ? -w : W + w, x1 = right ? W + w : -w
        let d = Double((W + 2 * w) / 300)
        let c = makeBones(facingLeft: !right)
        var ys: [(Double, Any)] = []
        var t = 0.0, k = 0
        while t < d { ys.append((t, floorY + (k % 2 == 0 ? 0 : 4))); t += 0.4; k += 1 }
        ys.append((d, floorY))
        group(c, d, [
            kf("position.x", [(0, x0), (d, x1)], d, ease: linear),
            kf("position.y", ys, d),
        ])
        limbs(c, [(0, .sneak)], d)
        for i in 0..<3 {
            let ti = d * (Double(i) + 0.6) / 3.5
            emoji("🤫", at: CGPoint(x: x0 + (x1 - x0) * CGFloat(ti / d), y: floorY + h * 1.0), start: ti, life: 1.0, rise: 30, size: 26)
        }
        say(line(.sneak), at: 0.8)
        return d
    }

    // MARK: - Interaction (click = poke, drag = pick him up)

    /// Test hook (AZMOON_TEST=poke|drag): simulates the mouse on the skeleton's chest.
    func debugInteract(_ kind: String) {
        guard let pa = actor?.presentation() else { NSLog("AZTEST no actor"); return }
        let p = pa.convert(CGPoint(x: w * 0.55, y: h * 0.55), to: root.presentation() ?? root)
        NSLog("AZTEST point %@ hit=%d miss=%d", NSStringFromPoint(p), hit(p) ? 1 : 0, hit(CGPoint(x: p.x + w * 3, y: p.y + h)) ? 1 : 0)
        mouseDown(p)
        if kind == "poke" { mouseUp(p); return }
        for i in 1...30 {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.04) {
                let q = CGPoint(x: p.x + CGFloat(i) * 14, y: p.y + CGFloat(i) * 22)
                self.mouseDragged(q)
                if i == 30 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { self.mouseUp(q) } }
            }
        }
    }


    private func tick() {
        guard isPlaying, window.isVisible else { return }
        if dragging {
            // pendulum: swings opposite to how fast you move him, settles when you stop
            let target = Double(max(-0.75, min(0.75, -dragVel.dx * 0.0011)))
            dragRot += (target - dragRot) * 0.22
            dragVel.dx *= 0.82; dragVel.dy *= 0.82
            if let c = actor {
                CATransaction.begin(); CATransaction.setDisableActions(true)
                c.setValue(dragRot, forKeyPath: "transform.rotation.z")
                CATransaction.commit()
            }
            return
        }
        if pressed { return }
        let m = NSEvent.mouseLocation
        let p = CGPoint(x: m.x - window.frame.minX, y: m.y - window.frame.minY)
        let over = hit(p)
        if window.ignoresMouseEvents == over { window.ignoresMouseEvents = !over }
    }

    /// True when `p` (window coords) is over an opaque bit of the skeleton (with a little slack).
    private func hit(_ p: CGPoint) -> Bool {
        guard let a = actor, let pa = a.presentation(), pa.opacity > 0.5 else { return false }
        let rp = root.presentation() ?? root
        let lp = pa.convert(p, from: rp)
        guard lp.x > -12, lp.y > -12, lp.x < w + 12, lp.y < h + 12 else { return false }
        var x = lp.x
        if let rig = pa.sublayers?.first(where: { $0.name == "rig" }),
           let sx = (rig.value(forKeyPath: "transform.scale.x") as? NSNumber)?.doubleValue, sx < 0 { x = w - x }
        let aw = maskW, ah = maskH
        let slack = 10 * CGFloat(aw) / w
        let px = x / w * CGFloat(aw), py = (1 - lp.y / h) * CGFloat(ah)
        for (dx, dy) in [(0.0, 0.0), (1, 0), (-1, 0), (0, 1), (0, -1)] {
            let ix = Int(px + CGFloat(dx) * slack), iy = Int(py + CGFloat(dy) * slack)
            if ix >= 0, iy >= 0, ix < aw, iy < ah, alphaMask[iy * aw + ix] > 40 { return true }
        }
        return false
    }

    func mouseDown(_ p: CGPoint) {
        guard isPlaying, actor != nil else { return }
        pressed = true
        pressPoint = p
    }

    func mouseDragged(_ p: CGPoint) {
        guard pressed else { return }
        if !dragging, hypot(p.x - pressPoint.x, p.y - pressPoint.y) > 5 { startGrab(at: p) }
        guard dragging, let c = actor else { return }
        let now = CACurrentMediaTime()
        let dt = max(0.001, now - lastDragTime)
        dragVel = CGVector(dx: dragVel.dx * 0.5 + (p.x - lastDrag.x) / dt * 0.5,
                           dy: dragVel.dy * 0.5 + (p.y - lastDrag.y) / dt * 0.5)
        lastDrag = p; lastDragTime = now
        CATransaction.begin(); CATransaction.setDisableActions(true)
        c.position = p
        CATransaction.commit()
    }

    func mouseUp(_ p: CGPoint) {
        guard pressed else { return }
        pressed = false
        if dragging { release() } else { poke() }
    }

    private struct Snap { var pos: CGPoint; var rot: Double; var left: Bool }

    /// Stops whatever he's doing and returns where his feet are right now.
    private func freeze() -> Snap? {
        guard let a = actor, let pa = a.presentation() else { return nil }
        let rp = root.presentation() ?? root
        let feet = pa.convert(CGPoint(x: w / 2, y: 0), to: rp)
        let rot = (pa.value(forKeyPath: "transform.rotation.z") as? NSNumber)?.doubleValue ?? 0
        var left = false
        if let rig = pa.sublayers?.first(where: { $0.name == "rig" }),
           let sx = (rig.value(forKeyPath: "transform.scale.x") as? NSNumber)?.doubleValue { left = sx < 0 }
        generation += 1
        synth.stopSpeaking(at: .immediate)
        clear()
        return Snap(pos: feet, rot: rot, left: left)
    }

    /// Click: he reacts (giggle or a flip), then runs off the nearest edge.
    private func poke() {
        guard let st = freeze() else { return }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        let spot = CGPoint(x: min(max(st.pos.x, w * 0.7), W - w * 0.7), y: min(max(st.pos.y, floorY), H - h - 20))
        let c = makeBones(facingLeft: st.left)
        let dir: CGFloat = spot.x < W / 2 ? -1 : 1
        let exitX = dir < 0 ? -w : W + w
        let land = 0.3, r0 = land + 0.05
        let flip = Int.random(in: 0..<3) == 0
        let r1 = r0 + (flip ? 1.6 : 1.5)
        let runD = Double(abs(exitX - spot.x) / 950)
        let d = r1 + 0.2 + runD

        var ys: [(Double, Any)] = [(0, st.pos.y), (land, spot.y)]
        var rs: [(Double, Any)] = [(0, st.rot), (land, 0.0)]
        var sy: [(Double, Any)] = [(0, 1.0), (land, 1.0)]
        if flip {
            let top = min(spot.y + h * 0.9, H - h - 10)
            ys += [(r0 + 0.1, spot.y), (r0 + 0.45, top), (r0 + 0.8, spot.y), (r1 + 0.2, spot.y)]
            rs += [(r0 + 0.1, 0.0), (r0 + 0.8, Double(-dir) * 2 * .pi), (r1 + 0.2, Double(-dir) * 2 * .pi)]
            sy += [(r0 + 0.05, 0.8), (r0 + 0.15, 1.1), (r0 + 0.8, 1.0), (r0 + 0.88, 0.8), (r0 + 1.0, 1.0)]
            limbs(c, [(0, .flail), (r0 + 0.9, .wave), (r1 + 0.2, .run(0.34))], d)
            bubble(line(.pokeFlip), near: CGPoint(x: spot.x + w * 0.3, y: spot.y + h + 4), from: r0 + 0.85, to: r1 + 0.1)
            sfx("boing", at: r0 + 0.1); sfx("whoosh", at: r0 + 0.2, volume: 0.7); sfx("tada", at: r0 + 0.8)
        } else {
            ys += [(r1 + 0.2, spot.y)]
            rs += wiggle(from: r0, to: r1, amp: 0.09, period: 0.16)
            var k = 0, t = r0
            while t < r1 { sy.append((t, k % 2 == 0 ? 0.93 : 1.03)); t += 0.08; k += 1 }
            limbs(c, [(0, .flail), (r0, .shrug), (r0 + 1.0, .look), (r1, .run(0.34))], d)
            bubble(line(.poke),
                   near: CGPoint(x: spot.x + w * 0.3, y: spot.y + h + 4), from: r0, to: r1 + 0.1)
            sfx("giggle", at: r0 + 0.45)
            emoji(["😂", "💥", "❗️"].randomElement()!, at: CGPoint(x: spot.x - w * 0.5, y: spot.y + h * 0.8), start: r0, life: 0.9, rise: 40, size: 30)
        }
        let rf = runFrames(from: r1 + 0.2, to: d, dir: dir, period: 0.34)
        ys += rf.ys; rs += rf.rs
        sy.append((d, 1.0))
        group(c, d, [
            kf("position.x", [(0, st.pos.x), (land, spot.x), (r1 + 0.2, spot.x), (d, exitX)], d, ease: linear),
            kf("position.y", ys, d, ease: easeOut),
            kf("transform.rotation.z", rs, d),
            kf("transform.scale.y", sy, d),
        ])
        facing(c, [(0, st.left), (r1 + 0.2, dir < 0)], d)
        sfx("rattle", at: 0, volume: 0.6)
        finish(after: d)
    }

    /// Drag start: pick him up by the skull; he dangles and complains.
    private func startGrab(at p: CGPoint) {
        guard let st = freeze() else { return }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        dragging = true
        dragLeft = st.left
        dragRot = 0
        dragVel = .zero
        lastDrag = p
        lastDragTime = CACurrentMediaTime()
        let c = makeBones(facingLeft: st.left)
        c.anchorPoint = CGPoint(x: 0.5, y: 0.9)   // held by the top of the skull
        c.position = p
        limbs(c, [(0, .flail), (0.6, .dangle)], 120)
        window.ignoresMouseEvents = false
        sfx("yelp")
        sfx("slideup", at: 0.05, volume: 0.5)
        say(line(.grab), at: 0.25)
    }

    /// Drag end: he falls (thrown with your momentum), lands, gets dizzy, walks off.
    private func release() {
        guard dragging, let a = actor else { dragging = false; return }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        dragging = false
        let feet = a.convert(CGPoint(x: w / 2, y: 0), to: root)
        let rot = dragRot, left = dragLeft
        let vel = dragVel
        generation += 1
        clear()

        let c = makeBones(facingLeft: left)
        let start = CGPoint(x: feet.x, y: max(feet.y, floorY))
        let height = start.y - floorY
        let tf = max(0.15, sqrt(2 * Double(height) / 2600))
        let throwX = max(-1400, min(1400, vel.dx)) * CGFloat(tf) * 0.45
        let landX = min(max(start.x + throwX, w * 0.7), W - w * 0.7)
        let big = height > H * 0.4

        let crumbleBack = tf + 2.1
        let d0 = big ? crumbleBack + 0.15 : tf + 0.4          // dizzy starts
        let d1 = d0 + 1.9                                       // dizzy ends
        let dir: CGFloat = landX < W / 2 ? -1 : 1
        let exitX = dir < 0 ? -w : W + w
        let d = d1 + 0.1 + Double(abs(exitX - landX) / 700)

        var ys: [(Double, Any)] = [(0, start.y), (tf, floorY), (d1 + 0.1, floorY)]
        var rs: [(Double, Any)] = [(0, rot), (tf, 0.0)]
        rs += wiggle(from: d0, to: d1, amp: 0.1, period: 0.7)
        let rf = runFrames(from: d1 + 0.1, to: d, dir: dir, period: 0.5, hop: 0.04)
        ys += rf.ys; rs += rf.rs
        var anims: [CAAnimation] = [
            kf("position.x", [(0, start.x), (tf, landX), (d1 + 0.1, landX), (d, exitX)], d, ease: linear),
            kf("position.y", ys, d, ease: easeIn),
            kf("transform.rotation.z", rs, d),
            kf("transform.scale.y", [(0, 1.0), (tf, 1.0), (tf + 0.08, 0.7), (tf + 0.22, 1.08), (tf + 0.32, 1.0), (d, 1.0)], d),
            kf("transform.scale.x", [(0, 1.0), (tf, 1.0), (tf + 0.08, 1.2), (tf + 0.22, 0.95), (tf + 0.32, 1.0), (d, 1.0)], d),
        ]
        if big {
            anims.append(kf("opacity", [(0, 1.0), (tf, 0.0), (crumbleBack, 1.0), (d, 1.0)], d, discrete: true))
            crumble(x: landX, breakT: tf, landT: tf + 0.5, rebuildT: tf + 1.5, backT: crumbleBack, d: d)
        }
        group(c, d, anims)
        limbs(c, [(0, .flail), (max(0, tf - 0.15), .rest), (d0, .dizzy), (d1 + 0.1, .walk(0.5))], d)
        facing(c, [(0, left), (d1 + 0.1, dir < 0)], d)

        sfx("thud", at: tf)
        if !big { sfx("rattle", at: tf + 0.02, volume: 0.8) }
        sfx("dizzy", at: d0 + 0.1, volume: 0.8)
        for i in 0..<7 {
            let a = CGFloat(i) / 7 * 2 * .pi
            emoji(["💫", "⭐️"][i % 2], at: CGPoint(x: landX + cos(a) * w * 0.45, y: floorY + h * 0.95 + sin(a) * 18),
                  start: d0 + Double(i) * 0.12, life: 1.0, rise: 14, size: 22, drift: rnd(-10, 10))
        }
        bubble(line(big ? .broken : .dizzy),
               near: CGPoint(x: landX + w * 0.3, y: floorY + h + 4), from: d0 + 0.1, to: d1)
        finish(after: d)
    }
}
