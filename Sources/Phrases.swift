import Foundation
import AVFoundation

// MARK: - Language

enum Lang: String, CaseIterable, Identifiable {
    case ar, en
    var id: String { rawValue }
    var name: String { self == .ar ? "العربية" : "English" }
    var voicePrefix: String { rawValue }
}

/// UI language, set from Settings.
var appLang: Lang = .ar

/// Picks the string for the current UI language.
func L(_ ar: String, _ en: String) -> String { appLang == .ar ? ar : en }

// MARK: - Phrases

/// What appears in the speech bubble (`text`) and, optionally, a different spelling to speak
/// (`speech`), e.g. Arabic with full tashkeel so the voice pronounces it correctly.
struct Phrase: Codable, Hashable, Identifiable {
    var id = UUID()
    var text: String
    var speech: String = ""
    var spoken: String { speech.trimmingCharacters(in: .whitespaces).isEmpty ? text : speech }
}

/// Every situation in which عَظْمون says something.
enum Line: String, CaseIterable, Identifiable {
    case peek, sidePeek, drop, dance, spin, oops, back, moonwalk, hop, tip, closeUp, hang,
         poke, pokeFlip, grab, dizzy, broken,
         headPop, headCatch, laugh, stretch, drink, nap, sneak, armWave
    var id: String { rawValue }

    var title: String {
        switch self {
        case .peek:     return L("يطلّ من تحت", "Peeking from below")
        case .sidePeek: return L("يتلصّص من الجنب", "Peeking from the side")
        case .drop:     return L("ينزل من فوق", "Dropping in")
        case .dance:    return L("يرقص", "Dancing")
        case .spin:     return L("بعد القفزة واللفّة", "After the spin jump")
        case .oops:     return L("قبل ما يتفكّك", "Before falling apart")
        case .back:     return L("بعد ما يتركّب", "After reassembling")
        case .moonwalk: return L("مون ووك", "Moonwalk")
        case .hop:      return L("ينطّ", "Hopping")
        case .tip:      return L("نصائح الاستراحة", "Break tips")
        case .closeUp:  return L("يقرّب عليك", "Close-up")
        case .hang:     return L("معلّق من فوق", "Hanging from the top")
        case .poke:     return L("لما تضغط عليه", "When you click him")
        case .pokeFlip: return L("لما تضغط ويسوي شقلبة", "Click → flip")
        case .grab:     return L("لما تمسكه وتسحبه", "When you pick him up")
        case .dizzy:    return L("لما تفلته ويدوخ", "Dropped and dizzy")
        case .broken:   return L("لما ترميه من فوق ويتكسّر", "Thrown and broken")
        case .headPop:  return L("لما يطير راسه", "When his head pops off")
        case .headCatch: return L("لما يلقى راسه", "When he catches his head")
        case .laugh:    return L("يضحك", "Laughing")
        case .stretch:  return L("يتمطّى", "Stretching")
        case .drink:    return L("يشرب", "Drinking")
        case .nap:      return L("ينام", "Napping")
        case .sneak:    return L("يتسلّل", "Sneaking")
        case .armWave:  return L("يلوّح بذراعه المفكوكة", "Waving his detached arm")
        }
    }
}

private func P(_ t: String, _ s: String = "") -> Phrase { Phrase(text: t, speech: s) }

