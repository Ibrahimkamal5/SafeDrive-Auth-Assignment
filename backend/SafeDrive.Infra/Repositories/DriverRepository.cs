using Microsoft.EntityFrameworkCore;
using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Infra.Data;

namespace SafeDrive.Infra.Repositories;

public sealed class DriverRepository : IDriverRepository
{
    private readonly AppDbContext _db;

    public DriverRepository(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PagedResult<User>> SearchAsync(DriverQuery query, CancellationToken cancellationToken = default)
    {
        // Drivers are the users with the Driver role; Admins and Safety Managers never appear here.
        var drivers = _db.Users.AsNoTracking().Where(u => u.Role.Name == RoleNames.Driver);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = SearchPattern.Contains(query.Search);
            drivers = drivers.Where(u =>
                EF.Functions.ILike(u.FullName, pattern, SearchPattern.Escape) ||
                EF.Functions.ILike(u.Email, pattern, SearchPattern.Escape) ||
                EF.Functions.ILike(u.LicenceNumber!, pattern, SearchPattern.Escape));
        }

        if (!string.IsNullOrWhiteSpace(query.RiskLevel))
        {
            // NoData = no score in the last 30 days, stored as a null risk level (FR-17).
            // [OneOf] on DriverQuery.RiskLevel means parsing cannot fail here.
            if (string.Equals(query.RiskLevel, DriverQuery.NoData, StringComparison.OrdinalIgnoreCase))
            {
                drivers = drivers.Where(u => u.RiskLevel == null);
            }
            else
            {
                var level = Enum.Parse<RiskLevel>(query.RiskLevel, ignoreCase: true);
                drivers = drivers.Where(u => u.RiskLevel == level);
            }
        }

        var total = await drivers.CountAsync(cancellationToken);

        var items = await ApplySorting(drivers, query)
            .Skip(query.RowsToSkip())
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<User>(items, query.Page, query.PageSize, total);
    }

    private static IQueryable<User> ApplySorting(IQueryable<User> drivers, DriverQuery query)
    {
        var desc = query.IsDescending();

        if (string.Equals(query.SortBy, "score", StringComparison.OrdinalIgnoreCase))
        {
            // Drivers with no score ("No data") go last in both directions; PostgreSQL would otherwise
            // put the nulls first when sorting descending. Name, then id, break ties between equal scores.
            var byScore = drivers.OrderBy(u => u.CurrentScore == null);
            byScore = desc ? byScore.ThenByDescending(u => u.CurrentScore) : byScore.ThenBy(u => u.CurrentScore);
            var byName = byScore.ThenBy(u => u.FullName);
            return desc ? byName.ThenByDescending(u => u.Id) : byName.ThenBy(u => u.Id);
        }

        // Default: by name, with id as the tie-breaker so the pages stay stable.
        return desc
            ? drivers.OrderByDescending(u => u.FullName).ThenByDescending(u => u.Id)
            : drivers.OrderBy(u => u.FullName).ThenBy(u => u.Id);
    }
}
