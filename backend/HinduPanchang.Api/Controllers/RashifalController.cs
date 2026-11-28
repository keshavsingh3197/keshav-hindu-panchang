using HinduPanchang.Api.Models;
using HinduPanchang.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace HinduPanchang.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class RashifalController(VedicRashifalService rashifalService) : ControllerBase
{
    [HttpGet("daily")]
    public async Task<ActionResult<RashifalDashboardDto>> GetDailyRashifal(
        [FromQuery] string? date = null,
        [FromQuery] string location = "New Delhi, India",
        [FromQuery] double? lat = null,
        [FromQuery] double? lon = null,
        [FromQuery] string? tz = null,
        CancellationToken ct = default)
    {
        DateTime targetDate = VerifiedOnThisDayService.IstNow();
        if (!string.IsNullOrWhiteSpace(date) && DateTime.TryParse(date, out var parsed))
            targetDate = parsed;

        var dashboard = await rashifalService.BuildDashboardAsync(targetDate, location, lat, lon, tz, ct);
        return Ok(dashboard);
    }

    [HttpGet("resolve-name")]
    public ActionResult<NameResolutionResultDto> ResolveByName([FromQuery] string? name = null)
    {
        return Ok(VedicRashifalService.ResolveByName(name));
    }

    [HttpGet("by-birth")]
    public ActionResult<BirthRashiResolutionDto> ResolveByBirth(
        [FromQuery] string date,
        [FromQuery] string? time = null,
        [FromQuery] double utcOffsetHours = 5.5)
    {
        if (!DateTime.TryParse(date, out var birthDate))
            return BadRequest(new { error = "Invalid birth date format. Use yyyy-MM-dd." });

        TimeSpan? parsedTime = TimeSpan.TryParse(time, out var t) ? t : null;
        return Ok(VedicRashifalService.ResolveByBirthDate(birthDate, parsedTime, utcOffsetHours));
    }
}