/// Built-in phrases. Arabic `speech` is written in clear, fully vowelled Arabic so the
/// system voice reads it properly; the bubble keeps the friendly dialect text.
let defaultPhrases: [Lang: [Line: [Phrase]]] = [
    .ar: [
        .peek: [P("بخ! 👀", "بَخّ!"), P("شو تسوّي؟ 🤭", "مَاذَا تَفْعَلُ؟"), P("سلامات! 👋", "أَهْلًا وَسَهْلًا!"), P("أنا هنا! 😁", "أَنَا هُنَا!")],
        .sidePeek: [P("كوكو! 🫣", "كُوكُو!"), P("شفتني؟ 😜", "هَلْ رَأَيْتَنِي؟"), P("لا تشوفني 🙈", "لا تَنْظُرْ إِلَيَّ!")],
        .drop: [P("هاي! 👋", "هَايْ!"), P("يا هلا! 🤗", "يَا هَلَا!"), P("وصلت! 🪂", "وَصَلْتُ!")],
        .dance: [P("يلا نرقص! 💃", "هَيَّا نَرْقُصْ!")],
        .spin: [P("تادااا! ✨", "تَادَا!"), P("شفت هالحركة؟ 😎", "هَلْ رَأَيْتَ هَذِهِ الْحَرَكَةَ؟")],
        .oops: [P("أوبس… 😅", "أُوبْس!")],
        .back: [P("رجعت! 😎", "رَجَعْتُ!")],
        .moonwalk: [P("هي هي! 🕺", "هِي هِي!")],
        .hop: [P("هوب! هوب! 🐸", "هُوبْ، هُوبْ!")],
        .tip: [
            P("اشرب مويه 💧 جسمك يشكرك", "اِشْرَبْ مَاءً، جِسْمُكَ يَشْكُرُكَ."),
            P("خذ نفس عميق… 🌬️ وطلّعه بهدوء", "خُذْ نَفَسًا عَمِيقًا، وَأَخْرِجْهُ بِهُدُوءٍ."),
            P("قوم تمطّى شوية 🙆", "قُمْ وَتَمَدَّدْ قَلِيلًا."),
            P("ريّح عيونك 👀 طالع بعيد ٢٠ ثانية", "أَرِحْ عَيْنَيْكَ، وَانْظُرْ بَعِيدًا عِشْرِينَ ثَانِيَةً."),
            P("أنت تبدع، كمّل! ✨", "أَنْتَ مُبْدِعٌ، اِسْتَمِرَّ!"),
            P("ابتسم شوي 😄", "اِبْتَسِمْ قَلِيلًا."),
            P("عدّل جلستك 🪑 ظهرك أمانة", "عَدِّلْ جَلْسَتَكَ، ظَهْرُكَ أَمَانَةٌ."),
            P("حرّك رقبتك يمين ويسار 🦴", "حَرِّكْ رَقَبَتَكَ يَمِينًا وَيَسَارًا."),
            P("خطوتين حول المكتب؟ 🚶", "اِمْشِ قَلِيلًا حَوْلَ الْمَكْتَبِ."),
            P("متى آخر مرة أكلت شي؟ 🍎", "مَتَى آخِرُ مَرَّةٍ أَكَلْتَ شَيْئًا؟"),
        ],
        .closeUp: [P("استراحة صغيرة؟ ☕", "اِسْتِرَاحَةٌ صَغِيرَةٌ؟"), P("كيف يومك؟ 🙂", "كَيْفَ يَوْمُكَ؟"), P("شغلك حلو، بس ريّح شوي 💛", "عَمَلُكَ رَائِعٌ، لَكِنِ اِرْتَحْ قَلِيلًا.")],
        .hang: [P("شي جديد؟ 🦇", "هَلْ مِنْ جَدِيدٍ؟"), P("منظرك من هنا غريب 🙃", "شَكْلُكَ غَرِيبٌ مِنْ هُنَا!"), P("أنا الخفّاش 🦇", "أَنَا الْخُفَّاشُ!")],
        .poke: [P("ههههه 😆", "هَا هَا هَا!"), P("دغدغة! 🤭", "دَغْدَغَة!"), P("لا تضغطني 😂", "لا تَضْغَطْ عَلَيَّ!"), P("آي! 🤕", "آيْ!"), P("وش فيك؟ 😳", "مَاذَا بِكَ؟"), P("هيييه! 😝", "هِيه!")],
        .pokeFlip: [P("يا سلام! 🤩", "يَا سَلَام!"), P("شفت؟ 😎", "هَلْ رَأَيْتَ؟"), P("هاه! 💪", "هَاه!")],
        .grab: [P("نزّلني! 😱", "أَنْزِلْنِي!"), P("وين رايحين؟ 😨", "إِلَى أَيْنَ نَذْهَبُ؟"), P("يا ويلي! 😵", "يَا وَيْلِي!"), P("بشويش علي! 🙏", "بِهُدُوءٍ مِنْ فَضْلِكَ!")],
        .dizzy: [P("دُخت… 😵‍💫", "دُخْتُ!"), P("آخ ظهري! 🦴", "آخ، ظَهْرِي!"), P("شوي شوي علي 😵", "بِهُدُوءٍ عَلَيَّ!")],
        .broken: [P("تكسّرت! 😵", "تَكَسَّرْتُ!"), P("عظامي!! 🦴", "عِظَامِي!"), P("مو مرة ثانية 😭", "لَيْسَ مَرَّةً أُخْرَى!")],
        .headPop: [P("راسي!! 😱", "رَأْسِي!"), P("استنّى يا راسي! 🏃", "اِنْتَظِرْ يَا رَأْسِي!")],
        .headCatch: [P("لقيته! 😅", "وَجَدْتُهُ!"), P("الحمد لله، رجع مكانه 😮‍💨", "اَلْحَمْدُ لِلَّهِ، عَادَ إِلَى مَكَانِهِ.")],
        .laugh: [P("هههههه 😂", "هَا هَا هَا هَا!"), P("ضحّكتني! 🤣", "أَضْحَكْتَنِي!")],
        .stretch: [P("تمطّى معي! 🙆", "تَمَدَّدْ مَعِي!"), P("آآه… أحسن 😌", "آه، أَفْضَلُ بِكَثِيرٍ.")],
        .drink: [P("اشرب مويه معي 💧", "اِشْرَبْ مَاءً مَعِي."), P("صحّة! 🥤", "صِحَّة!")],
        .nap: [P("خمس دقايق بس… 😴", "خَمْسُ دَقَائِقَ فَقَطْ."), P("قيلولة صغيرة 💤", "قَيْلُولَةٌ صَغِيرَةٌ.")],
        .sneak: [P("ششش… 🤫", "شُشْ!"), P("ما شفتني 🥷", "لَمْ تَرَنِي!")],
        .armWave: [P("شوف ذراعي! 🦴👋", "اُنْظُرْ إِلَى ذِرَاعِي!"), P("مرحبا بذراعي 😜", "مَرْحَبًا بِذِرَاعِي!")],
    ],
    .en: [
        .peek: [P("Boo! 👀"), P("Whatcha doing? 🤭"), P("Hey there! 👋"), P("I'm here! 😁")],
        .sidePeek: [P("Peekaboo! 🫣"), P("Did you see me? 😜"), P("Don't look! 🙈")],
        .drop: [P("Hi! 👋"), P("Hello hello! 🤗"), P("Landed! 🪂")],
        .dance: [P("Let's dance! 💃")],
        .spin: [P("Ta-daaa! ✨"), P("Did you see that move? 😎")],
        .oops: [P("Oops… 😅")],
        .back: [P("I'm back! 😎")],
        .moonwalk: [P("Hee-hee! 🕺")],
        .hop: [P("Hop! Hop! 🐸")],
        .tip: [
            P("Drink some water 💧"), P("Take a deep breath… 🌬️"), P("Stand up and stretch 🙆"),
            P("Rest your eyes 👀 look far away for 20 seconds"), P("You're doing great, keep going! ✨"),
            P("Smile a little 😄"), P("Fix your posture 🪑 your back will thank you"),
            P("Roll your neck left and right 🦴"), P("Walk around for a minute 🚶"), P("When did you last eat? 🍎"),
        ],
        .closeUp: [P("Quick break? ☕"), P("How's your day going? 🙂"), P("Great work — now rest a bit 💛")],
        .hang: [P("What's new? 🦇"), P("You look weird from up here 🙃"), P("I'm Bat-bones! 🦇")],
        .poke: [P("Hahaha 😆", "Ha ha ha!"), P("That tickles! 🤭"), P("Don't poke me 😂"), P("Ouch! 🤕"), P("What was that for? 😳"), P("Heeey! 😝")],
        .pokeFlip: [P("Woo-hoo! 🤩"), P("Did you see that? 😎"), P("Ha! 💪")],
        .grab: [P("Put me down! 😱"), P("Where are we going?! 😨"), P("Oh no no no! 😵"), P("Gently, please! 🙏")],
        .dizzy: [P("So dizzy… 😵‍💫"), P("Ow, my back! 🦴"), P("Easy on me 😵")],
        .broken: [P("I broke! 😵"), P("My bones!! 🦴"), P("Not again 😭")],
        .headPop: [P("My head!! 😱"), P("Come back, head! 🏃")],
        .headCatch: [P("Got it! 😅"), P("Phew, back where it belongs 😮‍💨")],
        .laugh: [P("Hahaha 😂"), P("You crack me up! 🤣")],
        .stretch: [P("Stretch with me! 🙆"), P("Ahh… much better 😌")],
        .drink: [P("Drink water with me 💧"), P("Cheers! 🥤")],
        .nap: [P("Just five minutes… 😴"), P("Tiny nap 💤")],
        .sneak: [P("Shhh… 🤫"), P("You didn't see me 🥷")],
        .armWave: [P("Look, my arm! 🦴👋"), P("Hi, with my arm 😜")],
    ],
]

