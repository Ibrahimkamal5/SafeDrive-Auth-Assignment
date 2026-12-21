using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Badges;
using SafeDrive.Core.DTOs.Leaderboard;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class BadgeRepository : IBadgeRepository
{
    private readonly AppDbContext _db;

    public BadgeRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<Badge>> GetBadgesAsync(CancellationToken cancellationToken = default) =>
        await _db.Badges.AsNoTracking().OrderBy(b => b.Id).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<BadgeCandidate>> GetCandidatesAsync(
        DateTime nowUtc,
        DateOnly historyFrom,
        CancellationToken cancellationToken = default)
    {
        var weekAgo = nowUtc.AddDays(-7);

        var drivers = await _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role.Name == RoleNames.Driver)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                Trips = u.Trips.Count(t => t.Status == TripStatus.Completed && t.StartedAt >= weekAgo),
                HarshBraking = u.Trips
                    .Where(t => t.Status == TripStatus.Completed && t.StartedAt >= weekAgo)
                    .SelectMany(t => t.Events)
                    .Count(e => e.Type == DrivingEventType.HarshBraking && e.ReviewStatus != ReviewStatus.Dismissed)
            })
            .OrderBy(u => u.Id)
            .ToListAsync(cancellationToken);

        var ids = drivers.Select(d => d.Id).ToList();

        var history = (await _db.DriverScoreHistory
                .AsNoTracking()
                .Where(h => ids.Contains(h.DriverId) && h.Date >= historyFrom)
                .Select(h => new { h.DriverId, h.Date, h.Score })
                .ToListAsync(cancellationToken))
            .ToLookup(h => h.DriverId, h => new DailyScore(h.Date, h.Score));

        var lastEarned = (await _db.DriverBadges
                .AsNoTracking()
                .Where(b => ids.Contains(b.DriverId))
                .GroupBy(b => new { b.DriverId, b.BadgeId })
                .Select(g => new { g.Key.DriverId, g.Key.BadgeId, Last = g.Max(b => b.EarnedAt) })
                .ToListAsync(cancellationToken))
            .ToLookup(b => b.DriverId);

        return drivers
            .Select(d => new BadgeCandidate(
                d.Id,
                d.FullName,
                d.Trips,
                d.HarshBraking,
                history[d.Id].OrderBy(h => h.Date).ToList(),
                lastEarned[d.Id].ToDictionary(b => b.BadgeId, b => b.Last)))
            .ToList();
    }

    public async Task<DateTime?> GetLastAwardAsync(int badgeId, CancellationToken cancellationToken = default) =>
        await _db.DriverBadges
            .AsNoTracking()
            .Where(b => b.BadgeId == badgeId)
            .MaxAsync(b => (DateTime?)b.EarnedAt, cancellationToken);

    public void Add(DriverBadge award) => _db.DriverBadges.Add(award);

    public async Task<IReadOnlyList<EarnedBadgeDto>> GetEarnedAsync(int driverId, CancellationToken cancellationToken = default) =>
        await _db.DriverBadges
            .AsNoTracking()
            .Where(b => b.DriverId == driverId)
            .OrderByDescending(b => b.EarnedAt)
            .ThenByDescending(b => b.Id)
            .Select(b => new EarnedBadgeDto(b.BadgeId, b.Badge.Name, b.Badge.Description, b.Badge.Icon, b.EarnedAt))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyDictionary<int, IReadOnlyList<BadgeCountDto>>> GetBadgeCountsAsync(
        IReadOnlyCollection<int> driverIds,
        CancellationToken cancellationToken = default)
    {
        if (driverIds.Count == 0)
        {
            return new Dictionary<int, IReadOnlyList<BadgeCountDto>>();
        }

        var rows = await _db.DriverBadges
            .AsNoTracking()
            .Where(b => driverIds.Contains(b.DriverId))
            .GroupBy(b => new { b.DriverId, b.BadgeId, b.Badge.Name, b.Badge.Icon })
            .Select(g => new { g.Key.DriverId, g.Key.BadgeId, g.Key.Name, g.Key.Icon, Count = g.Count() })
            .ToListAsync(cancellationToken);

        return rows
            .GroupBy(r => r.DriverId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<BadgeCountDto>)g
                    .OrderBy(r => r.BadgeId)
                    .Select(r => new BadgeCountDto(r.BadgeId, r.Name, r.Icon, r.Count))
                    .ToList());
    }

    public Task<bool> IsDriverAsync(int driverId, CancellationToken cancellationToken = default) =>
        _db.Users.AnyAsync(u => u.Id == driverId && u.Role.Name == RoleNames.Driver, cancellationToken);

    public async Task<IReadOnlyList<RankedDriver>> GetRankedDriversAsync(CancellationToken cancellationToken = default)
    {
        var rows = await _db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role.Name == RoleNames.Driver && u.CurrentScore != null)
            .Select(u => new { u.Id, u.FullName, u.PhotoUrl, Score = u.CurrentScore!.Value, u.RiskLevel })
            .ToListAsync(cancellationToken);

        return rows
            .Select(r => new RankedDriver(r.Id, r.FullName, r.PhotoUrl, r.Score, r.RiskLevel?.ToString()))
            .ToList();
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken = default) => _db.SaveChangesAsync(cancellationToken);
}
