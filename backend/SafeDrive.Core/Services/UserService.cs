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
    private readonly IAuditLogService _auditLog;

    public UserService(IUserRepository users, IRoleRepository roles, IPasswordHasher passwordHasher, IAuditLogService auditLog)
    {
        _users = users;
        _roles = roles;
        _passwordHasher = passwordHasher;
        _auditLog = auditLog;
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
        var licenceNumber = NormalizeLicence(request.LicenceNumber);

        if (!isDriver && (licenceNumber is not null || request.JoinedAt is not null))
        {
            throw new BadRequestException("Licence number and join date apply to drivers only.");
        }

        if (licenceNumber is not null && await _users.LicenceNumberExistsAsync(licenceNumber, null, cancellationToken))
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

    public async Task<PagedResult<UserDto>> SearchAsync(UserQuery query, CancellationToken cancellationToken = default)
    {
        var page = await _users.SearchAsync(query, cancellationToken);
        return page.Map(UserDto.From);
    }

    public async Task<UserDto> ChangeRoleAsync(int actorId, int userId, ChangeRoleRequest request, CancellationToken cancellationToken = default)
    {
        if (actorId == userId)
        {
            throw new BadRequestException("You cannot change your own role.");
        }

        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException($"User {userId} was not found.");

        if (user.Role.Name == request.Role)
        {
            return UserDto.From(user);   // nothing to change; the call is idempotent
        }

        var role = await _roles.GetByNameAsync(request.Role, cancellationToken)
                   ?? throw new BadRequestException("Role must be Admin, SafetyManager or Driver.");

        if (user.Role.Name == RoleNames.Admin && user.IsActive)
        {
            await EnsureAnotherActiveAdminAsync(cancellationToken);
        }

        var previousRole = user.Role.Name;
        var wasDriver = previousRole == RoleNames.Driver;
        user.Role = role;

        if (role.Name == RoleNames.Driver)
        {
            user.JoinedAt ??= DateTime.SpecifyKind(DateTime.UtcNow.Date, DateTimeKind.Utc);
        }
        else if (wasDriver)
        {
            // Driver-only fields are null for the other roles (see User). Trips stay in history.
            user.LicenceNumber = null;
            user.JoinedAt = null;
            user.CurrentScore = null;
            user.RiskLevel = null;
        }

        _auditLog.Record(actorId, AuditActions.RoleChanged, AuditEntities.User, user.Id,
            new { user = user.FullName, role = new { from = previousRole, to = role.Name } });

        await _users.SaveChangesAsync(cancellationToken);
        return UserDto.From(user);
    }

    public async Task<UserDto> ChangeStatusAsync(int actorId, int userId, ChangeStatusRequest request, CancellationToken cancellationToken = default)
    {
        var activate = request.IsActive!.Value;   // [Required] on the DTO guarantees a value

        if (actorId == userId && !activate)
        {
            throw new BadRequestException("You cannot deactivate your own account.");
        }

        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException($"User {userId} was not found.");

        if (user.IsActive == activate)
        {
            return UserDto.From(user);   // already in the requested state
        }

        if (!activate && user.Role.Name == RoleNames.Admin)
        {
            await EnsureAnotherActiveAdminAsync(cancellationToken);
        }

        user.IsActive = activate;
        _auditLog.Record(actorId, activate ? AuditActions.UserReactivated : AuditActions.UserDeactivated,
            AuditEntities.User, user.Id, new { user = user.FullName, email = user.Email, role = user.Role.Name });

        await _users.SaveChangesAsync(cancellationToken);
        return UserDto.From(user);
    }

    public async Task<UserDto> UnlockAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException($"User {userId} was not found.");

        if (user.FailedLoginCount == 0 && user.LockedAt is null)
        {
            return UserDto.From(user);   // not locked; the call is idempotent
        }

        LoginLockout.Reset(user);
        await _users.SaveChangesAsync(cancellationToken);
        return UserDto.From(user);
    }

    public async Task<UserDto> UpdateAsync(int userId, UpdateUserRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException($"User {userId} was not found.");

        var isDriver = user.Role.Name == RoleNames.Driver;
        var licenceNumber = NormalizeLicence(request.LicenceNumber);

        if (!isDriver && (licenceNumber is not null || request.JoinedAt is not null))
        {
            throw new BadRequestException("Licence number and join date apply to drivers only.");
        }

        if (licenceNumber is not null && licenceNumber != user.LicenceNumber
            && await _users.LicenceNumberExistsAsync(licenceNumber, user.Id, cancellationToken))
        {
            throw new ConflictException("A driver with this licence number already exists.");
        }

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber.Trim();

        if (isDriver)
        {
            user.LicenceNumber = licenceNumber;
            if (request.JoinedAt is not null)
            {
                user.JoinedAt = ResolveJoinedAt(request.JoinedAt);
            }
        }

        await _users.SaveChangesAsync(cancellationToken);
        return UserDto.From(user);
    }

    public async Task<UserDto> UpdateProfileAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException("User not found.");

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber.Trim();

        await _users.SaveChangesAsync(cancellationToken);
        return UserDto.From(user);
    }

    public async Task<(UserDto User, string? PreviousPhotoUrl)> SetPhotoAsync(int userId, string? photoUrl, CancellationToken cancellationToken = default)
    {
        var user = await _users.GetByIdAsync(userId, cancellationToken)
                   ?? throw new NotFoundException("User not found.");

        var previous = user.PhotoUrl;
        if (previous != photoUrl)
        {
            user.PhotoUrl = photoUrl;
            await _users.SaveChangesAsync(cancellationToken);
        }

        return (UserDto.From(user), previous);
    }

    private static string? NormalizeLicence(string? licenceNumber) =>
        string.IsNullOrWhiteSpace(licenceNumber) ? null : licenceNumber.Trim().ToUpperInvariant();

    /// <summary>The system must always keep at least one active Admin who can manage accounts.</summary>
    private async Task EnsureAnotherActiveAdminAsync(CancellationToken cancellationToken)
    {
        if (await _users.CountActiveAdminsAsync(cancellationToken) <= 1)
        {
            throw new ConflictException("The system must keep at least one active Admin.");
        }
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
