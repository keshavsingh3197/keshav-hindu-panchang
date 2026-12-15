using System.Globalization;
using System.Text;
using HinduPanchang.Api.Models;

namespace HinduPanchang.Api.Services;

/// <summary>
/// Computes authentic Sidereal (Lahiri Chitrapaksha) 9-planet Gochar transits,
/// 12-Rashi daily/weekly/love/monthly/yearly forecasts with 6 life-dimension metrics,
/// and 108-syllable Vedic Avakahada Chakra name-to-Rashi auto-detection.
/// </summary>
public sealed class VedicRashifalService(VedicPanchangCalculator calculator)
{
    private const double Deg2Rad = Math.PI / 180.0;
    private const double Rad2Deg = 180.0 / Math.PI;
    private const double NakshatraSpanDeg = 360.0 / 27.0;
    private const double PadaSpanDeg = 360.0 / 108.0; // 3°20'

    private sealed record RashiProfile(
        string Key,
        int Index,
        string Symbol,
        string HindiName,
        string EnglishName,
        string RulerHi,
        string RulerEn,
        string RulerPlanetKey,
        string ElementHi,
        string ElementEn,
        string ElementColorHex,
        string Varna,
        string Vashya,
        string LuckyColorHi,
        string LuckyColorEn,
        string LuckyColorHex,
        int BaseLuckyNumber,
        string LuckyDayHi,
        string LuckyDayEn,
        string LuckyGemHi,
        string LuckyGemEn,
        IReadOnlyList<string> CompatibleKeys,
        string Mantra,
        string MantraMeaningEn,
        string RemedyHi,
        string RemedyEn,
        string[] SyllablesHi,
        string[] SyllablesEn);

    private static readonly RashiProfile[] RashiProfiles =
    [
        new("mesha", 0, "♈", "मेष", "Mesha (Aries)", "मंगल", "Mars", "mars", "अग्नि", "Fire", "#EF4444", "क्षत्रिय", "Chatushpada",
            "लाल / केसरिया", "Crimson Red", "#DC2626", 9, "मंगलवार", "Tuesday", "मूंगा", "Red Coral",
            ["simha", "dhanu", "mithuna"], "ॐ क्रां क्रीं क्रौं सः भौमाय नमः", "Salutations to radiant Mars for courage and clarity.",
            "हनुमान चालीसा का पाठ करें और लाल फल या गुड़ दान करें।", "Recite Hanuman Chalisa and offer jaggery or red fruits.",
            ["चू", "चे", "चो", "ला", "ली", "लू", "ले", "लो", "आ"], ["Chu", "Che", "Cho", "La", "Li", "Lu", "Le", "Lo", "A/Aa"]),
        new("vrishabha", 1, "♉", "वृषभ", "Vrishabha (Taurus)", "शुक्र", "Venus", "venus", "पृथ्वी", "Earth", "#10B981", "वैश्य", "Chatushpada",
            "सफेद / क्रीम", "Ivory White", "#F1F5F9", 6, "शुक्रवार", "Friday", "हीरा / ओपल", "Opal / Diamond",
            ["kanya", "makara", "karka"], "ॐ शुं शुक्राय नमः", "Salutations to Venus for harmony, grace, and prosperity.",
            "सफेद मिठाई या चावल का दान करें और श्री सूक्त सुनें।", "Offer white sweets/rice and listen to Sri Suktam.",
            ["ई", "ऊ", "ए", "ओ", "वा", "वी", "वू", "वे", "वो"], ["Ee", "Oo", "E", "O", "Va", "Vi", "Vu", "Ve", "Vo"]),
        new("mithuna", 2, "♊", "मिथुन", "Mithuna (Gemini)", "बुध", "Mercury", "mercury", "वायु", "Air", "#22C55E", "शूद्र", "Dwipada",
            "हरा / पन्ना", "Emerald Green", "#16A34A", 5, "बुधवार", "Wednesday", "पन्ना", "Emerald",
            ["tula", "kumbha", "simha"], "ॐ बुं बुधाय नमः", "Salutations to Mercury for intellect, speech, and balance.",
            "गणेश जी को दूर्वा अर्पित करें और हरी मूंग दान करें।", "Offer Durva grass to Lord Ganesha and green moong charity.",
            ["का", "की", "कू", "घ", "ङ", "छ", "के", "को", "हा"], ["Ka", "Ki", "Ku", "Gha", "Ng", "Chha", "Ke", "Ko", "Ha"]),
        new("karka", 3, "♋", "कर्क", "Karka (Cancer)", "चंद्र", "Moon", "moon", "जल", "Water", "#3B82F6", "ब्राह्मण", "Jalachara",
            "सफेद / मोती", "Pearl Silver", "#E2E8F0", 2, "सोमवार", "Monday", "मोती", "Natural Pearl",
            ["vrishchika", "meena", "vrishabha"], "ॐ सों सोमाय नमः", "Salutations to Moon for peace of mind and intuition.",
            "शिवलिंग पर जल और कच्चा दूध अर्पित करें।", "Offer water and milk abhishekam to Lord Shiva.",
            ["ही", "हू", "हे", "हो", "डा", "डी", "डू", "डे", "डो"], ["Hi", "Hu", "He", "Ho", "Da", "Di", "Du", "De", "Do"]),
        new("simha", 4, "♌", "सिंह", "Simha (Leo)", "सूर्य", "Sun", "sun", "अग्नि", "Fire", "#F59E0B", "क्षत्रिय", "Vanachara",
            "सुनहरा / नारंगी", "Sunburst Gold", "#EA580C", 1, "रविवार", "Sunday", "माणिक्य", "Ruby",
            ["mesha", "dhanu", "tula"], "ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः", "Salutations to Surya for vitality, leadership, and inner light.",
            "प्रातः उगते सूर्य को तांबे के लोटे से अर्घ्य दें।", "Offer morning Arghya to the rising Sun in copper.",
            ["मा", "मी", "मू", "मे", "मो", "टा", "टी", "टू", "टे"], ["Ma", "Mi", "Mu", "Me", "Mo", "Ta", "Ti", "Tu", "Te"]),
        new("kanya", 5, "♍", "कन्या", "Kanya (Virgo)", "बुध", "Mercury", "mercury", "पृथ्वी", "Earth", "#059669", "वैश्य", "Dwipada",
            "नीला-हरा / हरा", "Sage Green", "#10B981", 5, "बुधवार", "Wednesday", "पन्ना", "Emerald",
            ["vrishabha", "makara", "vrishchika"], "ॐ ब्रां ब्रीं ब्रौं सः बुधाय नमः", "Salutations to Mercury for precision, skill, and wisdom.",
            "गाय को हरा चारा खिलाएं और विघ्नहर्ता गणेश का स्मरण करें।", "Feed green fodder to cows and remember Lord Ganesha.",
            ["टो", "पा", "पी", "पू", "ष", "ण", "ठ", "पे", "पो"], ["To", "Pa", "Pi", "Pu", "Sha", "Na", "Tha", "Pe", "Po"]),
        new("tula", 6, "♎", "तुला", "Tula (Libra)", "शुक्र", "Venus", "venus", "वायु", "Air", "#EC4899", "शूद्र", "Dwipada",
            "सिल्वर / गुलाबी", "Rose Ivory", "#DB2777", 6, "शुक्रवार", "Friday", "ओपल / हीरा", "Opal",
            ["mithuna", "kumbha", "dhanu"], "ॐ द्रां द्रीं द्रौं सः शुक्राय नमः", "Salutations to Venus for harmony, fairness, and artistry.",
            "लक्ष्मी जी के समक्ष घी का दीपक जलाएं और मिश्री अर्पित करें।", "Light a ghee diya for Maa Lakshmi and practice gentle speech.",
            ["रा", "री", "रू", "रे", "रो", "ता", "ती", "तू", "ते"], ["Ra", "Ri", "Ru", "Re", "Ro", "Ta", "Ti", "Tu", "Te"]),
        new("vrishchika", 7, "♏", "वृश्चिक", "Vrishchika (Scorpio)", "मंगल", "Mars", "mars", "जल", "Water", "#B91C1C", "ब्राह्मण", "Keeta",
            "गहरा लाल / केसरिया", "Deep Saffron", "#C2410C", 9, "मंगलवार", "Tuesday", "मूंगा", "Red Coral",
            ["karka", "meena", "kanya"], "ॐ भौं भौमाय नमः", "Salutations to Mars for inner resilience and transformation.",
            "भगवान कार्तिकेय या हनुमान जी का स्मरण कर मसूर दान करें।", "Meditate on Hanuman/Kartikeya and offer red lentils.",
            ["तो", "ना", "नी", "नू", "ने", "नो", "या", "यी", "यू"], ["To", "Na", "Ni", "Nu", "Ne", "No", "Ya", "Yi", "Yu"]),
        new("dhanu", 8, "♐", "धनु", "Dhanu (Sagittarius)", "बृहस्पति", "Jupiter", "jupiter", "अग्नि", "Fire", "#D97706", "क्षत्रिय", "Chatushpada",
            "पीला / सुनहरा", "Saffron Yellow", "#CA8A04", 3, "गुरुवार", "Thursday", "पुखराज", "Yellow Sapphire",
            ["mesha", "simha", "tula"], "ॐ बृं बृहस्पतये नमः", "Salutations to Guru (Brihaspati) for dharma, luck, and wisdom.",
            "गुरुजनों का आशीर्वाद लें और चने की दाल या हल्दी दान करें।", "Respect mentors and offer yellow gram or turmeric.",
            ["ये", "यो", "भा", "भी", "भू", "धा", "फा", "ढा", "भे"], ["Ye", "Yo", "Bha", "Bhi", "Bhu", "Dha", "Pha", "Dha", "Bhe"]),
        new("makara", 9, "♑", "मकर", "Makara (Capricorn)", "शनि", "Saturn", "saturn", "पृथ्वी", "Earth", "#475569", "वैश्य", "Jalachara",
            "नीला / स्लेट", "Royal Slate", "#334155", 8, "शनिवार", "Saturday", "नीलम", "Blue Sapphire",
            ["vrishabha", "kanya", "meena"], "ॐ शं शनैश्चराय नमः", "Salutations to Shani Dev for discipline, patience, and justice.",
            "शनिवार को तिल के तेल का दीप पीपल के नीचे जलाएं।", "Light a sesame-oil diya near Peepal on Saturday.",
            ["भो", "जा", "जी", "खी", "खू", "खे", "खो", "गा", "गी"], ["Bho", "Ja", "Ji", "Khi", "Khu", "Khe", "Kho", "Ga", "Gi"]),
        new("kumbha", 10, "♒", "कुंभ", "Kumbha (Aquarius)", "शनि", "Saturn", "saturn", "वायु", "Air", "#2563EB", "शूद्र", "Dwipada",
            "नीला / बैंगनी", "Indigo Blue", "#1D4ED8", 8, "शनिवार", "Saturday", "नीलम", "Blue Sapphire",
            ["mithuna", "tula", "mesha"], "ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः", "Salutations to Shani for visionary service and steady growth.",
            "जरूरतमंदों को अन्न-जल या काले तिल का दान करें।", "Share food, water, or black sesame with those in need.",
            ["गू", "गे", "गो", "सा", "सी", "सू", "से", "सो", "दा"], ["Gu", "Ge", "Go", "Sa", "Si", "Su", "Se", "So", "Da"]),
        new("meena", 11, "♓", "मीन", "Meena (Pisces)", "बृहस्पति", "Jupiter", "jupiter", "जल", "Water", "#7C3AED", "ब्राह्मण", "Jalachara",
            "पीला / सुनहरा पीला", "Amber Gold", "#EAB308", 3, "गुरुवार", "Thursday", "पुखराज", "Yellow Sapphire",
            ["karka", "vrishchika", "vrishabha"], "ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः", "Salutations to Jupiter for grace, spirituality, and peace.",
            "विष्णु सहस्रनाम या गायत्री मंत्र का 11 बार जप करें।", "Chant Gayatri Mantra 11 times or Vishnu Sahasranama.",
            ["दी", "दू", "थ", "झ", "ञ", "दे", "दो", "चा", "ची"], ["Di", "Du", "Tha", "Jha", "Gya", "De", "Do", "Cha", "Chi"])
    ];

