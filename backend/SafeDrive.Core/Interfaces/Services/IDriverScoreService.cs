using SafeDrive.Core.DTOs.Drivers;

namespace SafeDrive.Core.Interfaces.Services;

public interface IDriverScoreService
{
    /// <summary>
    /// Recalculates one driver's 30-day score and risk level, updates the driver's history row of the day and saves.
    /// Call it when a trip ends or one of the driver's events is dismissed (FR-18).
    /// </summary>
    /// <exception cref="SafeDrive.Core.Exceptions.NotFoundException">No driver with this id.</exception>
    Task<DriverScoreDto> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Recalculates every driver and their history row of the day (used by the nightly job). Saves once at the end.</summary>
    Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken cancellationToken = default);

    /// <summary>The driver's daily score history (FR-18), oldest first. Days without a saved score are not returned.</summary>
    /// <param name="driverId">The driver to read.</param>
    /// <param name="query">Date range; the last 8 weeks by default.</param>
    /// <param name="onlyForDriverId">The caller's id when the caller is a driver (own history only); null for staff.</param>
    /// <exception cref="SafeDrive.Core.Exceptions.BadRequestException">Invalid date range.</exception>
    /// <exception cref="SafeDrive.Core.Exceptions.NotFoundException">No driver with this id, or another driver's id.</exception>
    Task<IReadOnlyList<ScoreHistoryPointDto>> GetHistoryAsync(
        int driverId,
        ScoreHistoryQuery query,
        int? onlyForDriverId,
        CancellationToken cancellationToken = default);
}
