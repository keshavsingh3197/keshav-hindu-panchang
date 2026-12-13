using HinduPanchang.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HinduPanchang.Api.Tests;

public class PanchakAndSpecialDayTests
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

    private static VedicPanchangCalculator CreateCalculator()
    {
        var dir = Path.Combine(Path.GetTempPath(), "panchak-tests-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(dir);
        var cfg = new ConfigurationBuilder().Build();
        var store = new HybridDataStore(cfg, new StubHostEnv(dir), NullLogger<HybridDataStore>.Instance);
        return new VedicPanchangCalculator(store);
    }

    [Fact]
    public async Task Dec14_2026_Detects_RajPanchak_Start_And_VivahPanchami()
    {
        var calc = CreateCalculator();
        var data = await calc.CalculateForDateAsync(new DateTime(2026, 12, 14), "New Delhi, India");

        // Special Day: Vivah Panchami on Margashirsha Shukla Panchami
        Assert.NotEmpty(data.SpecialDays);
        Assert.Contains(data.SpecialDays, d =>
            d.NameEnglish.Contains("Vivah Panchami", StringComparison.OrdinalIgnoreCase)
            || d.NameHindi.Contains("विवाह पंचमी", StringComparison.Ordinal));

        // Panchak: Begins Dec 14, 2026 around 10:35 PM IST (Monday -> Raj Panchak), Ends Dec 19, 2026 around 03:58 PM IST
        var p = data.Extended.Panchak;
        Assert.NotNull(p);
        Assert.True(p.IsActive, $"Expected Panchak active/starting on 2026-12-14, got: {p.SummaryEnglish}");
        Assert.True(p.StartsToday);
        Assert.False(p.EndsToday);
        Assert.Equal("Raj Panchak", p.TypeName);
        Assert.Equal("राज पंचक", p.TypeNameHindi);
        Assert.Equal("2026-12-14", p.StartDateKey);
        Assert.Equal("2026-12-19", p.EndDateKey);
        Assert.Contains("PM", p.StartTimeDisplay);
        Assert.Contains("Raj Panchak", data.Extended.PanchakStatus);
        Assert.Contains(data.Timeline.DoshaBands, b => b.Category == "Panchak");
    }

    [Fact]
    public async Task Dec16_2026_Detects_RajPanchak_AllDay()
    {
        var calc = CreateCalculator();
        var data = await calc.CalculateForDateAsync(new DateTime(2026, 12, 16), "New Delhi, India");

        var p = data.Extended.Panchak;
        Assert.True(p.IsActive);
        Assert.True(p.IsFullDay);
        Assert.False(p.StartsToday);
        Assert.False(p.EndsToday);
        // Must still be Raj Panchak (determined by Monday start date, not Wednesday!)
        Assert.Equal("Raj Panchak", p.TypeName);
        Assert.Equal("2026-12-14", p.StartDateKey);
        Assert.Equal("2026-12-19", p.EndDateKey);
    }

    [Fact]
    public async Task Dec19_2026_Detects_RajPanchak_EndsToday()
    {
        var calc = CreateCalculator();
        var data = await calc.CalculateForDateAsync(new DateTime(2026, 12, 19), "New Delhi, India");

        var p = data.Extended.Panchak;
        Assert.True(p.IsActive);
        Assert.True(p.EndsToday);
        Assert.False(p.StartsToday);
        Assert.Equal("Raj Panchak", p.TypeName);
        Assert.Equal("2026-12-19", p.EndDateKey);
        Assert.Contains("PM", p.EndTimeDisplay);
    }

    [Fact]
    public async Task Dec13_2026_Is_PanchakFree_With_NextPanchak_Preview()
    {
        var calc = CreateCalculator();
        var data = await calc.CalculateForDateAsync(new DateTime(2026, 12, 13), "New Delhi, India");

        var p = data.Extended.Panchak;
        Assert.False(p.IsActive);
        Assert.Equal("None (Panchak Free)", data.Extended.PanchakStatus);
        Assert.Equal("2026-12-14", p.StartDateKey);
        Assert.Equal("Raj Panchak", p.TypeName);
    }
}
