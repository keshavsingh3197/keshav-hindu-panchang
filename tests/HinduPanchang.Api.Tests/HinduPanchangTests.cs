using System.Net;
using System.Reflection;
using System.Text;
using HinduPanchang.Api.Controllers;
using HinduPanchang.Api.Models;
using HinduPanchang.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HinduPanchang.Api.Tests;

public class HinduPanchangTests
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

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(responder(request));
    }

    private sealed class StubHttpClientFactory(Func<HttpRequestMessage, HttpResponseMessage> responder) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(new StubHandler(responder));
    }

    private static string CreateTempRoot()
    {
        var dir = Path.Combine(Path.GetTempPath(), "panchang-tests-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(dir);
        return dir;
    }

    private static HybridDataStore CreateStore(string root)
    {
        var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
        return new HybridDataStore(cfg, new StubHostEnv(root), NullLogger<HybridDataStore>.Instance);
    }

    [Fact]
    public void SeedData_HasZeroFakeYouTubeVideos_AndNoLegacyHandles()
    {
        var videos = PanchangSeedData.DefaultVideos();
        Assert.Empty(videos);

        var site = PanchangSeedData.DefaultSiteConfig();
        Assert.Equal(string.Empty, site.BroadcastChannelName);
        Assert.Equal(string.Empty, site.BroadcastChannelUrl);

        var kits = PanchangSeedData.DefaultDevotionalKits();
        Assert.DoesNotContain(kits, k => k.ExternalUrl.Contains("keshavsingh.in", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void ParseAtomXml_ExtractsRealVideosViewsAndCategories()
    {
        const string xml = """
            <?xml version="1.0" encoding="UTF-8"?>
            <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
                  xmlns:media="http://search.yahoo.com/mrss/"
                  xmlns="http://www.w3.org/2005/Atom">
              <entry>
                <yt:videoId>OmNamah12345</yt:videoId>
                <title>Morning Shiva Mantra Meditation &amp; Daily Puja</title>
                <published>2026-11-10T05:30:00+00:00</published>
                <media:group>
                  <media:description>Daily peaceful chant from Omkar Shiv Bhakti.</media:description>
                  <media:thumbnail url="https://i.ytimg.com/vi/OmNamah12345/hqdefault.jpg" />
                  <media:community>
                    <media:statistics views="12450" />
                  </media:community>
                </media:group>
              </entry>
            </feed>
            """;

        var channel = new CentralChannelConfig
        {
            Name = "Omkar Shiv Bhakti",
            Handle = "@OmkarShivBhakti",
            ChannelId = "UCRealBhaktiChannelId12345",
            Url = "https://www.youtube.com/@OmkarShivBhakti",
            Niche = "Spiritual & Devotional"
        };

        var videos = YouTubeFeedSyncService.ParseAtomXml(xml, channel, 5);
        Assert.Single(videos);
        Assert.Equal("OmNamah12345", videos[0].YouTubeVideoId);
        Assert.Equal(12450, videos[0].ViewCount);
        Assert.Equal("Mantra & Meditation", videos[0].Category);
        Assert.Equal("Omkar Shiv Bhakti", videos[0].ChannelName);
        Assert.True(videos[0].IsAutoSynced);
    }

    [Fact]
    public async Task CentralSync_ImportsRealChannelsAndPurgesLegacyDemoVideos()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Ecosystem:AdminConfigUrl"] = "https://central.test/api/config"
            }).Build();

            var videoService = new VideoCurationService(store);
            // Seed a legacy demo video to verify purge
            await videoService.AddOrUpdateVideoAsync(new SpiritualVideo
            {
                Id = "legacy-demo",
                Title = "Me at the zoo",
                YouTubeVideoId = "jNQXAC9IVRw",
                ChannelName = "Keshav Singh Official",
                ChannelUrl = "https://www.youtube.com/@KeshavSingh"
            });

            var httpFactory = new StubHttpClientFactory(req =>
            {
                var uri = req.RequestUri!.ToString();
                if (uri.StartsWith("https://central.test/api/config"))
                {
                    const string payload = """
                    {
                      "values": { "panchang.title": "Live Vedic Panchang & Dharma Hub" },
                      "websites": [
                        { "key": "studio", "name": "Studio AI", "shortLabel": "Studio", "tagline": "Create Pauranik shorts", "url": "https://studio.example.in", "icon": "🎬", "showInEcosystemBar": true }
                      ],
                      "channels": [
                        { "key": "omkar", "name": "Omkar Shiv Bhakti", "handle": "@OmkarShivBhakti", "platform": "youtube", "channelId": "UCOmkarTestId1234567890", "url": "https://www.youtube.com/@OmkarShivBhakti", "niche": "Devotional", "showInPanchang": true, "isPrimary": true, "isEnabled": true, "sortOrder": 1 }
                      ]
                    }
                    """;
                    return new HttpResponseMessage(HttpStatusCode.OK)
                    {
                        Content = new StringContent(payload, Encoding.UTF8, "application/json")
                    };
                }

                if (uri.Contains("feeds/videos.xml"))
                {
                    const string rss = """
                    <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
                      <entry>
                        <yt:videoId>ShivaKatha99</yt:videoId>
                        <title>Pradosh Vrat Katha Special</title>
                        <published>2026-11-11T08:00:00Z</published>
                        <media:group>
                          <media:description>Sacred Katha reading</media:description>
                          <media:community><media:statistics views="9870" /></media:community>
                        </media:group>
                      </entry>
                    </feed>
                    """;
                    return new HttpResponseMessage(HttpStatusCode.OK)
                    {
                        Content = new StringContent(rss, Encoding.UTF8, "application/xml")
                    };
                }

                return new HttpResponseMessage(HttpStatusCode.NotFound);
            });

            var cultural = new CulturalContentService(store);
            var integrations = new IntegrationConfigService(store, cfg);
            var ytFeed = new YouTubeFeedSyncService(httpFactory, NullLogger<YouTubeFeedSyncService>.Instance);
            var sync = new CentralEcosystemSyncService(integrations, cultural, videoService, ytFeed, httpFactory, NullLogger<CentralEcosystemSyncService>.Instance);

            var result = await sync.SyncAllAsync(syncVideos: true);

            Assert.Equal(1, result.LegacyVideosPurged);
            Assert.Equal(1, result.ChannelsSynced);
            Assert.Equal(1, result.VideosSynced);
            Assert.True(result.SiteConfigUpdated);

            var liveVideos = await videoService.GetVideosAsync();
            Assert.Single(liveVideos);
            Assert.Equal("ShivaKatha99", liveVideos[0].YouTubeVideoId);
            Assert.Equal("Omkar Shiv Bhakti", liveVideos[0].ChannelName);
            Assert.True(liveVideos[0].IsFeaturedDailyVideo);

            var updatedSite = await cultural.GetSiteConfigAsync();
            Assert.Equal("Omkar Shiv Bhakti", updatedSite.BroadcastChannelName);
            Assert.Equal("https://www.youtube.com/@OmkarShivBhakti", updatedSite.BroadcastChannelUrl);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task IntegrationConfig_MasksApiKeyOnGet_AndNeverReturnsPlaintext()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
            var svc = new IntegrationConfigService(store, cfg);

            await svc.UpdateAsync(new UpdatePanchangIntegrationsRequest
            {
                YouTubeApiKey = "AIzaSySecretKey99887766",
                AutoSyncOnStartup = false
            });

            var view = await svc.GetMaskedViewAsync();
            Assert.True(view.HasYouTubeApiKey);
            Assert.False(view.AutoSyncOnStartup);
            Assert.DoesNotContain("SecretKey", view.MaskedYouTubeApiKey);
            Assert.DoesNotContain("AIza", view.MaskedYouTubeApiKey);
            Assert.Equal("••••7766", view.MaskedYouTubeApiKey);

            // Submitting masked string should preserve existing secret without overwriting it
            await svc.UpdateAsync(new UpdatePanchangIntegrationsRequest
            {
                YouTubeApiKey = view.MaskedYouTubeApiKey
            });
            Assert.Equal("AIzaSySecretKey99887766", await svc.GetEffectiveYouTubeApiKeyAsync());
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public void PanchangAdminController_EnforcesAdminRoleAuthorization()
    {
        var attr = typeof(PanchangAdminController).GetCustomAttribute<AuthorizeAttribute>();
        Assert.NotNull(attr);
        Assert.Equal("Admin", attr!.Roles);
    }

    [Fact]
    public async Task VedicPanchangCalculator_ComputesAccurateAstronomicalPanchang_ForDec31_2026_And_Nov13_2026()
    {
        var root = CreateTempRoot();
        try
        {
            var calc = new VedicPanchangCalculator(CreateStore(root));

            // Dec 31, 2026 (New Delhi)
            var dec31 = await calc.CalculateForDateAsync(new DateTime(2026, 12, 31), "New Delhi, India");
            Assert.Equal("2083 (Raudra)", dec31.VikramSamvat);
            Assert.Equal("1948 (Parabhava)", dec31.ShakaSamvat);
            Assert.Equal("Pausha", dec31.MonthPurnimanta);
            Assert.Equal("Margashirsha", dec31.MonthAmanta);
            Assert.False(dec31.IsAdhikaMaas);
            Assert.Equal("Krishna Ashtami", dec31.Tithi);
            Assert.Equal("Hasta", dec31.Nakshatra);
            Assert.Contains("Dhanu", dec31.SunSign);
            Assert.Contains("Kanya", dec31.MoonSign);
            Assert.Equal("Kaulava", dec31.Karana); // Second half of Ashtami shares Tithi & Karana boundary
            Assert.DoesNotContain("Active on", dec31.YogaEndTime);

            // Parse Dec 31 Tithi & Nakshatra end times (reference Drik: Krishna Ashtami ~12:32 PM, Hasta ~04:13 PM)
            Assert.Contains("12:", dec31.TithiEndTime);
            Assert.Contains("PM", dec31.TithiEndTime);
            Assert.Contains("04:", dec31.NakshatraEndTime);
            Assert.Contains("PM", dec31.NakshatraEndTime);
            Assert.Contains("12:", dec31.Moonset); // Reference ~12:10 PM

            // Nov 13, 2026 (New Delhi) — first-half Karana differs from Tithi end time
            var nov13 = await calc.CalculateForDateAsync(new DateTime(2026, 11, 13), "New Delhi, India");
            Assert.Equal("Kartika", nov13.MonthPurnimanta);
            Assert.Equal("Kartika", nov13.MonthAmanta);
            Assert.Equal("Shukla Chaturthi", nov13.Tithi);
            Assert.Equal("Mula", nov13.Nakshatra);
            Assert.Contains("Tula", nov13.SunSign);
            Assert.Contains("Dhanu", nov13.MoonSign);
            Assert.NotEqual(nov13.TithiEndTime, nov13.KaranaEndTime);

            // May 25, 2026: Adhika Jyeshtha in 2026
            var may25 = await calc.CalculateForDateAsync(new DateTime(2026, 5, 25), "New Delhi, India");
            Assert.True(may25.IsAdhikaMaas);
            Assert.Contains("Adhika Jyeshtha", may25.MonthPurnimanta);

            // Chaitra Shukla New Year Samvat roll-over in 2026
            var mar15 = await calc.CalculateForDateAsync(new DateTime(2026, 3, 15), "New Delhi, India");
            var mar21 = await calc.CalculateForDateAsync(new DateTime(2026, 3, 21), "New Delhi, India");
            Assert.StartsWith("2082", mar15.VikramSamvat);
            Assert.StartsWith("2083", mar21.VikramSamvat);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task DynamicFestivals_ComputesAstronomicalDates_WithoutRelativeAddDays()
    {
        var root = CreateTempRoot();
        try
        {
            Assert.Empty(PanchangSeedData.DefaultFestivals());

            var calc2026 = VedicPanchangCalculator.ComputeDynamicFestivalsForWindow(new DateTime(2026, 11, 1), 90);
            Assert.Contains(calc2026, f => f.NameEnglish.Contains("Deepawali") && f.Date.Date == new DateTime(2026, 11, 8));
            Assert.Contains(calc2026, f => f.NameEnglish.Contains("Devutthana") && (f.Date.Date == new DateTime(2026, 11, 20) || f.Date.Date == new DateTime(2026, 11, 21)));
            Assert.Contains(calc2026, f => f.NameEnglish.Contains("Kartik Purnima") && f.Date.Date == new DateTime(2026, 11, 24));
            Assert.Contains(calc2026, f => f.NameEnglish.Contains("Vivah Panchami") && f.Date.Date == new DateTime(2026, 12, 14));
            Assert.Contains(calc2026, f => f.NameEnglish.Contains("Gita Jayanti") && f.Date.Date == new DateTime(2026, 12, 20));

            // CulturalContentService ignores stale fake f-1..f-4 DB rows and still returns dynamic festivals + custom admin additions
            var store = CreateStore(root);
            var cultural = new CulturalContentService(store);
            await cultural.UpsertFestivalAsync(new FestivalItem
            {
                Id = "f-1",
                NameEnglish = "Devutthana Ekadashi",
                Date = DateTime.UtcNow.Date.AddDays(3),
                Description = "Marks the awakening of Lord Vishnu after Chaturmas; legacy fake seed."
            });
            await cultural.UpsertFestivalAsync(new FestivalItem
            {
                Id = "custom-temple-1",
                NameEnglish = "Custom Temple Utsav",
                NameHindi = "मंदिर उत्सव",
                Date = DateTime.UtcNow.Date.AddDays(15),
                MonthVedic = "Kartika",
                Tithi = "Shukla Ashtami",
                IsMajorFestival = true
            });

            var upcoming = await cultural.GetUpcomingFestivalsAsync();
            Assert.True(upcoming.Count >= 20);
            Assert.Contains(upcoming, f => f.Id == "custom-temple-1");
            Assert.Contains(upcoming, f => f.IsDynamicCalculated);
            Assert.DoesNotContain(upcoming, f => f.Id == "f-1");
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task VideoCurationService_DateFiltering_DefaultsToLatestAndExcludesPersonalChannel()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var svc = new VideoCurationService(store);
            var todayKey = VideoCurationService.GetIstTodayDateKey();

            await svc.AddOrUpdateVideoAsync(new SpiritualVideo
            {
                Id = "v-today",
                Title = "Aaj Ka Panchang Video",
                YouTubeVideoId = "dQw4w9WgXc1",
                ChannelName = "Omkar Shiv Bhakti",
                SourceChannelHandle = "@OmkarShivBhakti",
                DateKey = todayKey,
                PublishedDate = DateTime.UtcNow
            });

            await svc.AddOrUpdateVideoAsync(new SpiritualVideo
            {
                Id = "v-hist",
                Title = "Aaj Ka Itihaas Historical Video",
                YouTubeVideoId = "dQw4w9WgXc2",
                Category = "Pauranik Katha",
                ChannelName = "Omkar Shiv Bhakti",
                SourceChannelHandle = "@OmkarShivBhakti",
                DateKey = "2026-11-10",
                PublishedDate = new DateTime(2026, 11, 10, 8, 0, 0, DateTimeKind.Utc)
            });

            await svc.AddOrUpdateVideoAsync(new SpiritualVideo
            {
                Id = "v-personal",
                Title = "Personal Vlog",
                YouTubeVideoId = "dQw4w9WgXc3",
                ChannelName = "Keshav Singh World",
                SourceChannelHandle = "@keshavsinghworld",
                DateKey = todayKey,
                PublishedDate = DateTime.UtcNow
            });

            var defaultFeed = await svc.GetVideoFeedAsync();
            Assert.Equal(todayKey, defaultFeed.SelectedDate);
            Assert.False(defaultFeed.ShowAllDates);
            Assert.Equal(2, defaultFeed.TotalAllDatesCount);
            Assert.Single(defaultFeed.Videos);
            Assert.Equal("v-today", defaultFeed.Videos[0].Id);
            Assert.DoesNotContain(defaultFeed.Videos, v => v.Id == "v-personal");

            var dateFeed = await svc.GetVideoFeedAsync(date: "2026-11-10", allDates: false);
            Assert.Equal("2026-11-10", dateFeed.SelectedDate);
            Assert.Single(dateFeed.Videos);
            Assert.Equal("v-hist", dateFeed.Videos[0].Id);

            var allFeed = await svc.GetVideoFeedAsync(allDates: true);
            Assert.True(allFeed.ShowAllDates);
            Assert.Equal(2, allFeed.Videos.Count);
            Assert.DoesNotContain(allFeed.Videos, v => v.Id == "v-personal");
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task VideoCurationService_ShowsExplicitlyPublishedVideoFromAnyChannel_AndCanRemoveIt()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var svc = new VideoCurationService(store);
            var todayKey = VideoCurationService.GetIstTodayDateKey();

            await svc.AddOrUpdateVideoAsync(VideoCurationService.MapAutomationSyncRequest(new AutomationVideoSyncRequest
            {
                AutomationPostId = "post-itihaas-1",
                Title = "15 नवंबर 1875: बिरसा मुंडा जयंती",
                YouTubeVideoId = "itihaas0001",
                SourceType = "AajKaItihaas",
                DateKey = todayKey,
                ChannelName = "KeshavSinghWorld",
                SourceChannelHandle = "@keshavsinghworld",
                Format = "Short"
            }));

            await svc.AddOrUpdateVideoAsync(new SpiritualVideo
            {
                Id = "v-personal-feed",
                Title = "Unrelated vlog pulled by the feed",
                YouTubeVideoId = "vlog0000001",
                ChannelName = "Keshav Singh World",
                SourceChannelHandle = "@keshavsinghworld",
                DateKey = todayKey,
                PublishedDate = DateTime.UtcNow
            });

            var feed = await svc.GetVideoFeedAsync(allDates: true);
            Assert.Contains(feed.Videos, v => v.AutomationPostId == "post-itihaas-1");
            Assert.DoesNotContain(feed.Videos, v => v.Id == "v-personal-feed");

            Assert.True(await svc.RemoveByAutomationPostIdAsync("post-itihaas-1"));
            Assert.False(await svc.RemoveByAutomationPostIdAsync("post-itihaas-1"));
            var after = await svc.GetVideoFeedAsync(allDates: true);
            Assert.DoesNotContain(after.Videos, v => v.AutomationPostId == "post-itihaas-1");
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task VideoHubController_AutomationSync_RequiresKeyAndUpsertsByPostId()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var svc = new VideoCurationService(store);
            var cfg = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["Ecosystem:SyncKey"] = "super-sync-secret" })
                .Build();

            var controller = new VideoHubController(svc, cfg)
            {
                ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
            };

            var req = new AutomationVideoSyncRequest
            {
                AutomationPostId = "post-abc-123",
                Title = "Raja Harishchandra Katha",
                Description = "Satya aur Dharm ki katha",
                YouTubeVideoId = "abc123XYZ99",
                SourceType = "DailyKatha",
                DateKey = "2026-11-14",
                ChannelName = "Omkar Shiv Bhakti",
                SourceChannelHandle = "@OmkarShivBhakti",
                Format = "Vertical"
            };

            // Fail closed when header missing
            var unauth = await controller.SyncFromAutomation(req);
            Assert.IsType<UnauthorizedObjectResult>(unauth.Result);

            // Fail closed when key wrong
            controller.HttpContext.Request.Headers["X-Ecosystem-Key"] = "wrong-key";
            var wrong = await controller.SyncFromAutomation(req);
            Assert.IsType<UnauthorizedObjectResult>(wrong.Result);

            // Succeeds with matching X-Ecosystem-Key
            controller.HttpContext.Request.Headers["X-Ecosystem-Key"] = "super-sync-secret";
            var ok1 = await controller.SyncFromAutomation(req);
            var okRes1 = Assert.IsType<OkObjectResult>(ok1.Result);
            var saved1 = Assert.IsType<SpiritualVideo>(okRes1.Value);
            Assert.Equal("2026-11-14", saved1.DateKey);
            Assert.Equal("Short", saved1.DurationMinutes);
            Assert.Equal("Pauranik Katha", saved1.Category);

            // Repeated sync with updated title updates in place rather than duplicating
            req.Title = "Raja Harishchandra Katha (Updated)";
            var ok2 = await controller.SyncFromAutomation(req);
            Assert.IsType<OkObjectResult>(ok2.Result);

            var all = await svc.GetVideosAsync(allDates: true);
            Assert.Single(all);
            Assert.Equal("Raja Harishchandra Katha (Updated)", all[0].Title);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public void HybridDataStore_ResolveMongoConnectionString_SupportsExpectedSecretKeys()
    {
        var cfg1 = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Mongo:ConnectionString"] = "mongodb://localhost:27017"
        }).Build();
        Assert.Equal("mongodb://localhost:27017", HybridDataStore.ResolveMongoConnectionString(cfg1));

        var cfg2 = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Mongo:Uri"] = "mongodb://localhost:27018"
        }).Build();
        Assert.Equal("mongodb://localhost:27018", HybridDataStore.ResolveMongoConnectionString(cfg2));

        var cfg3 = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["MongoDbSettings:ConnectionString"] = "mongodb+srv://cluster.example/test"
        }).Build();
        Assert.Equal("mongodb+srv://cluster.example/test", HybridDataStore.ResolveMongoConnectionString(cfg3));

        var emptyCfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
        Assert.Null(HybridDataStore.ResolveMongoConnectionString(emptyCfg));
    }

    [Fact]
    public async Task AajKaItihaas_StrictDateMatching_NeverMixesDifferentCalendarDates()
    {
        var root = CreateTempRoot();
        try
        {
            var store = CreateStore(root);
            var cultural = new CulturalContentService(store);

            // Nov 18 has verified Nov 18 curated history (never Nov 19 Rani Lakshmibai!)
            var nov18 = await cultural.GetIncidentsForDateAsync(new DateTime(2026, 11, 18));
            Assert.NotEmpty(nov18);
            Assert.All(nov18, i =>
            {
                Assert.Equal("11-18", i.DateKey);
                Assert.True(i.IsExactDateMatch);
                Assert.DoesNotContain("Lakshmibai", i.Title, StringComparison.OrdinalIgnoreCase);
            });

            // Nov 19 strictly matches Nov 19 Rani Lakshmibai
            var nov19 = await cultural.GetIncidentsForDateAsync(new DateTime(2026, 11, 19));
            Assert.Contains(nov19, i => i.DateKey == "11-19" && i.Title.Contains("Lakshmibai", StringComparison.OrdinalIgnoreCase));

            // A date with no local seed and no external network never injects events from other dates
            var unseeded = await cultural.GetIncidentsForDateAsync(new DateTime(2026, 7, 7));
            Assert.All(unseeded, i => Assert.Equal("07-07", i.DateKey));
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task VedicPanchangCalculator_ExtendedPrecision_And_GlobalDstCities_MatchAstronomicalReference()
    {
        var root = CreateTempRoot();
        try
        {
            var calc = new VedicPanchangCalculator(CreateStore(root));

            // 1. 2026-11-18 New Delhi (Drik benchmark: Sunrise 06:46 AM, Sunset 05:26 PM, Navami, Shatabhisha, Dhruva, Brahma 04:59-05:53 AM)
            var del = await calc.CalculateForDateAsync(new DateTime(2026, 11, 18), "New Delhi, India");
            Assert.Equal("06:46 AM", del.Sunrise);
            Assert.Contains("05:2", del.Sunset);
            Assert.Equal("Shukla Navami", del.Tithi);
            Assert.Equal("Shatabhisha", del.Nakshatra);
            Assert.Equal("Dhruva", del.Yoga);
            Assert.Contains("Avoided", del.AbhijitMuhurat);
            Assert.Contains("04:5", del.BrahmaMuhurat);
            Assert.Contains("05:5", del.BrahmaMuhurat);
            Assert.Contains("10:3", del.AmritKaal); // Shatabhisha Amrit Kalam ~10:31 PM - 12:14 AM (Drik: 10:29 PM - 12:12 AM)
            Assert.Contains("12:1", del.Extended.Varjyam); // Shatabhisha Varjyam ~12:17 PM - 02:00 PM (Drik: 12:15 PM - 01:57 PM)
            Assert.Equal("10h 40m", del.Extended.Dinamana[..7]);
            Assert.Equal("Shukla Dashami", del.Extended.NextTithi);
            Assert.Equal("Purva Bhadrapada", del.Extended.NextNakshatra);
            Assert.Equal(4, del.Extended.NakshatraPadas.Count(p => p.Name.StartsWith("Shatabhisha")));
            Assert.Equal(12, del.DayHora.Count);
            Assert.Equal(12, del.NightHora.Count);
            Assert.True(del.UdayaLagnas.Count >= 12);
            Assert.Contains("Vrischika", del.UdayaLagnas[0].Name); // Rising Scorpio sign at mid-Nov Sunrise
            Assert.True(del.Timeline.TithiBars.Count >= 1);
            Assert.True(del.Extended.Credits.Count >= 4);

            // 2. Global city + Automatic IANA DST (New York City winter EST -5 vs summer EDT -4)
            var nycWinter = await calc.CalculateForDateAsync(new DateTime(2026, 11, 18), "New York City, USA");
            Assert.Equal("America/New_York", nycWinter.LocationMeta.TimeZoneId);
            Assert.Equal(-5.0, nycWinter.LocationMeta.EffectiveUtcOffsetHours);
            Assert.False(nycWinter.LocationMeta.IsDaylightSavingActive);
            Assert.Equal("Shukla Navami", nycWinter.Tithi);
            Assert.Contains(nycWinter.Extended.TithiTransitions, t => t.Name == "Shukla Dashami"); // Transitions in NYC evening ~8:35 PM

            var nycSummer = await calc.CalculateForDateAsync(new DateTime(2026, 7, 15), "New York City, USA");
            Assert.Equal("America/New_York", nycSummer.LocationMeta.TimeZoneId);
            Assert.Equal(-4.0, nycSummer.LocationMeta.EffectiveUtcOffsetHours);
            Assert.True(nycSummer.LocationMeta.IsDaylightSavingActive);

            // 3. Offline global city catalog search + Custom Coordinate resolution
            var matches = await calc.SearchCitiesAsync("Ujjain");
            Assert.Contains(matches, c => c.Name.Contains("Ujjain", StringComparison.OrdinalIgnoreCase));
            var custom = await calc.CalculateForDateAsync(new DateTime(2026, 11, 18), "Kedarnath Shrine", lat: 30.7346, lon: 79.0669, tz: "Asia/Kolkata");
            Assert.Equal("Kedarnath Shrine", custom.Location);
            Assert.Equal(30.7346, custom.LocationMeta.Latitude, 3);
            Assert.Equal("Asia/Kolkata", custom.LocationMeta.TimeZoneId);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    [Fact]
    public async Task ComputeDynamicFestivals_And_DailyKatha_Include_VaikunthaChaturdashi_HariharMilan_And_MajorFestivals()
    {
        var nov23 = new DateTime(2026, 11, 23);
        var yearFests = VedicPanchangCalculator.ComputeDynamicFestivalsForWindow(new DateTime(2026, 1, 1), 366);

        var vaikuntha = yearFests.FirstOrDefault(f => f.Date.Date == nov23 && f.NameEnglish.Contains("Vaikuntha Chaturdashi", StringComparison.OrdinalIgnoreCase));
        Assert.NotNull(vaikuntha);
        Assert.Contains("Harihar Milan", vaikuntha!.NameEnglish);
        Assert.Contains("हरिहर मिलन", vaikuntha.NameHindi);

        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Chhath Puja", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Naraka Chaturdashi", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Kalabhairava Jayanti", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Dattatreya Jayanti", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Anant Chaturdashi", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(yearFests, f => f.NameEnglish.Contains("Guru Purnima", StringComparison.OrdinalIgnoreCase));

        var root = CreateTempRoot();
        try
        {
            var svc = new CulturalContentService(CreateStore(root));
            var katha = await svc.GetDailyKathaAsync(nov23);
            Assert.Contains("Harihar Milan", katha.Title);
            Assert.Contains("Vaikuntha Chaturdashi", katha.Title);
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }
}
