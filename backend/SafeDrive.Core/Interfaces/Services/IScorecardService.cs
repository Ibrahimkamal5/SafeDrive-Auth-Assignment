using SafeDrive.Core.DTOs.Reports;
using SafeDrive.Core.DTOs.Scorecard;

namespace SafeDrive.Core.Interfaces.Services;

/// <summary>Driver scorecard (FR-27) and its Excel / PDF export (FR-28).</summary>
public interface IScorecardService
{
    /// <summary>The scorecard of one driver. Throws NotFound when the id is not a driver.</summary>
    Task<DriverScorecardDto> GetScorecardAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Builds the export file. A driver (<paramref name="callerIsDriver"/>) always gets their own scorecard and
    /// may not ask for another driver.
    /// </summary>
    Task<ReportFile> ExportAsync(
        ScorecardReportQuery query, int callerId, bool callerIsDriver, CancellationToken cancellationToken = default);
}
