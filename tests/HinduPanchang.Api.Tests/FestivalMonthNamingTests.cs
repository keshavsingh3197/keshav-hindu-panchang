using HinduPanchang.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HinduPanchang.Api.Tests;

// Festival labels use Purnimanta (North Indian) month names. In Krishna paksha the Amanta month is one behind,
// and rules that matched the wrong convention put 2027 Mauni Amavasya, Maha Shivaratri and Rangwali Holi a month
// off. Reference dates: standard 2027 Hindu calendar (New Delhi).
public class FestivalMonthNamingTests
{
    private static List<HinduPanchang.Api.Models.FestivalItem> Festivals2027() =>
        VedicPanchangCalculator.ComputeDynamicFestivalsForWindow(new DateTime(2027, 1, 1), 364);

    private static DateTime[] DatesOf(string idPrefix) =>
        Festivals2027().Where(f => f.Id.StartsWith(idPrefix + "-2027", StringComparison.Ordinal))
            .Select(f => f.Date.Date).ToArray();

    [Theory]
    [InlineData("dyn-mauni-amavasya", 2027, 2, 6)]
    [InlineData("dyn-mahashivaratri", 2027, 3, 6)]
    [InlineData("dyn-holi", 2027, 3, 21)]
    [InlineData("dyn-rangwali-holi", 2027, 3, 22)]
    [InlineData("dyn-vat-savitri-amavasya", 2027, 6, 4)]
    [InlineData("dyn-janmashtami", 2027, 8, 24)]
    [InlineData("dyn-sarva-pitru-amavasya", 2027, 9, 30)]
    [InlineData("dyn-diwali", 2027, 10, 29)]
    public void KrishnaPakshaFestivals2027_FallOnTheirPurnimantaMonth(string idPrefix, int y, int m, int d)
    {
        var dates = DatesOf(idPrefix);
        Assert.Equal([new DateTime(y, m, d)], dates);
    }

    [Fact]
    public void Festivals2027_HaveNoDuplicateIds()
    {
        var duplicates = Festivals2027().GroupBy(f => f.Id).Where(g => g.Count() > 1).Select(g => g.Key).ToList();
        Assert.Empty(duplicates);
    }

    [Fact]
    public void RangwaliHoli_IsAlwaysTheDayAfterHolikaDahan()
    {
        var all = VedicPanchangCalculator.ComputeDynamicFestivalsForWindow(new DateTime(2026, 1, 1), 365 * 3);
        var dahan = all.Where(f => f.Id.StartsWith("dyn-holi-", StringComparison.Ordinal)).Select(f => f.Date.Date).ToList();
        var rangwali = all.Where(f => f.Id.StartsWith("dyn-rangwali-holi-", StringComparison.Ordinal)).Select(f => f.Date.Date).ToList();
        Assert.Equal(3, dahan.Count);
        Assert.Equal(dahan.Select(x => x.AddDays(1)), rangwali);
    }

    [Theory]
    [InlineData(2027, 2, 6, "Pausha", "Magha")]       // Mauni Amavasya
    [InlineData(2027, 3, 6, "Magha", "Phalguna")]     // Maha Shivaratri
    [InlineData(2027, 3, 8, "Magha", "Phalguna")]     // Amanta Magha ends; not Mauni Amavasya
    [InlineData(2027, 3, 22, "Phalguna", "Phalguna")] // Rangwali Holi (Purnima still current at sunrise)
    [InlineData(2027, 3, 23, "Phalguna", "Chaitra")]  // Krishna Pratipada: Purnimanta Chaitra begins
    public async Task DailyPanchang_MonthFields_AreConsistentForThese2027Dates(int y, int m, int d, string amanta, string purnimanta)
    {
        var root = Path.Combine(Path.GetTempPath(), "panchang-tests-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(root);
        try
        {
            var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
            var store = new HybridDataStore(cfg, new StubHostEnv(root), NullLogger<HybridDataStore>.Instance);
            var calc = new VedicPanchangCalculator(store);

            var day = await calc.CalculateForDateAsync(new DateTime(y, m, d), "New Delhi, India");

            Assert.Equal(amanta, day.MonthAmanta);
            Assert.Equal(purnimanta, day.MonthPurnimanta);
            Assert.False(day.IsAdhikaMaas);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    private sealed class StubHostEnv(string root) : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "HinduPanchang.Api.Tests";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = root;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }
}
