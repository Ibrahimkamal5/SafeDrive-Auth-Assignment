using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Users;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Exceptions;
using SafeDrive.Core.Interfaces.External;
using SafeDrive.Core.Interfaces.Repositories;
using SafeDrive.Core.Interfaces.Services;

namespace SafeDrive.Core.Services;

public sealed class UserService : IUserService
{
    private readonly IUserRepository _users;
    private readonly IRoleRepository _roles;
    private readonly IPasswordHasher _passwordHasher;

    public UserService(IUserRepository users, IRoleRepository roles, IPasswordHasher passwordHasher)
    {
        _users = users;
        _roles = roles;
        _passwordHasher = passwordHasher;
    }

    public async Task<UserDto> CreateAsync(CreateUserRequest request, CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await _users.EmailExistsAsync(email, cancellationToken))
        {
            throw new ConflictException("A user with this email already exists.");
        }

        var role = await _roles.GetByNameAsync(request.Role, cancellationToken)
                   ?? throw new BadRequestException("Role must be Admin, SafetyManager or Driver.");

        var isDriver = role.Name == RoleNames.Driver;
        var licenceNumber = string.IsNullOrWhiteSpace(request.LicenceNumber)
            ? null
            : request.LicenceNumber.Trim().ToUpperInvariant();

        if (!isDriver && (licenceNumber is not null || request.JoinedAt is not null))
        {
            throw new BadRequestException("Licence number and join date apply to drivers only.");
        }

        if (licenceNumber is not null && await _users.LicenceNumberExistsAsync(licenceNumber, cancellationToken))
        {
            throw new ConflictException("A driver with this licence number already exists.");
        }

        var user = new User
        {
            Role = role,
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = request.PhoneNumber.Trim(),
            PasswordHash = _passwordHasher.Hash(request.TemporaryPassword),
            MustChangePassword = true,   // FR-01: the temporary password must be replaced at first login
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            LicenceNumber = isDriver ? licenceNumber : null,
            JoinedAt = isDriver ? ResolveJoinedAt(request.JoinedAt) : null
        };

        await _users.AddAsync(user, cancellationToken);
        await _users.SaveChangesAsync(cancellationToken);

        return UserDto.From(user);
    }

    public async Task<UserDto> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(id, cancellationToken)
                   ?? throw new NotFoundException($"User {id} was not found.");

        return UserDto.From(user);
    }

    /// <summary>Stores the join date as a UTC date (PostgreSQL timestamptz needs UTC); never in the future.</summary>
    private static DateTime ResolveJoinedAt(DateTime? joinedAt)
    {
        var today = DateTime.UtcNow.Date;
        if (joinedAt is null)
        {
            return DateTime.SpecifyKind(today, DateTimeKind.Utc);
        }

        var date = joinedAt.Value.Kind == DateTimeKind.Local ? joinedAt.Value.ToUniversalTime().Date : joinedAt.Value.Date;
        if (date > today)
        {
            throw new BadRequestException("Join date cannot be in the future.");
        }

        return DateTime.SpecifyKind(date, DateTimeKind.Utc);
    }
}
