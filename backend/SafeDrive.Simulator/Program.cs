using System.Globalization;
using SafeDrive.Simulator;

// SafeDrive driving simulator (FR-11, brief §6.1): plays the vehicle's tracking device in the demo.
// Flow: log in as a driver -> start a trip (or resume the one in progress) -> send events -> end the trip.

SimulatorOptions options;
try
{
    options = SimulatorOptions.Parse(args);
}
catch (ArgumentException ex)
{
    Console.Error.WriteLine(ex.Message);
    Console.Error.WriteLine(SimulatorOptions.Usage);
    return 2;
}

if (options.ShowHelp)
{
    Console.WriteLine(SimulatorOptions.Usage);
    return 0;
}

var password = options.Password;
if (string.IsNullOrEmpty(password))
{
    Console.Write($"Password for {options.Email}: ");
    password = ReadHiddenLine();
}

// Ctrl+C stops sending events but still ends the trip, so no trip is left In Progress by accident.
using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    stop.Cancel();
    Console.WriteLine();
    Console.WriteLine("Stopping: ending the trip...");
};

var random = new Random();
var profile = options.Profile;
using var api = new SafeDriveApiClient(options.ApiUrl);

try
{
    // 1. Log in.
    var driverName = await api.LoginAsync(options.Email, password, CancellationToken.None);
    Console.WriteLine($"Logged in as {driverName} ({options.Email}) on {options.ApiUrl}");

    // 2. Start a trip, or carry on with the one already in progress (a second start is 409).
    var trip = await StartOrResumeTripAsync();
    Console.WriteLine($"Trip #{trip.Id} in {trip.PlateNumber}, profile '{profile.Name}'. Press Ctrl+C to stop early.");
    Console.WriteLine();

    // 3. Send the events.
    var route = new Route(random);
    var total = options.Events ?? profile.DefaultEvents;
    var sent = 0;

    for (var i = 1; i <= total && !stop.IsCancellationRequested; i++)
    {
        var delay = options.DelaySeconds
            ?? profile.MinDelaySeconds + random.NextDouble() * (profile.MaxDelaySeconds - profile.MinDelaySeconds);
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(delay), stop.Token);
        }
        catch (OperationCanceledException)
        {
            break;
        }

        route.Advance();
        var drivingEvent = NextEvent(route);
        var saved = await api.SendEventAsync(trip.Id, drivingEvent, CancellationToken.None);
        sent++;

        Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
            "[{0,2}/{1}] {2:HH:mm:ss}  {3,-17} {4,-6} {5,5:0.0} km/h  ({6:0.0000}, {7:0.0000})  event #{8}",
            i, total, saved.OccurredAt.ToLocalTime(), saved.Type, saved.Severity, saved.SpeedKmh,
            drivingEvent.Latitude, drivingEvent.Longitude, saved.Id));
    }

    // 4. End the trip with the distance driven.
    var distanceKm = Math.Round((decimal)Math.Max(route.DistanceKm, 0.1), 2);
    Console.WriteLine();
    Console.WriteLine($"Sent {sent} event(s), drove {distanceKm} km.");

    var ended = await api.EndTripAsync(trip.Id, distanceKm, CancellationToken.None);
    Console.WriteLine($"Trip #{ended.Id} ended: {ended.Status}, score {ended.Score?.ToString("0.##", CultureInfo.InvariantCulture) ?? "-"}.");

    return 0;
}
catch (SimulatorException ex)
{
    Console.Error.WriteLine(ex.Message);
    return 1;
}
catch (HttpRequestException ex)
{
    Console.Error.WriteLine($"Cannot reach the API at {options.ApiUrl}: {ex.Message}. Is SafeDrive.API running?");
    return 1;
}
catch (TaskCanceledException)
{
    Console.Error.WriteLine($"The API at {options.ApiUrl} did not answer in time.");
    return 1;
}

async Task<Trip> StartOrResumeTripAsync()
{
    var current = await api.GetCurrentTripAsync(CancellationToken.None);
    if (current is not null)
    {
        Console.WriteLine($"Resuming trip #{current.Id}, already in progress since {current.StartedAt.ToLocalTime():g}.");
        return current;
    }

    if (options.VehicleId is int chosen)
    {
        return await StartInAsync(chosen)
            ?? throw new SimulatorException($"Vehicle {chosen} is already on a trip in progress. Choose another one.");
    }

    var vehicles = await api.GetVehiclesInRandomOrderAsync(random, CancellationToken.None);
    if (vehicles.Count == 0)
        throw new SimulatorException("No vehicle to drive: pass one with --vehicle <id>.");

    foreach (var vehicle in vehicles)
    {
        var trip = await StartInAsync(vehicle.Id);
        if (trip is not null)
            return trip;
    }

    throw new SimulatorException("Every vehicle is already on a trip in progress. Try again later.");
}

// 409 has two causes: this driver's trip was started between the two calls (carry on with it),
// or the vehicle is already on another driver's trip (null: the caller tries another vehicle).
async Task<Trip?> StartInAsync(int vehicleId)
{
    return await api.StartTripAsync(vehicleId, CancellationToken.None)
        ?? await api.GetCurrentTripAsync(CancellationToken.None);
}

EventToSend NextEvent(Route route)
{
    var type = DrivingProfile.Pick(profile.Types, random);
    var severity = DrivingProfile.Pick(profile.Severities, random);

    // A speeding event is above the 90 km/h limit; the others happen at any speed of the profile.
    var minSpeed = type == "Speeding" ? Math.Max(profile.MinSpeedKmh, 95) : profile.MinSpeedKmh;
    var maxSpeed = type == "Speeding" ? Math.Max(profile.MaxSpeedKmh, 120) : profile.MaxSpeedKmh;
    var speed = minSpeed + random.NextDouble() * (maxSpeed - minSpeed);

    return new EventToSend(
        type,
        severity,
        Math.Round((decimal)speed, 1),
        Math.Round((decimal)route.Latitude, 6),
        Math.Round((decimal)route.Longitude, 6),
        DateTime.UtcNow);
}

static string ReadHiddenLine()
{
    if (Console.IsInputRedirected)
        return Console.ReadLine() ?? "";

    var text = new System.Text.StringBuilder();
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (key.Key == ConsoleKey.Enter)
            break;
        if (key.Key == ConsoleKey.Backspace)
        {
            if (text.Length > 0)
                text.Length--;
            continue;
        }

        text.Append(key.KeyChar);
    }

    Console.WriteLine();
    return text.ToString();
}
