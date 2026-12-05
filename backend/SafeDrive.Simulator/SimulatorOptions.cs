namespace SafeDrive.Simulator;

/// <summary>Command-line options. Every option has a default, so <c>dotnet run</c> alone starts a safe demo trip.</summary>
public sealed class SimulatorOptions
{
    public const string PasswordVariable = "SAFEDRIVE_DRIVER_PASSWORD";

    public string ApiUrl { get; private set; } = "http://localhost:5001";
    public string Email { get; private set; } = "driver1@safedrive.local";

    /// <summary>From --password, else the SAFEDRIVE_DRIVER_PASSWORD environment variable, else asked on the console.</summary>
    public string? Password { get; private set; } = Environment.GetEnvironmentVariable(PasswordVariable);

    public DrivingProfile Profile { get; private set; } = DrivingProfile.Safe;

    /// <summary>Vehicle to drive; when empty a random vehicle from <c>GET /api/vehicles</c> is used.</summary>
    public int? VehicleId { get; private set; }

    /// <summary>Number of events to send; when empty the profile decides (safe 5, risky 15).</summary>
    public int? Events { get; private set; }

    /// <summary>Seconds between two events; when empty the profile decides (safe 8 - 12, risky 2 - 4).</summary>
    public double? DelaySeconds { get; private set; }

    public bool ShowHelp { get; private set; }

    public const string Usage = """
        SafeDrive driving simulator: logs in as a driver, starts a trip, sends driving events, ends the trip.

        dotnet run --project SafeDrive.Simulator -- [options]

          --api <url>          API address                        (default http://localhost:5001)
          --email <email>      Driver account                     (default driver1@safedrive.local)
          --password <pwd>     Driver password                    (default: SAFEDRIVE_DRIVER_PASSWORD, else asked)
          --profile <name>     safe or risky                      (default safe)
          --vehicle <id>       Vehicle to drive                   (default: a random vehicle)
          --events <n>         Number of events, 1 - 200          (default: safe 5, risky 15)
          --delay <seconds>    Seconds between events, 0 - 60     (default: safe 8-12, risky 2-4)
          --help               Show this text

        Example: dotnet run --project SafeDrive.Simulator -- --profile risky --events 10 --delay 1
        Press Ctrl+C to stop early; the trip is still ended.
        """;

    /// <summary>Reads the arguments; throws <see cref="ArgumentException"/> with a readable message on a bad one.</summary>
    public static SimulatorOptions Parse(string[] args)
    {
        var options = new SimulatorOptions();

        for (var i = 0; i < args.Length; i++)
        {
            var name = args[i].ToLowerInvariant();
            if (name is "--help" or "-h" or "/?")
            {
                options.ShowHelp = true;
                continue;
            }

            if (i + 1 >= args.Length)
                throw new ArgumentException($"{args[i]} needs a value.");
            var value = args[++i];

            switch (name)
            {
                case "--api":
                    options.ApiUrl = value.TrimEnd('/');
                    break;
                case "--email":
                    options.Email = value;
                    break;
                case "--password":
                    options.Password = value;
                    break;
                case "--profile":
                    options.Profile = value.ToLowerInvariant() switch
                    {
                        "safe" => DrivingProfile.Safe,
                        "risky" => DrivingProfile.Risky,
                        _ => throw new ArgumentException("--profile must be safe or risky.")
                    };
                    break;
                case "--vehicle":
                    options.VehicleId = int.TryParse(value, out var vehicleId) && vehicleId > 0
                        ? vehicleId
                        : throw new ArgumentException("--vehicle must be a positive number.");
                    break;
                case "--events":
                    options.Events = int.TryParse(value, out var events) && events is >= 1 and <= 200
                        ? events
                        : throw new ArgumentException("--events must be between 1 and 200.");
                    break;
                case "--delay":
                    options.DelaySeconds = double.TryParse(value, System.Globalization.CultureInfo.InvariantCulture, out var delay) && delay is >= 0 and <= 60
                        ? delay
                        : throw new ArgumentException("--delay must be between 0 and 60 seconds.");
                    break;
                default:
                    throw new ArgumentException($"Unknown option {args[i - 1]}. Use --help to see the options.");
            }
        }

        return options;
    }
}
