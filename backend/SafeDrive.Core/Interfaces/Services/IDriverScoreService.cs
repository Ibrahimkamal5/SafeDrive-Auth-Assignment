using SafeDrive.Core.DTOs.Drivers;

namespace SafeDrive.Core.Interfaces.Services;

public interface IDriverScoreService
{
    /// <summary>Recalculates one driver's 30-day score and risk level and saves them.</summary>
    /// <exception cref="SafeDrive.Core.Exceptions.NotFoundException">No driver with this id.</exception>
    Task<DriverScoreDto> RecalculateDriverAsync(int driverId, CancellationToken cancellationToken = default);

    /// <summary>Recalculates every driver (used by the nightly job). Saves once at the end.</summary>
    Task<IReadOnlyList<DriverScoreDto>> RecalculateAllDriversAsync(CancellationToken cancellationToken = default);
}
