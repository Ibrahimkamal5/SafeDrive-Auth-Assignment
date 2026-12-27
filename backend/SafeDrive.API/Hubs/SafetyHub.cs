using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using SafeDrive.Core.Common;

namespace SafeDrive.API.Hubs;

/// <summary>
/// Live hub at <c>/hubs/safety</c> (FR-19, #81), with the same JWT as the API (sent as <c>?access_token=</c>, because
/// browsers cannot set headers on WebSockets). Every signed-in user may connect:
/// <list type="bullet">
/// <item>each connection joins its own user group and receives <see cref="NotificationCreated"/> for its own
/// notifications, so the bell updates without reloading (#81);</item>
/// <item>Admins and Safety Managers also join <see cref="SafetyManagersGroup"/> and receive <see cref="EventReceived"/>
/// whenever a driving event is saved (FR-19), and <see cref="TripChanged"/> when a trip starts or ends.
/// Drivers never join it, so they never see other drivers' events.</item>
/// </list>
/// Clients only listen, so the hub has no client-callable methods.
/// </summary>
[Authorize]
public sealed class SafetyHub : Hub
{
    public const string Path = "/hubs/safety";
    public const string SafetyManagersGroup = "safety-managers";
    public const string EventReceived = "eventReceived";
    public const string NotificationCreated = "notificationCreated";
    public const string TripChanged = "tripChanged";

    /// <summary>The group of one user's connections (one per open tab).</summary>
    public static string UserGroup(int userId) => $"user-{userId}";

    public override async Task OnConnectedAsync()
    {
        var user = Context.User;

        // FR-01: like every API endpoint, the hub waits until a temporary password has been changed.
        var mustChange = user?.FindFirst(SafeDriveClaims.MustChangePassword)?.Value;
        if (string.Equals(mustChange, "true", StringComparison.OrdinalIgnoreCase)
            || !int.TryParse(user?.FindFirst(SafeDriveClaims.UserId)?.Value, out var userId))
        {
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(userId));

        var role = user!.FindFirst(SafeDriveClaims.Role)?.Value;
        if (role is RoleNames.Admin or RoleNames.SafetyManager)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, SafetyManagersGroup);
        }

        await base.OnConnectedAsync();
    }
}
