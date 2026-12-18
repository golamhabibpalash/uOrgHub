using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using uOrgHub.API.Middleware;
using uOrgHub.Auth.Authorization;
using uOrgHub.Shared.Models;
using uOrgHub.Settings.DTOs;
using uOrgHub.Settings.Services;

namespace uOrgHub.API.Controllers.Settings;

/// <summary>
/// Read-only view of the nightly backup (deploy/backup). There is deliberately no endpoint to
/// start a backup or download an archive: each archive holds the whole database plus the
/// instance's secrets.
/// </summary>
[Authorize]
[Route("api/v1/backups")]
public class BackupsController : BaseController
{
    private readonly IBackupStatusService _service;

    public BackupsController(IBackupStatusService service) => _service = service;

    [HttpGet("status")]
    [RequireClaim(Claims.Settings.Backups.View)]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
    {
        var result = await _service.GetStatusAsync(ct);
        return Ok(ApiResponse<BackupStatusDto>.Ok(result));
    }
}