    private sealed record NakshatraMeta(
        int Index,
        string Hindi,
        string English,
        string LordHi,
        string LordEn,
        string Gana,
        string Nadi,
        string Yoni);

    private static readonly NakshatraMeta[] NakshatraTable =
    [
        new(0, "अश्विनी", "Ashwini", "केतु", "Ketu", "Deva", "Adi", "Ashwa"),
        new(1, "भरणी", "Bharani", "शुक्र", "Venus", "Manushya", "Madhya", "Gaja"),
        new(2, "कृत्तिका", "Krittika", "सूर्य", "Sun", "Rakshasa", "Antya", "Mesha"),
        new(3, "रोहिणी", "Rohini", "चंद्र", "Moon", "Manushya", "Antya", "Sarpa"),
        new(4, "मृगशिरा", "Mrigashira", "मंगल", "Mars", "Deva", "Madhya", "Sarpa"),
        new(5, "आर्द्रा", "Ardra", "राहु", "Rahu", "Manushya", "Adi", "Shwana"),
        new(6, "पुनर्वसु", "Punarvasu", "बृहस्पति", "Jupiter", "Deva", "Adi", "Marjara"),
        new(7, "पुष्य", "Pushya", "शनि", "Saturn", "Deva", "Madhya", "Mesha"),
        new(8, "आश्लेषा", "Ashlesha", "बुध", "Mercury", "Rakshasa", "Antya", "Marjara"),
        new(9, "मघा", "Magha", "केतु", "Ketu", "Rakshasa", "Antya", "Mushaka"),
        new(10, "पूर्वा फाल्गुनी", "Purva Phalguni", "शुक्र", "Venus", "Manushya", "Madhya", "Mushaka"),
        new(11, "उत्तरा फाल्गुनी", "Uttara Phalguni", "सूर्य", "Sun", "Manushya", "Adi", "Gau"),
        new(12, "हस्त", "Hasta", "चंद्र", "Moon", "Deva", "Adi", "Mahisha"),
        new(13, "चित्रा", "Chitra", "मंगल", "Mars", "Rakshasa", "Madhya", "Vyaghra"),
        new(14, "स्वाति", "Swati", "राहु", "Rahu", "Deva", "Antya", "Mahisha"),
        new(15, "विशाखा", "Vishakha", "बृहस्पति", "Jupiter", "Rakshasa", "Antya", "Vyaghra"),
        new(16, "अनुराधा", "Anuradha", "शनि", "Saturn", "Deva", "Madhya", "Mriga"),
        new(17, "ज्येष्ठा", "Jyeshtha", "बुध", "Mercury", "Rakshasa", "Adi", "Mriga"),
        new(18, "मूल", "Mula", "केतु", "Ketu", "Rakshasa", "Adi", "Shwana"),
        new(19, "पूर्वाषाढ़ा", "Purva Ashadha", "शुक्र", "Venus", "Manushya", "Madhya", "Vanara"),
        new(20, "उत्तराषाढ़ा", "Uttara Ashadha", "सूर्य", "Sun", "Manushya", "Antya", "Nakula"),
        new(21, "श्रवण", "Shravana", "चंद्र", "Moon", "Deva", "Antya", "Vanara"),
        new(22, "धनिष्ठा", "Dhanishta", "मंगल", "Mars", "Rakshasa", "Madhya", "Simha"),
        new(23, "शतभिषा", "Shatabhisha", "राहु", "Rahu", "Rakshasa", "Adi", "Ashwa"),
        new(24, "पूर्वा भाद्रपद", "Purva Bhadrapada", "बृहस्पति", "Jupiter", "Manushya", "Adi", "Simha"),
        new(25, "उत्तरा भाद्रपद", "Uttara Bhadrapada", "शनि", "Saturn", "Manushya", "Madhya", "Gau"),
        new(26, "रेवती", "Revati", "बुध", "Mercury", "Deva", "Antya", "Gaja")
    ];

    // Exact 108-Pada Avakahada Chakra table (27 Nakshatras x 4 Padas): Index = Nakshatra*4 + (Pada-1)
    private sealed record PadaMapping(
        int RashiIndex,
        int NakshatraIndex,
        int Pada,
        string SyllableHi,
        string SyllableEn,
        string[] DevanagariAliases,
        string[] RomanTokens);

    private static readonly PadaMapping[] Avakahada108 = BuildAvakahada108();

    public async Task<RashifalDashboardDto> BuildDashboardAsync(
        DateTime date,
        string location = "New Delhi, India",
        double? lat = null,
        double? lon = null,
        string? tz = null,
        CancellationToken ct = default)
    {
        var panchang = await calculator.CalculateForDateAsync(date, location, lat, lon, tz, ct);
        var jdSunrise = ToJulianDay(date.Date) + (6.0 - panchang.LocationMeta.EffectiveUtcOffsetHours) / 24.0;
        var planets = ComputeNavagrahaTransits(jdSunrise);

        // Weekly (Sun +3d), Monthly (+15d), and Yearly (+90d/+180d/+270d) snapshots give genuine Gochar motion
        var weekPlanets = ComputeNavagrahaTransits(jdSunrise + 3.5);
        var monthPlanets = ComputeNavagrahaTransits(jdSunrise + 15.0);
        var yearQuarterPlanets = ComputeNavagrahaTransits(jdSunrise + 120.0);

        var sunRashiIdx = ResolveRashiIndexFromName(panchang.SunSign);
        var moonRashiIdx = ResolveRashiIndexFromName(panchang.MoonSign);

        var forecasts = new List<RashiForecastDto>(12);
        foreach (var profile in RashiProfiles)
        {
            forecasts.Add(BuildRashiForecast(
                profile,
                panchang,
                moonRashiIdx,
                planets,
                weekPlanets,
                monthPlanets,
                yearQuarterPlanets));
        }

        return new RashifalDashboardDto(
            DateKey: date.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            FormattedDate: panchang.FormattedDate,
            Location: panchang.Location,
            Tithi: panchang.Tithi,
            Nakshatra: panchang.Nakshatra,
            Yoga: panchang.Yoga,
            Karana: panchang.Karana,
            Vaara: panchang.Vaara,
            SunSign: panchang.SunSign,
            MoonSign: panchang.MoonSign,
            SunSignIndex: sunRashiIdx,
            MoonSignIndex: moonRashiIdx,
            AbhijitMuhurat: panchang.AbhijitMuhurat,
            RahuKaal: panchang.RahuKaal,
            BrahmaMuhurat: panchang.BrahmaMuhurat,
            AyanamsaName: panchang.AyanamsaName,
            Planets: planets,
            Rashis: forecasts);
    }

    public static NameResolutionResultDto ResolveByName(string? rawName)
    {
        var clean = (rawName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(clean))
        {
            var fallback = Avakahada108[0];
            return ToResolutionDto(clean, false, string.Empty, fallback, "Fallback");
        }

        // Check Devanagari prefix first when Hindi script characters are present
        if (ContainsDevanagari(clean))
        {
            var (devaMatched, matchedToken, confidence) = MatchDevanagariName(clean);
            return ToResolutionDto(clean, true, matchedToken, devaMatched, confidence);
        }

        var (romanMatched, romanToken, romanConfidence) = MatchRomanName(clean);
        return ToResolutionDto(clean, true, romanToken, romanMatched, romanConfidence);
    }

