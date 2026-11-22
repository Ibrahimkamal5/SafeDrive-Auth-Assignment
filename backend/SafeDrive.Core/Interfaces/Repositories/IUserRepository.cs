using SafeDrive.Core.Entities;

namespace SafeDrive.Core.Interfaces.Repositories;

public interface IUserRepository
{
    /// <summary>Finds a user by e-mail (already normalised to lower case), including the role.</summary>
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>Finds a user by id, including the role.</summary>
    Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>True if any account already uses this e-mail (already normalised to lower case).</summary>
    Task<bool> EmailExistsAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>True if any driver already uses this licence number.</summary>
    Task<bool> LicenceNumberExistsAsync(string licenceNumber, CancellationToken cancellationToken = default);

    Task AddAsync(User user, CancellationToken cancellationToken = default);

    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