// MARK: - Store (user edits persisted, defaults otherwise)

final class PhraseStore: ObservableObject {
    private let key = "phrases.v1"
    /// lang → line → phrases (only lines the user changed)
    @Published private(set) var custom: [String: [String: [Phrase]]] = [:]

    init() {
        if let data = UserDefaults.standard.data(forKey: key),
           let obj = try? JSONDecoder().decode([String: [String: [Phrase]]].self, from: data) { custom = obj }
    }

    func list(_ line: Line, _ lang: Lang) -> [Phrase] {
        custom[lang.rawValue]?[line.rawValue] ?? defaultPhrases[lang]?[line] ?? []
    }

    func isCustom(_ line: Line, _ lang: Lang) -> Bool { custom[lang.rawValue]?[line.rawValue] != nil }

    func set(_ line: Line, _ lang: Lang, _ phrases: [Phrase]) {
        custom[lang.rawValue, default: [:]][line.rawValue] = phrases
        save()
    }

    func reset(_ line: Line, _ lang: Lang) {
        custom[lang.rawValue]?[line.rawValue] = nil
        save()
    }

    func random(_ line: Line, _ lang: Lang) -> Phrase {
        let l = list(line, lang).filter { !$0.text.trimmingCharacters(in: .whitespaces).isEmpty }
        return l.randomElement() ?? defaultPhrases[lang]?[line]?.first ?? Phrase(text: "💀")
    }