    public static BirthRashiResolutionDto ResolveByBirthDate(DateTime birthDate, TimeSpan? birthTime = null, double utcOffsetHours = 5.5)
    {
        var effectiveTime = birthTime ?? TimeSpan.FromHours(12);
        var jd = ToJulianDay(birthDate.Date) + ((effectiveTime.TotalHours - utcOffsetHours) / 24.0);
        var snap = VedicPanchangCalculator.ComputeAstronomicalSnapshot(jd);

        var moonRashiIdx = (int)Math.Floor(snap.MoonNirayana / 30.0) % 12;
        var sunRashiIdx = (int)Math.Floor(snap.SunNirayana / 30.0) % 12;
        var padaGlobal = Math.Clamp((int)Math.Floor(snap.MoonNirayana / PadaSpanDeg), 0, 107);
        var nakIdx = padaGlobal / 4;
        var pada = (padaGlobal % 4) + 1;

        var moonProfile = RashiProfiles[moonRashiIdx];
        var sunProfile = RashiProfiles[sunRashiIdx];
        var nakMeta = NakshatraTable[nakIdx];

        return new BirthRashiResolutionDto(
            BirthDate: birthDate.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            BirthTime: $"{effectiveTime:hh\\:mm}",
            MoonRashiIndex: moonRashiIdx,
            MoonRashiKey: moonProfile.Key,
            MoonRashiHi: moonProfile.HindiName,
            MoonRashiEn: moonProfile.EnglishName,
            MoonSymbol: moonProfile.Symbol,
            NakshatraHi: nakMeta.Hindi,
            NakshatraEn: nakMeta.English,
            Pada: pada,
            SunRashiIndex: sunRashiIdx,
            SunRashiHi: sunProfile.HindiName,
            SunRashiEn: sunProfile.EnglishName,
            MethodNote: $"Sidereal Chandra Rashi ({snap.MoonNirayana:F2}°) • Lahiri Ayanamsa ({snap.AyanamsaDeg:F2}°)");
    }

    private static NameResolutionResultDto ToResolutionDto(
        string queryName,
        bool isResolved,
        string matchedToken,
        PadaMapping pada,
        string confidence)
    {
        var rashi = RashiProfiles[pada.RashiIndex];
        var nak = NakshatraTable[pada.NakshatraIndex];
        return new NameResolutionResultDto(
            QueryName: queryName,
            IsResolved: isResolved,
            MatchedToken: matchedToken,
            SyllableHi: pada.SyllableHi,
            SyllableEn: pada.SyllableEn,
            RashiIndex: rashi.Index,
            RashiKey: rashi.Key,
            HindiName: rashi.HindiName,
            EnglishName: rashi.EnglishName,
            Symbol: rashi.Symbol,
            RulerHi: rashi.RulerHi,
            RulerEn: rashi.RulerEn,
            NakshatraHi: nak.Hindi,
            NakshatraEn: nak.English,
            Pada: pada.Pada,
            NakshatraLordHi: nak.LordHi,
            NakshatraLordEn: nak.LordEn,
            Gana: nak.Gana,
            Nadi: nak.Nadi,
            Yoni: nak.Yoni,
            Varna: rashi.Varna,
            Confidence: confidence,
            ExplanationHi: isResolved
                ? $"'{queryName}' के प्रथम अक्षर '{pada.SyllableHi}' के अनुसार आपकी नाम राशि '{rashi.HindiName}', नक्षत्र '{nak.Hindi}' (चरण {pada.Pada}) व राशि स्वामी '{rashi.RulerHi}' हैं।"
                : "अपना नाम दर्ज करें ताकि अवकहड़ा चक्र से सटीक राशि व नक्षत्र स्वतः पहचाने जा सकें।",
            ExplanationEn: isResolved
                ? $"Opening syllable '{pada.SyllableEn}' maps '{queryName}' to '{rashi.EnglishName}', {nak.English} Pada {pada.Pada} (Lord: {rashi.RulerEn})."
                : "Type your name to detect your Vedic Naam Rashi and Birth Nakshatra Pada automatically.");
    }

    private static RashiForecastDto BuildRashiForecast(
        RashiProfile rashi,
        PanchangData panchang,
        int moonRashiIdx,
        IReadOnlyList<PlanetaryTransitDto> planetsToday,
        IReadOnlyList<PlanetaryTransitDto> planetsWeek,
        IReadOnlyList<PlanetaryTransitDto> planetsMonth,
        IReadOnlyList<PlanetaryTransitDto> planetsYear)
    {
        int moonHouse = ((moonRashiIdx - rashi.Index + 12) % 12) + 1;
        bool isShubhMoon = moonHouse is 1 or 3 or 6 or 7 or 10 or 11;

        var housePlanets = new List<RashiHousePlanetDto>(planetsToday.Count);
        foreach (var p in planetsToday)
        {
            int house = ((p.RashiIndex - rashi.Index + 12) % 12) + 1;
            var (tone, effHi, effEn) = EvaluatePlanetHouseImpact(p.Key, house, rashi.RulerPlanetKey);
            housePlanets.Add(new RashiHousePlanetDto(
                p.Key, p.ShortEn, p.ShortHi, p.NameEn, p.NameHi,
                house, p.RashiIndex, p.DegreeInSign,
                tone, effHi, effEn, p.ColorHex));
        }

        // Authentic Gochar scoring for all 6 life domains
        int loveScore = ComputeDomainScore(planetsToday, rashi, ["venus", "moon", "jupiter"], [1, 5, 7, 11], [4, 8, 12]);
        int careerScore = ComputeDomainScore(planetsToday, rashi, ["sun", "mercury", "jupiter", "saturn"], [3, 6, 10, 11], [8, 12]);
        int wealthScore = ComputeDomainScore(planetsToday, rashi, ["jupiter", "venus", "mercury"], [2, 5, 9, 11], [8, 12]);
        int healthScore = ComputeDomainScore(planetsToday, rashi, ["sun", "mars", "moon"], [1, 3, 6, 11], [4, 6, 8, 12]);
        int familyScore = ComputeDomainScore(planetsToday, rashi, ["moon", "jupiter", "venus"], [2, 4, 5, 9, 11], [8, 12]);
        int marriageScore = ComputeDomainScore(planetsToday, rashi, ["venus", "jupiter", "moon"], [1, 5, 7, 11], [6, 8, 12]);

        int overallScore = Math.Clamp((int)Math.Round(
            (loveScore + careerScore + wealthScore + healthScore + familyScore + marriageScore) / 6.0
            + (isShubhMoon ? 4 : -3)), 46, 97);

        string toneBadge = overallScore >= 76 ? "shubh" : overallScore >= 62 ? "balanced" : "caution";
        string badgeHi = toneBadge switch
        {
            "shubh" => "अत्यंत शुभ योग",
            "balanced" => "संतुलित व प्रगतिशील",
            _ => "संयम व धैर्य अपेक्षित"
        };
        string badgeEn = toneBadge switch
        {
            "shubh" => "Auspicious Alignment",
            "balanced" => "Balanced & Steady",
            _ => "Mindful Patience Advised"
        };

        var (houseLabelHi, houseLabelEn) = HouseMeaningLabel(moonHouse);

        var metrics = new List<RashiLifeMetricDto>
        {
            MakeMetric("love", "प्रेम आदि", "Love & Romance", "❤️", loveScore, "#EC4899",
                "भावनात्मक संवाद और अपनों के साथ मधुरता", "Emotional warmth & heartfelt connection"),
            MakeMetric("career", "व्यवसाय / करियर", "Career & Work", "💼", careerScore, "#2563EB",
                "कार्यक्षेत्र में निर्णय, फोकस और उन्नति", "Execution focus, growth & recognition"),
            MakeMetric("wealth", "धन-सम्पत्ति", "Wealth & Finance", "💰", wealthScore, "#D97706",
                "आय, निवेश और अनावश्यक व्यय नियंत्रण", "Cashflow, gains & mindful budgeting"),
            MakeMetric("health", "स्वास्थ्य", "Health & Vitality", "🩺", healthScore, "#16A34A",
                "शारीरिक ऊर्जा, विश्राम और संतुलित दिनचर्या", "Vitality, sleep quality & stress poise"),
            MakeMetric("family", "परिवार", "Family & Home", "🏡", familyScore, "#9333EA",
                "घरेलू सौहार्द, माता-पिता एवं बड़ों का सहयोग", "Domestic peace & elders' blessings"),
            MakeMetric("marriage", "वैवाहिक जीवन", "Marriage & Bond", "💍", marriageScore, "#EA580C",
                "जीवनसाथी से तालमेल और परस्पर विश्वास", "Partnership harmony & shared trust")
        };

        var timeframes = BuildTimeframes(
            rashi, panchang, moonHouse, isShubhMoon, overallScore, loveScore,
            planetsToday, planetsWeek, planetsMonth, planetsYear);

        int weekdayOffset = ((int)panchang.Date.DayOfWeek) % 3;
        int luckyNum = ((rashi.BaseLuckyNumber + weekdayOffset - 1) % 9) + 1;
        string bestWindow = panchang.AbhijitMuhurat.Contains("Avoided", StringComparison.OrdinalIgnoreCase)
            ? panchang.BrahmaMuhurat
            : panchang.AbhijitMuhurat;

        var (doHi, doEn, avoidHi, avoidEn) = BuildDoAndAvoid(moonHouse, panchang.RahuKaal, bestWindow);

        return new RashiForecastDto(
            Key: rashi.Key,
            Order: rashi.Index + 1,
            Symbol: rashi.Symbol,
            HindiName: rashi.HindiName,
            EnglishName: rashi.EnglishName,
            RulerHi: rashi.RulerHi,
            RulerEn: rashi.RulerEn,
            ElementHi: rashi.ElementHi,
            ElementEn: rashi.ElementEn,
            ElementColorHex: rashi.ElementColorHex,
            SyllablesHi: rashi.SyllablesHi,
            SyllablesEn: rashi.SyllablesEn,
            GocharHouseFromMoon: moonHouse,
            HouseLabelHi: houseLabelHi,
            HouseLabelEn: houseLabelEn,
            IsShubhChandrabalam: isShubhMoon,
            FavorabilityScore: overallScore,
            StatusBadgeHi: badgeHi,
            StatusBadgeEn: badgeEn,
            StatusTone: toneBadge,
            LuckyColorHi: rashi.LuckyColorHi,
            LuckyColorEn: rashi.LuckyColorEn,
            LuckyColorHex: rashi.LuckyColorHex,
            LuckyNumber: luckyNum,
            LuckyDayHi: rashi.LuckyDayHi,
            LuckyDayEn: rashi.LuckyDayEn,
            LuckyGemHi: rashi.LuckyGemHi,
            LuckyGemEn: rashi.LuckyGemEn,
            BestTimeWindow: bestWindow,
            CautionWindow: panchang.RahuKaal,
            CompatibleKeys: rashi.CompatibleKeys,
            Mantra: rashi.Mantra,
            MantraMeaningEn: rashi.MantraMeaningEn,
            RemedyHi: rashi.RemedyHi,
            RemedyEn: rashi.RemedyEn,
            DoHi: doHi,
            DoEn: doEn,
            AvoidHi: avoidHi,
            AvoidEn: avoidEn,
            Metrics: metrics,
            Timeframes: timeframes,
            HousePlanets: housePlanets);
    }

