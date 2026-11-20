using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IUserRepository
{
    /// <summary>Finds a user by e-mail (already normalised to lower case), including the role.</summary>
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>Finds a user by id, including the role.</summary>
    Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default);
}
