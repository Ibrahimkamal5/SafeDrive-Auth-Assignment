using System.Globalization;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

/// <summary>Badges and the leaderboard (brief §10.1). The award rules live in <see cref="BadgeRules"/>.</summary>
public sealed class BadgeService : IBadgeService
{
    /// <summary>What a driver sees: the top of the board.</summary>
    public const int DriverTop = 10;

    public const int MaxTop = 100;

    private readonly IBadgeRepository _repository;
    private readonly INotificationService _notifications;

    public BadgeService(IBadgeRepository repository, INotificationService notifications)
    {
        _repository = repository;
        _notifications = notifications;
    }

    public async Task<BadgeAwardResult> AwardBadgesAsync(DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        var badges = (await _repository.GetBadgesAsync(cancellationToken)).ToDictionary(b => b.Id);
        var drivers = await _repository.GetCandidatesAsync(nowUtc, BadgeRules.HistoryStart(nowUtc), cancellationToken);
        var awards = new List<(DriverBadge Award, string Message)>();

        foreach (var driver in drivers)
        {
            if (BadgeRules.EarnsSmoothDriver(driver, nowUtc))
            {
                awards.Add((Award(driver.DriverId, BadgeIds.SmoothDriver, nowUtc),
                    "A whole week of driving with no harsh braking. Keep it smooth!"));
            }

            if (BadgeRules.EarnsCleanMonth(driver, nowUtc))
            {
                awards.Add((Award(driver.DriverId, BadgeIds.CleanMonth, nowUtc),
                    "Your score stayed at 90 or more every day for 30 days. Excellent driving!"));
            }
        }

        // Most Improved is decided once a month, for the month before, on the first nightly run of the new month.
        var mostImproved = 0;
        var firstOfThisMonth = new DateTime(nowUtc.Year, nowUtc.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var lastAward = await _repository.GetLastAwardAsync(BadgeIds.MostImproved, cancellationToken);
        if (lastAward is null || lastAward < firstOfThisMonth)
        {
            var winner = BadgeRules.FindMostImproved(drivers, nowUtc);
            if (winner is not null)
            {
                var month = BadgeRules.PreviousMonth(nowUtc).Start.ToString("MMMM yyyy", CultureInfo.InvariantCulture);
                awards.Add((Award(winner.DriverId, BadgeIds.MostImproved, nowUtc),
                    $"Your score rose the most in the fleet in {month}: from {Format(winner.From)} to {Format(winner.To)}."));
                mostImproved = 1;
            }
        }

        if (awards.Count == 0)
        {
            return new BadgeAwardResult(0, 0, 0);
        }

        foreach (var (award, _) in awards)
        {
            _repository.Add(award);
        }

        await _repository.SaveChangesAsync(cancellationToken);

        // Notifications are sent after the save: a failed e-mail never undoes an award.
        foreach (var (award, message) in awards)
        {
            await _notifications.NotifyAsync(
                award.DriverId,
                $"New badge: {badges[award.BadgeId].Name}",
                message,
                "/leaderboard",
                cancellationToken);
        }

        return new BadgeAwardResult(
            awards.Count(a => a.Award.BadgeId == BadgeIds.SmoothDriver),
            awards.Count(a => a.Award.BadgeId == BadgeIds.CleanMonth),
            mostImproved);
    }

    public async Task<IReadOnlyList<BadgeDto>> GetCatalogAsync(CancellationToken cancellationToken = default) =>
        (await _repository.GetBadgesAsync(cancellationToken)).Select(BadgeDto.From).ToList();

    public async Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default)
    {
        if (driverId <= 0 || !await _repository.IsDriverAsync(driverId, cancellationToken))
        {
            throw new NotFoundException("Driver not found.");
        }

        return await _repository.GetEarnedAsync(driverId, cancellationToken);
    }

    public async Task<LeaderboardDto> GetLeaderboardAsync(
        int userId,
        bool isDriver,
        int top,
        CancellationToken cancellationToken = default)
    {
        if (top < 1 || top > MaxTop)
        {
            throw new BadRequestException($"Top must be between 1 and {MaxTop}.");
        }

        var ranked = LeaderboardRanking.Rank(await _repository.GetRankedDriversAsync(cancellationToken));
        var shown = ranked.Take(isDriver ? DriverTop : top).ToList();
        var mine = isDriver ? ranked.FirstOrDefault(r => r.Driver.DriverId == userId) : default;
        var hasMine = mine.Driver is not null;

        var ids = shown.Select(r => r.Driver.DriverId).ToHashSet();
        if (hasMine)
        {
            ids.Add(mine.Driver!.DriverId);
        }

        var badges = await _repository.GetBadgeCountsAsync(ids, cancellationToken);

        LeaderboardEntryDto ToEntry((int Rank, RankedDriver Driver) row)
        {
            var isMe = row.Driver.DriverId == userId;
            return new LeaderboardEntryDto(
                row.Rank,
                row.Driver.DriverId,
                row.Driver.FullName,
                row.Driver.PhotoUrl,
                row.Driver.Score,
                // A driver sees their own risk level, never another driver's.
                isDriver && !isMe ? null : row.Driver.RiskLevel,
                isMe,
                badges.TryGetValue(row.Driver.DriverId, out var held) ? held : []);
        }

        return new LeaderboardDto(
            shown.Select(ToEntry).ToList(),
            hasMine ? ToEntry(mine) : null,
            ranked.Count,
            DateTime.UtcNow);
    }

    private static DriverBadge Award(int driverId, int badgeId, DateTime nowUtc) =>
        new() { DriverId = driverId, BadgeId = badgeId, EarnedAt = nowUtc };

    private static string Format(decimal score) => score.ToString("0.#", CultureInfo.InvariantCulture);
}