    private func save() {
        if let data = try? JSONEncoder().encode(custom) { UserDefaults.standard.set(data, forKey: key) }
    }
}

// MARK: - Voices

enum Voices {
    /// Installed voices for a language, best quality first.
    static func available(_ lang: Lang) -> [AVSpeechSynthesisVoice] {
        AVSpeechSynthesisVoice.speechVoices()
            .filter { $0.language.hasPrefix(lang.voicePrefix) }
            .sorted { ($0.quality.rawValue, $0.name) > ($1.quality.rawValue, $1.name) }
    }

    static func best(_ lang: Lang, preferred id: String?) -> AVSpeechSynthesisVoice? {
        let all = available(lang)
        if let id, let v = all.first(where: { $0.identifier == id }) { return v }
        // skip novelty voices (Bells, Bubbles…) when picking a default
        let normal = all.filter { !$0.identifier.contains("speech.synthesis") && !$0.identifier.contains("eloquence") }
        return normal.first ?? all.first
    }

    static func label(_ v: AVSpeechSynthesisVoice) -> String {
        let q: String
        switch v.quality {
        case .premium:  q = L("ممتاز", "Premium")
        case .enhanced: q = L("محسّن", "Enhanced")
        default:        q = L("عادي", "Basic")
        }
        return "\(v.name) (\(v.language), \(q))"
    }

    /// Only the basic compact voice is installed → pronunciation will be poor.
    static func onlyBasic(_ lang: Lang) -> Bool {
        let a = available(lang)
        return !a.isEmpty && a.allSatisfy { $0.quality == .default }
    }
}
