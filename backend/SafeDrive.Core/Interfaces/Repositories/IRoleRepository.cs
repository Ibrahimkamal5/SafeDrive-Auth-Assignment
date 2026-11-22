using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IRoleRepository
{
    /// <summary>Finds a role by its name ("Admin", "SafetyManager" or "Driver").</summary>
    Task<Role?> GetByNameAsync(string name, CancellationToken cancellationToken = default);
}