    private static RashiLifeMetricDto MakeMetric(
        string key, string labelHi, string labelEn, string icon, int score, string colorHex, string summaryHi, string summaryEn)
    {
        double stars = Math.Round((score / 100.0 * 4.5 + 0.5) * 2.0) / 2.0; // nearest 0.5 star from 1.0..5.0
        stars = Math.Clamp(stars, 1.5, 5.0);
        return new RashiLifeMetricDto(key, labelHi, labelEn, icon, score, stars, summaryHi, summaryEn, colorHex);
    }

    private static IReadOnlyDictionary<string, RashiTimeframeDto> BuildTimeframes(
        RashiProfile rashi,
        PanchangData panchang,
        int moonHouse,
        bool isShubhMoon,
        int overallScore,
        int loveScore,
        IReadOnlyList<PlanetaryTransitDto> todayPlanets,
        IReadOnlyList<PlanetaryTransitDto> weekPlanets,
        IReadOnlyList<PlanetaryTransitDto> monthPlanets,
        IReadOnlyList<PlanetaryTransitDto> yearPlanets)
    {
        var jupiterNow = todayPlanets.First(p => p.Key == "jupiter");
        var jupHouseNow = ((jupiterNow.RashiIndex - rashi.Index + 12) % 12) + 1;
        var saturnNow = todayPlanets.First(p => p.Key == "saturn");
        var satHouseNow = ((saturnNow.RashiIndex - rashi.Index + 12) % 12) + 1;
        var sunMonth = monthPlanets.First(p => p.Key == "sun");
        var sunHouseMonth = ((sunMonth.RashiIndex - rashi.Index + 12) % 12) + 1;
        var jupYear = yearPlanets.First(p => p.Key == "jupiter");
        var jupHouseYear = ((jupYear.RashiIndex - rashi.Index + 12) % 12) + 1;
        var venusWeek = weekPlanets.First(p => p.Key == "venus");
        var venHouseWeek = ((venusWeek.RashiIndex - rashi.Index + 12) % 12) + 1;

        var dailyHi = isShubhMoon
            ? $"आज {HiVaara(panchang.Vaara)} व {HiNakshatra(panchang.Nakshatra)} नक्षत्र में चंद्रमा आपकी राशि से भाव {moonHouse} में गोचर कर रहे हैं। आत्मविश्वास और कार्य-सिद्धि का शुभ योग है; गुरु ({jupiterNow.RashiNameHi}, भाव {jupHouseNow}) के सहयोग से महत्वपूर्ण पहल सफल होगी।"
            : $"आज चंद्रमा आपकी राशि से भाव {moonHouse} ({HiRashi(panchang.MoonSign)}) में हैं, अतः जल्दबाजी के बजाय धैर्य और शांत दिनचर्या अपनाएं। अभिजित समय को प्राथमिकता दें व अनावश्यक बहस टालें।";

        var dailyEn = isShubhMoon
            ? $"Moon transits your auspicious house {moonHouse} today on {panchang.Vaara} ({panchang.Nakshatra}). Supported by Jupiter in house {jupHouseNow}, take initiative during {panchang.AbhijitMuhurat}."
            : $"Moon traverses house {moonHouse} today. Favor calm pacing, reflective planning, and mindful communication while avoiding impulsive risks near {panchang.RahuKaal}.";

        var weekScore = ComputeDomainScore(weekPlanets, rashi, ["sun", "jupiter", "mercury", "venus"], [1, 3, 5, 7, 10, 11], [6, 8, 12]);
        var monthScore = ComputeDomainScore(monthPlanets, rashi, ["sun", "mars", "jupiter", "venus"], [1, 2, 5, 9, 10, 11], [4, 8, 12]);
        var yearScore = ComputeDomainScore(yearPlanets, rashi, ["jupiter", "saturn", "rahu"], [2, 3, 5, 6, 9, 10, 11], [4, 8, 12]);

        return new Dictionary<string, RashiTimeframeDto>(StringComparer.OrdinalIgnoreCase)
        {
            ["daily"] = new RashiTimeframeDto("daily", "आज का राशिफल", "Daily",
                $"आज का {rashi.HindiName} राशिफल ({HiTithi(panchang.Tithi)})", $"Daily {rashi.EnglishName} Forecast",
                dailyHi, dailyEn,
                $"राशि स्वामी {rashi.RulerHi} मंत्र: {rashi.Mantra}",
                $"Best momentum window: {panchang.AbhijitMuhurat}. Avoid decisions during Rahu Kaal ({panchang.RahuKaal}).",
                overallScore),

            ["weekly"] = new RashiTimeframeDto("weekly", "साप्ताहिक", "Weekly",
                $"{rashi.HindiName} साप्ताहिक गोचर सारांश", $"Weekly {rashi.EnglishName} Transit",
                $"इस सप्ताह शुक्र भाव {venHouseWeek} व बुध के प्रभाव से संवाद, टीमवर्क और मध्य सप्ताह के बाद नए अवसर प्रबल होंगे। वित्तीय लेन-देन लिखित में करें।",
                $"This week Venus in house {venHouseWeek} brings smoother collaboration, mid-week momentum in work, and warm social plans by the weekend.",
                "गुरुवार व शुक्रवार के मध्य महत्वपूर्ण बैठकें और परिवार संग समय तय करें।",
                "Anchor key meetings mid-week and review pending financial commitments before Friday.",
                weekScore),

            ["love"] = new RashiTimeframeDto("love", "प्रेम व वैवाहिक", "Love",
                $"{rashi.HindiName} प्रेम एवं दाम्पत्य दृष्टि", $"{rashi.EnglishName} Love & Compatibility",
                $"शुक्र और चंद्रमा की स्थिति प्रेम जीवन में पारदर्शिता व अपनापन बढ़ाती है। मित्र राशियाँ ({FormatCompatHi(rashi.CompatibleKeys)}) विशेष सहयोगी रहेंगी।",
                $"Venus and lunar aspect spotlight honest affection and shared plans. Natural harmony rises with {string.Join(", ", rashi.CompatibleKeys.Select(k => RashiProfiles.First(x => x.Key == k).EnglishName.Split(' ')[0]))}.",
                "छोटी बातों पर संदेह छोड़ें; साथ भोजन या शांत सैर से संबंध प्रगाढ़ होंगे।",
                "Listen deeply before reacting; small thoughtful gestures strengthen trust rapidly.",
                loveScore),

            ["monthly"] = new RashiTimeframeDto("monthly", "मासिक", "Monthly",
                $"{rashi.HindiName} मासिक सूर्य व ग्रह गोचर", $"{rashi.EnglishName} Monthly Outlook",
                $"आगामी 30 दिनों में सूर्य भाव {sunHouseMonth} में प्रवेश कर करियर, प्रतिष्ठा व स्वास्थ्य को दिशा देंगे; शनि (भाव {satHouseNow}) अनुशासन से स्थायी लाभ दिलाएंगे।",
                $"Over this solar month, Sun enters house {sunHouseMonth}, energizing visibility while Saturn in house {satHouseNow} rewards disciplined long-term effort.",
                "मास के शुक्ल पक्ष में नई शुरुआत, बचत योजना और स्वास्थ्य जांच पर ध्यान दें।",
                "Use the waxing Shukla Paksha fortnight for launches, savings reviews, and preventive wellness.",
                monthScore),

            ["yearly"] = new RashiTimeframeDto("yearly", $"वार्षिक {panchang.Date.Year}", $"Yearly {panchang.Date.Year}",
                $"{rashi.HindiName} वार्षिक राशिफल {panchang.Date.Year}", $"{rashi.EnglishName} Yearly {panchang.Date.Year}",
                $"{panchang.Date.Year} में बृहस्पति (गोचर भाव {jupHouseNow} से भाव {jupHouseYear}) शिक्षा, संपत्ति, परिवार व आध्यात्मिक उन्नति के दीर्घकालिक द्वार खोलेंगे, जबकि शनि (भाव {satHouseNow}) धैर्य की परीक्षा के बाद ठोस परिणाम देंगे।",
                $"Through {panchang.Date.Year}, Jupiter's progression across houses {jupHouseNow} -> {jupHouseYear} expands long-term learning, family blessings, and fortune, while Saturn in house {satHouseNow} matures career foundations.",
                $"वर्ष भर गुरु मंत्र व {rashi.RemedyHi}",
                $"Stay consistent with dharma and skill-building all {panchang.Date.Year}; Saturn rewards steady integrity.",
                yearScore)
        };
    }

    // ── Hindi rendering of Panchang values interpolated into the *Hi* narrative fields ──
    // PanchangData carries romanised names ("Shukla Shashthi", "Mangalavara (Tuesday)") and
    // English clock times; without these the Hindi forecast text mixed both languages.

