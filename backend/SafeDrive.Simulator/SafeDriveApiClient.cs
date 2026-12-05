using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace SafeDrive.Simulator;

/// <summary>The few API calls the simulator needs. Every call goes through the API, never the database.</summary>
public sealed class SafeDriveApiClient : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly HttpClient _http;

    public SafeDriveApiClient(string apiUrl)
    {
        _http = new HttpClient { BaseAddress = new Uri(apiUrl + "/"), Timeout = TimeSpan.FromSeconds(15) };
    }

    /// <summary><c>POST /api/auth/login</c>; keeps the token for every later call.</summary>
    public async Task<string> LoginAsync(string email, string password, CancellationToken ct)
    {
        using var response = await _http.PostAsJsonAsync("api/auth/login", new { email, password }, Json, ct);
        await EnsureSuccessAsync(response, "Login", ct);

        var login = await response.Content.ReadFromJsonAsync<LoginResponse>(Json, ct)
            ?? throw new SimulatorException("Login returned an empty answer.");
        if (login.User.Role != "Driver")
            throw new SimulatorException($"{email} has the {login.User.Role} role; the simulator must log in as a Driver.");

        _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.Token);
        return login.User.FullName;
    }

    /// <summary>A random vehicle from <c>GET /api/vehicles</c>; null when the driver may not read the list.</summary>
    public async Task<Vehicle?> PickVehicleAsync(Random random, CancellationToken ct)
    {
        using var response = await _http.GetAsync("api/vehicles?pageSize=100", ct);
        if (response.StatusCode == HttpStatusCode.Forbidden)
            return null;   // before FR-09 only an Admin can read vehicles
        await EnsureSuccessAsync(response, "Reading the vehicles", ct);

        // FR-09 returns a page ({ items: [...] }); the older API returned a plain array.
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
        var items = document.RootElement.ValueKind == JsonValueKind.Array
            ? document.RootElement
            : document.RootElement.GetProperty("items");
        var vehicles = items.Deserialize<List<Vehicle>>(Json) ?? [];

        return vehicles.Count == 0 ? null : vehicles[random.Next(vehicles.Count)];
    }

    /// <summary><c>POST /api/trips</c>. A 409 (a trip already in progress) returns null so the caller can resume it.</summary>
    public async Task<Trip?> StartTripAsync(int vehicleId, CancellationToken ct)
    {
        using var response = await _http.PostAsJsonAsync("api/trips", new { vehicleId }, Json, ct);
        if (response.StatusCode == HttpStatusCode.Conflict)
            return null;
        await EnsureSuccessAsync(response, "Starting the trip", ct);
        return await response.Content.ReadFromJsonAsync<Trip>(Json, ct);
    }

    /// <summary><c>GET /api/trips/current</c>: the driver's trip in progress, or null (204).</summary>
    public async Task<Trip?> GetCurrentTripAsync(CancellationToken ct)
    {
        using var response = await _http.GetAsync("api/trips/current", ct);
        if (response.StatusCode == HttpStatusCode.NoContent)
            return null;
        await EnsureSuccessAsync(response, "Reading the current trip", ct);
        return await response.Content.ReadFromJsonAsync<Trip>(Json, ct);
    }

    /// <summary><c>POST /api/trips/{id}/events</c> (FR-11).</summary>
    public async Task<SavedEvent> SendEventAsync(int tripId, EventToSend drivingEvent, CancellationToken ct)
    {
        using var response = await _http.PostAsJsonAsync($"api/trips/{tripId}/events", drivingEvent, Json, ct);
        await EnsureSuccessAsync(response, "Sending the event", ct);
        return await response.Content.ReadFromJsonAsync<SavedEvent>(Json, ct)
            ?? throw new SimulatorException("The API returned an empty event.");
    }

    /// <summary>
    /// <c>POST /api/trips/{id}/end</c> (FR-12). Returns null when the API does not have the endpoint yet
    /// (404 or 405), so the simulator can still finish cleanly.
    /// </summary>
    public async Task<Trip?> EndTripAsync(int tripId, decimal distanceKm, CancellationToken ct)
    {
        using var response = await _http.PostAsJsonAsync($"api/trips/{tripId}/end", new { distanceKm }, Json, ct);

        // A route the API does not have answers with an empty body; a real "trip not found" carries ProblemDetails.
        if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.MethodNotAllowed
            && (await response.Content.ReadAsStringAsync(ct)).Length == 0)
            return null;
        await EnsureSuccessAsync(response, "Ending the trip", ct);
        return await response.Content.ReadFromJsonAsync<Trip>(Json, ct);
    }

    public void Dispose() => _http.Dispose();

    /// <summary>Turns an error answer into a readable message, using the ProblemDetails text when there is one.</summary>
    private static async Task EnsureSuccessAsync(HttpResponseMessage response, string action, CancellationToken ct)
    {
        if (response.IsSuccessStatusCode)
            return;

        var detail = "";
        try
        {
            var problem = await response.Content.ReadFromJsonAsync<Problem>(Json, ct);
            detail = problem?.Errors is { Count: > 0 } errors
                ? string.Join(" ", errors.SelectMany(e => e.Value))
                : problem?.Detail ?? problem?.Title ?? "";
        }
        catch (JsonException)
        {
            // Not a ProblemDetails body; the status code alone is the message.
        }

        throw new SimulatorException($"{action} failed: {(int)response.StatusCode} {response.ReasonPhrase}. {detail}".Trim());
    }

    private sealed record LoginResponse(string Token, LoginUser User);
    private sealed record LoginUser(string FullName, string Role);
    private sealed record Problem(string? Title, string? Detail, Dictionary<string, string[]>? Errors);
}

public sealed record Vehicle(int Id, string PlateNumber, string Model);

public sealed record Trip(int Id, int VehicleId, string PlateNumber, DateTime StartedAt, string Status, int EventCount, decimal? Score);

public sealed record EventToSend(string Type, string Severity, decimal SpeedKmh, decimal Latitude, decimal Longitude, DateTime OccurredAt);

public sealed record SavedEvent(int Id, string Type, string Severity, decimal SpeedKmh, DateTime OccurredAt);

/// <summary>An expected failure (wrong password, API down, invalid answer): printed without a stack trace.</summary>
public sealed class SimulatorException(string message) : Exception(message);
