using HinduPanchang.Api.Controllers;
using HinduPanchang.Api.Models;
using HinduPanchang.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HinduPanchang.Api.Tests;

public class VedicRashifalTests
{
    private sealed class StubHostEnv(string root) : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "HinduPanchang.Api.Tests";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = root;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }

    private static VedicRashifalService CreateService()
    {
        var root = Path.Combine(Path.GetTempPath(), "panchang-rashifal-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(root);
        var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
        var store = new HybridDataStore(cfg, new StubHostEnv(root), NullLogger<HybridDataStore>.Instance);
        var calc = new VedicPanchangCalculator(store);
        return new VedicRashifalService(calc);
    }

    [Theory]
    [InlineData("Keshav", "mithuna", "पुनर्वसु", 1)]
    [InlineData("केशव", "mithuna", "पुनर्वसु", 1)]
    [InlineData("Rahul", "tula", "चित्रा", 3)]
    [InlineData("राहुल", "tula", "चित्रा", 3)]
    [InlineData("Aarav", "mesha", "कृत्तिका", 1)]
    [InlineData("आरव", "mesha", "कृत्तिका", 1)]
    [InlineData("Priya", "kanya", "उत्तरा फाल्गुनी", 4)]
    [InlineData("प्रिया", "kanya", "उत्तरा फाल्गुनी", 4)]
    [InlineData("Manish", "simha", "मघा", 1)]
    [InlineData("हिमांशु", "karka", "पुनर्वसु", 4)]
    [InlineData("Himanshu", "karka", "पुनर्वसु", 4)]
    [InlineData("Gaurav", "kumbha", "शतभिषा", 1)]
    public void ResolveByName_AccuratelyDetectsRashiAndNakshatra_ForEnglishAndHindi(
        string name, string expectedRashiKey, string expectedNakshatraHi, int expectedPada)
    {
        var res = VedicRashifalService.ResolveByName(name);

        Assert.True(res.IsResolved);
        Assert.Equal(expectedRashiKey, res.RashiKey);
        Assert.Equal(expectedNakshatraHi, res.NakshatraHi);
        Assert.Equal(expectedPada, res.Pada);
        Assert.False(string.IsNullOrWhiteSpace(res.ExplanationHi));
        Assert.False(string.IsNullOrWhiteSpace(res.ExplanationEn));
    }

    [Fact]
    public async Task BuildDashboardAsync_ComputesAll9Planets_12Rashis_5Timeframes_And_6Metrics()
    {
        var svc = CreateService();
        var dashboard = await svc.BuildDashboardAsync(new DateTime(2026, 11, 23), "New Delhi, India");

        Assert.Equal("2026-11-23", dashboard.DateKey);
        Assert.Equal(9, dashboard.Planets.Count);
        Assert.Equal(
            ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"],
            dashboard.Planets.Select(p => p.Key).ToArray());

        Assert.Equal(12, dashboard.Rashis.Count);
        Assert.Equal(
            ["mesha", "vrishabha", "mithuna", "karka", "simha", "kanya", "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"],
            dashboard.Rashis.Select(r => r.Key).ToArray());

        // The Moon's own Rashi must occupy House 1 and carry Shubh Chandrabalam
        var moonOwnRashi = dashboard.Rashis[dashboard.MoonSignIndex];
        Assert.Equal(1, moonOwnRashi.GocharHouseFromMoon);
        Assert.True(moonOwnRashi.IsShubhChandrabalam);

        foreach (var r in dashboard.Rashis)
        {
            Assert.Equal(9, r.HousePlanets.Count);
            Assert.Equal(6, r.Metrics.Count);
            Assert.All(r.Metrics, m =>
            {
                Assert.InRange(m.ScorePercent, 40, 100);
                Assert.InRange(m.Stars, 1.0, 5.0);
            });
            Assert.True(r.Timeframes.ContainsKey("daily"));
            Assert.True(r.Timeframes.ContainsKey("weekly"));
            Assert.True(r.Timeframes.ContainsKey("love"));
            Assert.True(r.Timeframes.ContainsKey("monthly"));
            Assert.True(r.Timeframes.ContainsKey("yearly"));
            Assert.Equal(9, r.SyllablesHi.Count);
            Assert.InRange(r.LuckyNumber, 1, 9);
            Assert.StartsWith("#", r.LuckyColorHex);
        }
    }

    [Fact]
    public async Task RashifalController_ReturnsOkForDailyNameAndBirthEndpoints()
    {
        var svc = CreateService();
        var controller = new RashifalController(svc);

        var dailyResult = await controller.GetDailyRashifal("2026-11-23", "Varanasi, India");
        var okDaily = Assert.IsType<OkObjectResult>(dailyResult.Result);
        var dto = Assert.IsType<RashifalDashboardDto>(okDaily.Value);
        Assert.Equal("Varanasi, India", dto.Location);
        Assert.Equal(12, dto.Rashis.Count);

        var nameResult = controller.ResolveByName("Keshav");
        var okName = Assert.IsType<OkObjectResult>(nameResult.Result);
        var nameDto = Assert.IsType<NameResolutionResultDto>(okName.Value);
        Assert.Equal("mithuna", nameDto.RashiKey);

        var birthResult = controller.ResolveByBirth("1997-03-14", "08:30");
        var okBirth = Assert.IsType<OkObjectResult>(birthResult.Result);
        var birthDto = Assert.IsType<BirthRashiResolutionDto>(okBirth.Value);
        Assert.InRange(birthDto.MoonRashiIndex, 0, 11);
        Assert.InRange(birthDto.Pada, 1, 4);

        var badBirth = controller.ResolveByBirth("not-a-date");
        Assert.IsType<BadRequestObjectResult>(badBirth.Result);
    }

    [Fact]
    public async Task HindiForecastText_UsesHindiPanchangTermsAndTimes()
    {
        var service = CreateService();
        var dash = await service.BuildDashboardAsync(new DateTime(2026, 12, 15), "New Delhi, India", null, null, null);

        var latin = new System.Text.RegularExpressions.Regex(@"\b(AM|PM|Shukla|Krishna|Ravivara|Somavara|Mangalavara|Budhavara|Guruvara|Shukravara|Shanivara|Tuesday|Coral|Emerald|Pearl|Ruby|Sapphire)\b");
        foreach (var r in dash.Rashis)
        {
            Assert.DoesNotMatch(latin, r.DoHi);
            Assert.DoesNotMatch(latin, r.AvoidHi);
            Assert.DoesNotMatch(latin, r.LuckyGemHi);
            foreach (var tf in r.Timeframes.Values)
            {
                Assert.DoesNotMatch(latin, tf.TitleHi);
                Assert.DoesNotMatch(latin, tf.OverviewHi);
            }
        }
    }

    [Theory]
    [InlineData("Shukla Shashthi", "शुक्ल षष्ठी")]
    [InlineData("Krishna Amavasya", "कृष्ण अमावस्या")]
    public void HiTithi_TranslatesRomanisedNames(string input, string expected) =>
        Assert.Equal(expected, VedicRashifalService.HiTithi(input));

    [Fact]
    public void HiHelpers_TranslateVaaraNakshatraRashiAndTimes()
    {
        Assert.Equal("मंगलवार", VedicRashifalService.HiVaara("Mangalavara (Tuesday)"));
        Assert.Equal("धनिष्ठा", VedicRashifalService.HiNakshatra("Dhanishta"));
        Assert.Equal("कुंभ", VedicRashifalService.HiRashi("Kumbha (Aquarius)"));
        Assert.Equal("पूर्वाह्न 11:55 - अपराह्न 12:37", VedicRashifalService.HiTime("11:55 AM - 12:37 PM"));
    }
}