    private static readonly Dictionary<string, string> HiWords = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Shukla"] = "शुक्ल", ["Krishna"] = "कृष्ण",
        ["Pratipada"] = "प्रतिपदा", ["Dwitiya"] = "द्वितीया", ["Tritiya"] = "तृतीया", ["Chaturthi"] = "चतुर्थी",
        ["Panchami"] = "पंचमी", ["Shashthi"] = "षष्ठी", ["Saptami"] = "सप्तमी", ["Ashtami"] = "अष्टमी",
        ["Navami"] = "नवमी", ["Dashami"] = "दशमी", ["Ekadashi"] = "एकादशी", ["Dwadashi"] = "द्वादशी",
        ["Trayodashi"] = "त्रयोदशी", ["Chaturdashi"] = "चतुर्दशी", ["Purnima"] = "पूर्णिमा", ["Amavasya"] = "अमावस्या",
        ["Ravivara"] = "रविवार", ["Somavara"] = "सोमवार", ["Mangalavara"] = "मंगलवार", ["Budhavara"] = "बुधवार",
        ["Guruvara"] = "गुरुवार", ["Shukravara"] = "शुक्रवार", ["Shanivara"] = "शनिवार",
    };

    internal static string HiTithi(string? tithi) => TranslateWords(tithi);

    internal static string HiVaara(string? vaara) => TranslateWords(StripParenthetical(vaara));

    internal static string HiNakshatra(string? nakshatra)
    {
        var name = StripParenthetical(nakshatra);
        var hit = NakshatraTable.FirstOrDefault(n => string.Equals(n.English, name, StringComparison.OrdinalIgnoreCase));
        return hit?.Hindi ?? name;
    }

    internal static string HiRashi(string? sign)
    {
        var head = StripParenthetical(sign);
        var hit = RashiProfiles.FirstOrDefault(r =>
            string.Equals(StripParenthetical(r.EnglishName), head, StringComparison.OrdinalIgnoreCase));
        return hit?.HindiName ?? head;
    }

    /// <summary>"11:55 AM - 12:37 PM" → "पूर्वाह्न 11:55 - अपराह्न 12:37"; "(+1d)" → "(+1 दिन)".</summary>
    internal static string HiTime(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var t = System.Text.RegularExpressions.Regex.Replace(text, @"(\d{1,2}:\d{2})\s*AM\b", "पूर्वाह्न $1");
        t = System.Text.RegularExpressions.Regex.Replace(t, @"(\d{1,2}:\d{2})\s*PM\b", "अपराह्न $1");
        return t.Replace("(+1d)", "(+1 दिन)");
    }

    private static string StripParenthetical(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var idx = value.IndexOf('(');
        return (idx > 0 ? value[..idx] : value).Trim();
    }

    private static string TranslateWords(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        return string.Join(' ', value.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Select(w => HiWords.TryGetValue(w, out var hi) ? hi : w));
    }

    private static string FormatCompatHi(IReadOnlyList<string> keys) =>
        string.Join(", ", keys.Select(k => RashiProfiles.First(r => r.Key == k).HindiName));

    private static (string DoHi, string DoEn, string AvoidHi, string AvoidEn) BuildDoAndAvoid(int moonHouse, string rahuKaal, string bestWindow) =>
        moonHouse is 4 or 8 or 12
            ? ("ध्यान, अधूरे काम निपटाना, वरिष्ठों से परामर्श व स्वास्थ्य विश्राम।",
               $"Focus on completing pending tasks, quiet planning near {bestWindow}, and adequate rest.",
               $"राहुकाल ({HiTime(rahuKaal)}) में नया बड़ा निवेश, क्रोधपूर्ण बहस या जोखिम भरा निर्णय।",
               $"Avoid heated arguments, hasty contracts, or heavy spending during Rahu Kaal ({rahuKaal}).")
            : ($"{HiTime(bestWindow)} के भीतर नए प्रस्ताव, महत्वपूर्ण संवाद व रचनात्मक पहल करें।",
               $"Initiate meaningful outreach, proposals, and creative work near {bestWindow}.",
               $"राहुकाल ({HiTime(rahuKaal)}) में आलस्य, टालमटोल या जल्दबाजी में अनावश्यक खर्च।",
               $"Avoid procrastination or impulsive spending around Rahu Kaal ({rahuKaal}).");

    private static (string Tone, string SummaryHi, string SummaryEn) EvaluatePlanetHouseImpact(string planetKey, int house, string rulerKey)
    {
        bool favorable = planetKey switch
        {
            "moon" => house is 1 or 3 or 6 or 7 or 10 or 11,
            "sun" => house is 3 or 6 or 10 or 11,
            "mars" => house is 3 or 6 or 11,
            "mercury" => house is 2 or 4 or 6 or 8 or 10 or 11,
            "jupiter" => house is 2 or 5 or 7 or 9 or 11,
            "venus" => house is 1 or 2 or 3 or 4 or 5 or 8 or 9 or 11 or 12,
            "saturn" or "rahu" or "ketu" => house is 3 or 6 or 11,
            _ => false
        };

        if (favorable || (planetKey == rulerKey && house is 1 or 5 or 9 or 10 or 11))
            return ("positive", $"भाव {house} में शुभ फल", $"Supportive in House {house}");

        if (house is 8 or 12)
            return ("caution", $"भाव {house} में सजगता", $"Mindful in House {house}");

        return ("mixed", $"भाव {house} में सामान्य प्रभाव", $"Balanced in House {house}");
    }

    private static int ComputeDomainScore(
        IReadOnlyList<PlanetaryTransitDto> planets,
        RashiProfile rashi,
        string[] weightedKeys,
        int[] goodHouses,
        int[] weakHouses)
    {
        double total = 68.0;
        foreach (var p in planets)
        {
            int house = ((p.RashiIndex - rashi.Index + 12) % 12) + 1;
            double weight = weightedKeys.Contains(p.Key) ? 6.5 : 2.2;
            if (p.Key == rashi.RulerPlanetKey) weight += 2.5;

            if (goodHouses.Contains(house)) total += weight;
            else if (weakHouses.Contains(house)) total -= weight * 0.72;
            else if (house is 1 or 5 or 9) total += weight * 0.35;
        }
        return Math.Clamp((int)Math.Round(total), 45, 96);
    }

    private static (string Hi, string En) HouseMeaningLabel(int house) => house switch
    {
        1 => ("प्रथम (लग्न / आत्मबल)", "1st House (Self & Vitality)"),
        2 => ("द्वितीय (धन / कुटुम्ब)", "2nd House (Wealth & Family)"),
        3 => ("तृतीय (पराक्रम / साहस)", "3rd House (Courage & Effort)"),
        4 => ("चतुर्थ (सुख / माता)", "4th House (Home & Peace)"),
        5 => ("पंचम (बुद्धि / प्रेम)", "5th House (Creativity & Love)"),
        6 => ("षष्ठ (विजय / सेवा)", "6th House (Service & Triumph)"),
        7 => ("सप्तम (दांपत्य / साझेदारी)", "7th House (Partnership)"),
        8 => ("अष्टम (चंद्र अष्टम / आत्मचिंतन)", "8th House (Deep Caution)"),
        9 => ("नवम (भाग्य / धर्म)", "9th House (Fortune & Dharma)"),
        10 => ("दशम (कर्म / प्रतिष्ठा)", "10th House (Career & Honor)"),
        11 => ("एकादश (लाभ / सिद्धि)", "11th House (Gains & Fulfillment)"),
        _ => ("द्वादश (व्यय / विश्राम)", "12th House (Rest & Release)")
    };

    // --- 9-Graha Sidereal Ephemeris (Jean Meeus J2000 elements -> Geocentric -> Lahiri Ayanamsa) ---

    public static List<PlanetaryTransitDto> ComputeNavagrahaTransits(double jd)
    {
        var snap = VedicPanchangCalculator.ComputeAstronomicalSnapshot(jd);
        var snapNext = VedicPanchangCalculator.ComputeAstronomicalSnapshot(jd + 1.0);
        double t = (jd - 2451545.0) / 36525.0;

        // Earth heliocentric coordinates from Sun apparent tropical lon
        double earthHelioLonRad = NormalizeDeg(snap.SunTropicalLon + 180.0) * Deg2Rad;
        double sunAnomaly = NormalizeDeg(357.52911 + 35999.05029 * t) * Deg2Rad;
        double earthR = 1.000001018 * (1.0 - 0.0167086 * Math.Cos(sunAnomaly));
        double xE = earthR * Math.Cos(earthHelioLonRad);
        double yE = earthR * Math.Sin(earthHelioLonRad);

        double moonDelta = Wrap180(snapNext.MoonNirayana - snap.MoonNirayana);
        double sunDelta = Wrap180(snapNext.SunNirayana - snap.SunNirayana);

        double rahuTrop = NormalizeDeg(125.04452 - 1934.136261 * t);
        double rahuNir = NormalizeDeg(rahuTrop - snap.AyanamsaDeg);
        double ketuNir = NormalizeDeg(rahuNir + 180.0);

        var mars = ComputePlanetNirayana("mars", t, snap.AyanamsaDeg, xE, yE);
        var mercury = ComputePlanetNirayana("mercury", t, snap.AyanamsaDeg, xE, yE);
        var jupiter = ComputePlanetNirayana("jupiter", t, snap.AyanamsaDeg, xE, yE);
        var venus = ComputePlanetNirayana("venus", t, snap.AyanamsaDeg, xE, yE);
        var saturn = ComputePlanetNirayana("saturn", t, snap.AyanamsaDeg, xE, yE);

        // Next day for retrograde detection
        double tNext = t + (1.0 / 36525.0);
        double earthHelioNextRad = NormalizeDeg(snapNext.SunTropicalLon + 180.0) * Deg2Rad;
        double xEN = earthR * Math.Cos(earthHelioNextRad);
        double yEN = earthR * Math.Sin(earthHelioNextRad);

        bool marsRx = Wrap180(ComputePlanetNirayana("mars", tNext, snapNext.AyanamsaDeg, xEN, yEN) - mars) < 0;
        bool mercRx = Wrap180(ComputePlanetNirayana("mercury", tNext, snapNext.AyanamsaDeg, xEN, yEN) - mercury) < 0;
        bool jupRx = Wrap180(ComputePlanetNirayana("jupiter", tNext, snapNext.AyanamsaDeg, xEN, yEN) - jupiter) < 0;
        bool venRx = Wrap180(ComputePlanetNirayana("venus", tNext, snapNext.AyanamsaDeg, xEN, yEN) - venus) < 0;
        bool satRx = Wrap180(ComputePlanetNirayana("saturn", tNext, snapNext.AyanamsaDeg, xEN, yEN) - saturn) < 0;

        return
        [
            BuildTransit("sun", "Sun", "सूर्य", "Su", "सू", snap.SunNirayana, sunDelta < 0, "Sattvic", "#F59E0B"),
            BuildTransit("moon", "Moon", "चंद्र", "Mo", "चं", snap.MoonNirayana, moonDelta < 0, "Sattvic", "#38BDF8"),
            BuildTransit("mars", "Mars", "मंगल", "Ma", "मं", mars, marsRx, "Tamasic", "#EF4444"),
            BuildTransit("mercury", "Mercury", "बुध", "Me", "बु", mercury, mercRx, "Rajasic", "#10B981"),
            BuildTransit("jupiter", "Jupiter", "बृहस्पति", "Ju", "गु", jupiter, jupRx, "Sattvic", "#EAB308"),
            BuildTransit("venus", "Venus", "शुक्र", "Ve", "शु", venus, venRx, "Rajasic", "#EC4899"),
            BuildTransit("saturn", "Saturn", "शनि", "Sa", "श", saturn, satRx, "Tamasic", "#6366F1"),
            BuildTransit("rahu", "Rahu", "राहु", "Ra", "रा", rahuNir, true, "Tamasic", "#8B5CF6"),
            BuildTransit("ketu", "Ketu", "केतु", "Ke", "के", ketuNir, true, "Sattvic", "#A855F7")
        ];
    }

    private static PlanetaryTransitDto BuildTransit(
        string key, string nameEn, string nameHi, string shortEn, string shortHi,
        double nirayanaDeg, bool isRx, string nature, string colorHex)
    {
        double norm = NormalizeDeg(nirayanaDeg);
        int idx = (int)Math.Floor(norm / 30.0) % 12;
        double degInSign = Math.Round(norm - idx * 30.0, 2);
        var profile = RashiProfiles[idx];
        return new PlanetaryTransitDto(
            key, nameEn, nameHi, shortEn, shortHi,
            idx, profile.EnglishName, profile.HindiName, degInSign, Math.Round(norm, 2), isRx, nature, colorHex);
    }

    private static double ComputePlanetNirayana(string key, double t, double ayanamsaDeg, double xEarth, double yEarth)
    {
        // Mean orbital elements at J2000.0 (L deg, rate deg/cy, a AU, e, i deg, perihelion bar deg, ascending node deg)
        var (lDeg, rateDeg, a, e, iDeg, wBarDeg, nodeDeg) = key switch
        {
            "mercury" => (252.250906, 149472.674636, 0.38709831, 0.20563175, 7.004986, 77.456119, 48.330893),
            "venus"   => (181.979801,  58517.815676, 0.72332982, 0.00677188, 3.394662, 131.563707, 76.679920),
            "mars"    => (355.433000,  19140.299331, 1.52367934, 0.09340062, 1.849726, 336.060234, 49.558093),
            "jupiter" => ( 34.351519,   3034.905675, 5.20260319, 0.04849485, 1.303270, 14.331309, 100.464441),
            _         => ( 50.077444,   1222.113794, 9.55490960, 0.05550862, 2.488878, 93.056787, 113.665524) // saturn
        };

        double l = NormalizeDeg(lDeg + rateDeg * t);
        double m = NormalizeDeg(l - wBarDeg) * Deg2Rad;
        double eAnomaly = m;
        for (int k = 0; k < 5; k++)
            eAnomaly -= (eAnomaly - e * Math.Sin(eAnomaly) - m) / (1.0 - e * Math.Cos(eAnomaly));

        double xv = a * (Math.Cos(eAnomaly) - e);
        double yv = a * (Math.Sqrt(1.0 - e * e) * Math.Sin(eAnomaly));
        double v = Math.Atan2(yv, xv);
        double r = Math.Sqrt(xv * xv + yv * yv);

        double nodeRad = nodeDeg * Deg2Rad;
        double wRad = (wBarDeg - nodeDeg) * Deg2Rad;
        double iRad = iDeg * Deg2Rad;
        double u = v + wRad;

        double xH = r * (Math.Cos(nodeRad) * Math.Cos(u) - Math.Sin(nodeRad) * Math.Sin(u) * Math.Cos(iRad));
        double yH = r * (Math.Sin(nodeRad) * Math.Cos(u) + Math.Cos(nodeRad) * Math.Sin(u) * Math.Cos(iRad));

        double geoLonTrop = NormalizeDeg(Math.Atan2(yH - yEarth, xH - xEarth) * Rad2Deg);
        return NormalizeDeg(geoLonTrop - ayanamsaDeg);
    }

    // --- 108-Syllable Avakahada Matching (Hindi Devanagari + Romanized English) ---

    private static (PadaMapping Match, string Token, string Confidence) MatchDevanagariName(string input)
    {
        var sb = new StringBuilder();
        foreach (char ch in input)
        {
            if (ch >= '\u0900' && ch <= '\u097F') sb.Append(ch);
            else if (sb.Length > 0) break;
        }
        var word = sb.ToString();
        if (string.IsNullOrEmpty(word)) return (Avakahada108[0], string.Empty, "Fallback");

        // 1. Extract leading syllable: Handle conjuncts like प्र (प + ् + र) -> lead consonant 'प' + following matra 'ि' = "पि"/"पी"
        string normalizedSyllable = ExtractNormalizedDevanagariSyllable(word);

        // Longest-first match against normalizedSyllable and raw word so "के"/"चे"/"हि"/"गौ" beat bare "क"/"च"/"ह"/"ग".
        PadaMapping? bestEntry = null;
        string bestAlias = string.Empty;

        foreach (var entry in Avakahada108)
        {
            foreach (var alias in entry.DevanagariAliases)
            {
                bool matchesNormalized = normalizedSyllable.Equals(alias, StringComparison.Ordinal);
                bool matchesWord = word.StartsWith(alias, StringComparison.Ordinal);
                if (!matchesNormalized && !matchesWord) continue;

                int scoreLen = alias.Length + (matchesNormalized && normalizedSyllable.Length >= 2 && alias.Length >= 2 ? 2 : 0);
                int bestScore = bestAlias.Length + (bestAlias.Length >= 2 ? 2 : 0);
                if (bestEntry is null || scoreLen > bestScore)
                {
                    bestEntry = entry;
                    bestAlias = alias;
                }
            }
        }

        if (bestEntry is not null)
        {
            var conf = normalizedSyllable.Length >= 2 && bestAlias.Length >= 2 ? "Exact" : "Phonetic";
            return (bestEntry, normalizedSyllable, conf);
        }

        // Fallback on base consonant phonetic match
        char baseConsonant = word[0];
        var fallback = ConsonantFallbackHindi(baseConsonant, word.Length > 1 ? word[1] : '\0');
        return (fallback, normalizedSyllable, "Phonetic");
    }

    private static string ExtractNormalizedDevanagariSyllable(string word)
    {
        if (string.IsNullOrEmpty(word)) return string.Empty;
        char c0 = word[0];
        // Independent vowels (अ..औ)
        if (c0 is >= 'अ' and <= 'औ') return c0.ToString();

        // Find matra after optional conjuncts (\u094D)
        int idx = 1;
        while (idx + 1 < word.Length && word[idx] == '\u094D')
            idx += 2;

        if (idx < word.Length && IsDevanagariMatra(word[idx]))
            return string.Concat(c0, word[idx]);

        return c0.ToString();
    }

    private static bool IsDevanagariMatra(char ch) =>
        ch is '\u093E' or '\u093F' or '\u0940' or '\u0941' or '\u0942' or '\u0943' or '\u0947' or '\u0948' or '\u094B' or '\u094C';

    private static PadaMapping ConsonantFallbackHindi(char c0, char next) => (c0, next) switch
    {
        ('अ', _) or ('आ', _) => Avakahada108[8],                     // A -> Mesha (Krittika 1)
        ('इ', _) or ('ई', _) => Avakahada108[9],                     // I -> Vrishabha
        ('उ', _) or ('ऊ', _) => Avakahada108[10],                    // U -> Vrishabha
        ('ए', _) or ('ऐ', _) => Avakahada108[11],                    // E -> Vrishabha
        ('ओ', _) or ('औ', _) => Avakahada108[12],                    // O -> Vrishabha
        ('क', '\u093F') or ('क', '\u0940') => Avakahada108[19],      // Ki -> Mithuna
        ('क', '\u0941') or ('क', '\u0942') => Avakahada108[20],      // Ku -> Mithuna
        ('क', '\u0947') or ('क', '\u0948') => Avakahada108[24],      // Ke -> Mithuna
        ('क', '\u094B') or ('क', '\u094C') => Avakahada108[25],      // Ko -> Mithuna
        ('क', _) => Avakahada108[18],                                // Ka/K -> Mithuna
        ('ख', _) => Avakahada108[84],                                // Kha -> Makara
        ('ग', '\u0941') or ('ग', '\u0942') => Avakahada108[90],      // Gu -> Kumbha
        ('ग', '\u0947') or ('ग', '\u0948') => Avakahada108[91],      // Ge -> Kumbha
        ('ग', '\u094B') or ('ग', '\u094C') => Avakahada108[92],      // Go -> Kumbha
        ('ग', _) => Avakahada108[88],                                // Ga/Gi -> Makara
        ('घ', _) => Avakahada108[21],                                // Gha -> Mithuna
        ('च', '\u0941') or ('च', '\u0942') => Avakahada108[0],       // Chu -> Mesha
        ('च', '\u0947') or ('च', '\u0948') => Avakahada108[1],       // Che -> Mesha
        ('च', '\u094B') or ('च', '\u094C') => Avakahada108[2],       // Cho -> Mesha
        ('च', _) => Avakahada108[106],                               // Cha/Chi -> Meena
        ('छ', _) => Avakahada108[23],                                // Chha -> Mithuna
        ('ज', _) => Avakahada108[82],                                // Ja/Ji -> Makara
        ('झ', _) => Avakahada108[101],                               // Jha -> Meena
        ('ट', _) => Avakahada108[41],                                // Ta -> Simha
        ('ठ', _) => Avakahada108[51],                                // Tha -> Kanya
        ('ड', _) => Avakahada108[31],                                // Da (retroflex) -> Karka
        ('ढ', _) => Avakahada108[75],                                // Dha -> Dhanu
        ('त', '\u094B') or ('त', '\u094C') => Avakahada108[63],      // To -> Vrishchika
        ('त', _) => Avakahada108[59],                                // Ta -> Tula
        ('थ', _) => Avakahada108[100],                               // Tha -> Meena
        ('द', '\u093E') => Avakahada108[98],                         // Da -> Kumbha
        ('द', _) => Avakahada108[99],                                // Di/Du/De/Do -> Meena
        ('ध', _) => Avakahada108[73],                                // Dha -> Dhanu
        ('न', _) => Avakahada108[64],                                // Na -> Vrishchika
        ('प', _) => Avakahada108[45],                                // Pa/Pi/Pu/Pe/Po -> Kanya
        ('फ', _) => Avakahada108[74],                                // Pha -> Dhanu
        ('ब', _) => Avakahada108[45],                                // Ba -> Kanya/Makara convention
        ('भ', '\u094B') => Avakahada108[81],                         // Bho -> Makara
        ('भ', _) => Avakahada108[70],                                // Bha/Bhi/Bhu/Bhe -> Dhanu
        ('म', _) => Avakahada108[36],                                // Ma -> Simha
        ('य', '\u0947') or ('य', '\u094B') => Avakahada108[68],      // Ye/Yo -> Dhanu
        ('य', _) => Avakahada108[65],                                // Ya -> Vrishchika
        ('र', _) => Avakahada108[54],                                // Ra -> Tula
        ('ल', _) => Avakahada108[3],                                 // La -> Mesha
        ('व', _) => Avakahada108[13],                                // Va -> Vrishabha
        ('श', _) or ('स', _) => Avakahada108[93],                    // Sha/Sa -> Kumbha
        ('ष', _) => Avakahada108[49],                                // Ssha -> Kanya
        ('ह', '\u093F') or ('ह', '\u0940') or ('ह', '\u0941') or ('ह', '\u0942') or ('ह', '\u0947') or ('ह', '\u094B')
            => Avakahada108[27],                                     // Hi/Hu/He/Ho -> Karka
        ('ह', _) => Avakahada108[26],                                // Ha -> Mithuna
        _ => Avakahada108[8]
    };

    private static (PadaMapping Match, string Token, string Confidence) MatchRomanName(string input)
    {
        var letters = new string(input.ToLowerInvariant().Where(char.IsLetter).ToArray());
        if (string.IsNullOrEmpty(letters)) return (Avakahada108[8], string.Empty, "Fallback");

        // Expand common Sanskrit/Hindi clusters cleanly ("pr" -> "pa"/"pi", "shri" -> "si", "kr" -> "ka", "v" / "w")
        string normalized = letters;
        if (normalized.StartsWith("w", StringComparison.Ordinal)) normalized = "v" + normalized[1..];
        if (normalized.StartsWith("shr", StringComparison.Ordinal)) normalized = "s" + normalized[3..];
        else if (normalized.StartsWith("sh", StringComparison.Ordinal) && !normalized.StartsWith("sha", StringComparison.Ordinal))
            normalized = "s" + normalized[2..];

        // Try longest token match across all 108 entries (multi-letter first)
        PadaMapping? best = null;
        string bestTok = string.Empty;
        foreach (var entry in Avakahada108)
        {
            foreach (var tok in entry.RomanTokens)
            {
                if (normalized.StartsWith(tok, StringComparison.Ordinal) && tok.Length > bestTok.Length)
                {
                    best = entry;
                    bestTok = tok;
                }
            }
        }
        if (best is not null)
            return (best, bestTok, "Exact");

        // Handle initial consonant clusters like Priya ("pr" -> "pi"/"pa"), Krishna ("kr" -> "ka")
        if (normalized.Length >= 3 && IsConsonant(normalized[0]) && normalized[1] is 'r' or 'l' or 'y' && IsVowel(normalized[2]))
        {
            var simplified = string.Concat(normalized[0], normalized[2..]);
            foreach (var entry in Avakahada108)
            {
                foreach (var tok in entry.RomanTokens)
                {
                    if (simplified.StartsWith(tok, StringComparison.Ordinal) && tok.Length > bestTok.Length)
                    {
                        best = entry;
                        bestTok = tok;
                    }
                }
            }
            if (best is not null)
                return (best, normalized[..3], "Phonetic");
        }

        // Single leading letter fallback
        var fallback = normalized[0] switch
        {
            'a' => Avakahada108[8],     // A -> Mesha
            'b' => Avakahada108[70],    // B -> Dhanu/Vrishabha
            'c' => Avakahada108[106],   // C -> Meena
            'd' => Avakahada108[98],    // D -> Kumbha/Meena
            'e' => Avakahada108[11],    // E -> Vrishabha
            'f' => Avakahada108[74],    // F -> Dhanu
            'g' => Avakahada108[88],    // G -> Makara
            'h' => Avakahada108[26],    // H -> Mithuna
            'i' => Avakahada108[9],     // I -> Vrishabha
            'j' => Avakahada108[82],    // J -> Makara
            'k' => Avakahada108[18],    // K -> Mithuna
            'l' => Avakahada108[3],     // L -> Mesha
            'm' => Avakahada108[36],    // M -> Simha
            'n' => Avakahada108[64],    // N -> Vrishchika
            'o' => Avakahada108[12],    // O -> Vrishabha
            'p' => Avakahada108[45],    // P -> Kanya
            'q' => Avakahada108[20],    // Q -> Mithuna
            'r' => Avakahada108[54],    // R -> Tula
            's' => Avakahada108[93],    // S -> Kumbha
            't' => Avakahada108[59],    // T -> Tula
            'u' => Avakahada108[10],    // U -> Vrishabha
            'v' => Avakahada108[13],    // V -> Vrishabha
            'x' => Avakahada108[49],    // X -> Kanya
            'y' => Avakahada108[65],    // Y -> Vrishchika
            'z' => Avakahada108[101],   // Z -> Meena
            _ => Avakahada108[8]
        };
        return (fallback, normalized[..1], "Phonetic");
    }

    private static bool IsConsonant(char ch) => ch is >= 'a' and <= 'z' && !IsVowel(ch);
    private static bool IsVowel(char ch) => ch is 'a' or 'e' or 'i' or 'o' or 'u';
    private static bool ContainsDevanagari(string s) => s.Any(ch => ch >= '\u0900' && ch <= '\u097F');

    private static PadaMapping[] BuildAvakahada108()
    {
        // (NakshatraIdx, Pada 1..4, RashiIdx 0..11, SyllableHi, SyllableEn, DevanagariAliases, RomanTokens)
        (string Hi, string En, string[] Deva, string[] Roman)[] sy =
        [
            // 0 Ashwini (Mesha 0..3)
            ("चू", "Chu", ["चू", "चु"], ["choo", "chu"]),
            ("चे", "Che", ["चे", "चै"], ["che", "chai"]),
            ("चो", "Cho", ["चो", "चौ"], ["cho", "chau"]),
            ("ला", "La", ["ला", "ल"], ["laa", "la"]),
            // 1 Bharani (Mesha 4..7)
            ("ली", "Li", ["ली", "लि"], ["lee", "li"]),
            ("लू", "Lu", ["लू", "लु"], ["loo", "lu"]),
            ("ले", "Le", ["ले", "लै"], ["le", "lai"]),
            ("लो", "Lo", ["लो", "लौ"], ["lo", "lau"]),
            // 2 Krittika (Mesha:8 | Vrishabha:9,10,11)
            ("आ", "A/Aa", ["आ", "अ"], ["aa", "a"]),
            ("ई", "I/Ee", ["ई", "इ"], ["ee", "i"]),
            ("ऊ", "U/Oo", ["ऊ", "उ"], ["oo", "u"]),
            ("ए", "E", ["ए", "ऐ"], ["e", "ai"]),
            // 3 Rohini (Vrishabha 12..15)
            ("ओ", "O", ["ओ", "औ"], ["o", "au"]),
            ("वा", "Va", ["वा", "व"], ["vaa", "va", "wa"]),
            ("वी", "Vi", ["वी", "वि"], ["vee", "vi", "wi"]),
            ("वू", "Vu", ["वू", "वु"], ["voo", "vu", "wu"]),
            // 4 Mrigashira (Vrishabha:16,17 | Mithuna:18,19)
            ("वे", "Ve", ["वे", "वै"], ["ve", "we"]),
            ("वो", "Vo", ["वो", "वौ"], ["vo", "wo"]),
            ("का", "Ka", ["का", "क"], ["kaa", "ka"]),
            ("की", "Ki", ["की", "कि"], ["kee", "ki"]),
            // 5 Ardra (Mithuna 20..23)
            ("कू", "Ku", ["कू", "कु"], ["koo", "ku"]),
            ("घ", "Gha", ["घ", "घा", "घि", "घी", "घु", "घू", "घे", "घो"], ["gha", "gh"]),
            ("ङ", "Ng", ["ङ"], ["ng"]),
            ("छ", "Chha", ["छ", "छा", "छि", "छी", "छु", "छू", "छे", "छो"], ["chha", "chh"]),
            // 6 Punarvasu (Mithuna:24,25,26 | Karka:27)
            ("के", "Ke", ["के", "कै"], ["ke", "kai"]),
            ("को", "Ko", ["को", "कौ"], ["ko", "kau"]),
            ("हा", "Ha", ["हा", "ह"], ["haa", "ha"]),
            ("ही", "Hi", ["ही", "हि"], ["hee", "hi"]),
            // 7 Pushya (Karka 28..31)
            ("हू", "Hu", ["हू", "हु"], ["hoo", "hu"]),
            ("हे", "He", ["हे", "है"], ["he", "hai"]),
            ("हो", "Ho", ["हो", "हौ"], ["ho", "hau"]),
            ("डा", "Da", ["डा", "ड"], ["daa", "da"]),
            // 8 Ashlesha (Karka 32..35)
            ("डी", "Di", ["डी", "डि"], ["dee", "di"]),
            ("डू", "Du", ["डू", "डु"], ["doo", "du"]),
            ("डे", "De", ["डे", "डै"], ["de"]),
            ("डो", "Do", ["डो", "डौ"], ["do"]),
            // 9 Magha (Simha 36..39)
            ("मा", "Ma", ["मा", "म"], ["maa", "ma"]),
            ("मी", "Mi", ["मी", "मि"], ["mee", "mi"]),
            ("मू", "Mu", ["मू", "मु"], ["moo", "mu"]),
            ("मे", "Me", ["मे", "मै"], ["me", "mai"]),
            // 10 Purva Phalguni (Simha 40..43)
            ("मो", "Mo", ["मो", "मौ"], ["mo", "mau"]),
            ("टा", "Ta", ["टा", "ट"], ["taa", "ta"]),
            ("टी", "Ti", ["टी", "टि"], ["tee", "ti"]),
            ("टू", "Tu", ["टू", "टु"], ["too", "tu"]),
            // 11 Uttara Phalguni (Simha:44 | Kanya:45,46,47)
            ("टे", "Te", ["टे", "टै"], ["te"]),
            ("टो", "To", ["टो", "टौ"], ["to"]),
            ("पा", "Pa", ["पा", "प"], ["paa", "pa"]),
            ("पी", "Pi", ["पी", "पि"], ["pee", "pi"]),
            // 12 Hasta (Kanya 48..51)
            ("पू", "Pu", ["पू", "पु"], ["poo", "pu"]),
            ("ष", "Sha", ["ष", "षा", "षि", "षी"], ["sha"]),
            ("ण", "Na", ["ण", "णा"], ["naa"]),
            ("ठ", "Tha", ["ठ", "ठा", "ठि", "ठी"], ["tha"]),
            // 13 Chitra (Kanya:52,53 | Tula:54,55)
            ("पे", "Pe", ["पे", "पै"], ["pe"]),
            ("पो", "Po", ["पो", "पौ"], ["po"]),
            ("रा", "Ra", ["रा", "र"], ["raa", "ra"]),
            ("री", "Ri", ["री", "रि"], ["ree", "ri"]),
            // 14 Swati (Tula 56..59)
            ("रू", "Ru", ["रू", "रु"], ["roo", "ru"]),
            ("रे", "Re", ["रे", "रै"], ["re", "rai"]),
            ("रो", "Ro", ["रो", "रौ"], ["ro", "rau"]),
            ("ता", "Ta", ["ता", "त"], ["taa", "ta"]),
            // 15 Vishakha (Tula:60,61,62 | Vrishchika:63)
            ("ती", "Ti", ["ती", "ति"], ["tee", "ti"]),
            ("तू", "Tu", ["तू", "तु"], ["too", "tu"]),
            ("ते", "Te", ["ते", "तै"], ["te", "tai"]),
            ("तो", "To", ["तो", "तौ"], ["to", "tau"]),
            // 16 Anuradha (Vrishchika 64..67)
            ("ना", "Na", ["ना", "न"], ["naa", "na"]),
            ("नी", "Ni", ["नी", "नि"], ["nee", "ni"]),
            ("नू", "Nu", ["नू", "नु"], ["noo", "nu"]),
            ("ने", "Ne", ["ने", "नै"], ["ne", "nai"]),
            // 17 Jyeshtha (Vrishchika 68..71? Actually index 68..71)
            ("नो", "No", ["नो", "नौ"], ["no", "nau"]),
            ("या", "Ya", ["या", "य"], ["yaa", "ya"]),
            ("यी", "Yi", ["यी", "यि"], ["yee", "yi"]),
            ("यू", "Yu", ["यू", "यु"], ["yoo", "yu"]),
            // 18 Mula (Dhanu 72..75)
            ("ये", "Ye", ["ये"], ["ye"]),
            ("यो", "Yo", ["यो"], ["yo"]),
            ("भा", "Bha", ["भा", "भ"], ["bhaa", "bha"]),
            ("भी", "Bhi", ["भी", "भि"], ["bhee", "bhi"]),
            // 19 Purva Ashadha (Dhanu 76..79)
            ("भू", "Bhu", ["भू", "भु"], ["bhoo", "bhu"]),
            ("धा", "Dha", ["धा", "ध", "धि", "धी", "धु", "धू", "धे", "धो"], ["dhaa", "dha", "dh"]),
            ("फा", "Pha", ["फा", "फ", "फि", "फी", "फु", "फे", "फो"], ["pha", "fa", "ph"]),
            ("ढा", "Dhaa", ["ढा", "ढ"], ["dhaa"]),
            // 20 Uttara Ashadha (Dhanu:80 | Makara:81,82,83)
            ("भे", "Bhe", ["भे", "भै"], ["bhe"]),
            ("भो", "Bho", ["भो", "भौ"], ["bho"]),
            ("जा", "Ja", ["जा", "ज", "जु", "जू", "जे", "जो"], ["jaa", "ja"]),
            ("जी", "Ji", ["जी", "जि"], ["jee", "ji"]),
            // 21 Shravana (Makara 84..87)
            ("खी", "Khi", ["खी", "खि", "ख"], ["khi", "kha", "kh"]),
            ("खू", "Khu", ["खू", "खु"], ["khu"]),
            ("खे", "Khe", ["खे", "खै"], ["khe"]),
            ("खो", "Kho", ["खो", "खौ"], ["kho"]),
            // 22 Dhanishta (Makara:88,89 | Kumbha:90,91)
            ("गा", "Ga", ["गा", "ग"], ["gaa", "ga"]),
            ("गी", "Gi", ["गी", "गि"], ["gee", "gi"]),
            ("गू", "Gu", ["गू", "गु"], ["goo", "gu"]),
            ("गे", "Ge", ["गे", "गै"], ["ge"]),
            // 23 Shatabhisha (Kumbha 92..95)
            ("गो", "Go", ["गो", "गौ"], ["go", "gau"]),
            ("सा", "Sa", ["सा", "स", "श", "शा", "शि", "शी", "शु", "शे", "शो"], ["saa", "sa", "sha", "shri"]),
            ("सी", "Si", ["सी", "सि", "शि", "शी"], ["see", "si", "shi"]),
            ("सू", "Su", ["सू", "सु", "शु", "शू"], ["soo", "su", "shu"]),
            // 24 Purva Bhadrapada (Kumbha:96,97,98 | Meena:99)
            ("से", "Se", ["से", "सै", "शे"], ["se", "she"]),
            ("सो", "So", ["सो", "सौ", "शो"], ["so", "sho"]),
            ("दा", "Da", ["दा", "द"], ["daa", "da"]),
            ("दी", "Di", ["दी", "दि"], ["dee", "di"]),
            // 25 Uttara Bhadrapada (Meena 100..103)
            ("दू", "Du", ["दू", "दु"], ["doo", "du"]),
            ("थ", "Tha", ["थ", "था", "थि", "थी", "थु", "थे", "थो"], ["tha", "th"]),
            ("झ", "Jha", ["झ", "झा", "झि", "झी", "झु", "झे", "झो"], ["jha", "jh"]),
            ("ञ", "Gya", ["ञ", "ज्ञ", "ज्ञा"], ["gya", "gy"]),
            // 26 Revati (Meena 104..107)
            ("दे", "De", ["दे", "दै"], ["de", "dai"]),
            ("दो", "Do", ["दो", "दौ"], ["do", "dau"]),
            ("चा", "Cha", ["चा", "च", "चि", "ची"], ["chaa", "cha", "chi"]),
            ("ची", "Chi", ["ची", "चि"], ["chee", "chi"])
        ];

        var list = new PadaMapping[108];
        for (int i = 0; i < 108; i++)
        {
            int rashiIdx = i / 9; // Every Rashi spans 2.25 Nakshatras = exactly 9 Padas = 30°!
            int nakIdx = i / 4;
            int pada = (i % 4) + 1;
            list[i] = new PadaMapping(rashiIdx, nakIdx, pada, sy[i].Hi, sy[i].En, sy[i].Deva, sy[i].Roman);
        }
        return list;
    }

    private static int ResolveRashiIndexFromName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return 0;
        var lower = name.Trim().ToLowerInvariant();
        foreach (var profile in RashiProfiles)
        {
            if (lower.Contains(profile.Key, StringComparison.Ordinal)
                || lower.Contains(profile.EnglishName.Split(' ')[0].ToLowerInvariant(), StringComparison.Ordinal)
                || name.Contains(profile.HindiName, StringComparison.Ordinal))
                return profile.Index;
        }
        return 0;
    }

    private static double ToJulianDay(DateTime date)
    {
        int y = date.Year;
        int m = date.Month;
        if (m <= 2) { y--; m += 12; }
        int a = y / 100;
        int b = 2 - a + (a / 4);
        return Math.Floor(365.25 * (y + 4716)) + Math.Floor(30.6001 * (m + 1)) + date.Day + b - 1524.5;
    }

    private static double NormalizeDeg(double deg)
    {
        double res = deg % 360.0;
        return res < 0 ? res + 360.0 : res;
    }

    private static double Wrap180(double deg)
    {
        double d = NormalizeDeg(deg);
        return d > 180.0 ? d - 360.0 : d;
    }
}
