using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using SafeDrive.Core.Common;

namespace SafeDrive.API.Hubs;

/// <summary>
/// Live monitoring hub (FR-19, brief §6.1) at <c>/hubs/safety</c>. Only Admins and Safety Managers may connect,
/// with the same JWT as the API (sent as <c>?access_token=</c>, because browsers cannot set headers on WebSockets).
/// Each connection joins <see cref="SafetyManagersGroup"/>; the server pushes <see cref="EventReceived"/> to that
/// group whenever a driving event is saved. Clients only listen, so the hub has no client-callable methods.
/// </summary>
[Authorize(Roles = RoleNames.Staff)]
public sealed class SafetyHub : Hub
{
    public const string Path = "/hubs/safety";
    public const string SafetyManagersGroup = "safety-managers";
    public const string EventReceived = "eventReceived";

    public override async Task OnConnectedAsync()
    {
        // FR-01: like every API endpoint, the live feed waits until a temporary password has been changed.
        var mustChange = Context.User?.FindFirst(SafeDriveClaims.MustChangePassword)?.Value;
        if (string.Equals(mustChange, "true", StringComparison.OrdinalIgnoreCase))
        {
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, SafetyManagersGroup);
        await base.OnConnectedAsync();
    }
}
