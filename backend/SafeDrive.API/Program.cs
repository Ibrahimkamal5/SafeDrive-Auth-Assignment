using System.Text.Json.Serialization;
using SafeDrive.API.Extensions;
using SafeDrive.API.Filters;
using SafeDrive.API.Hubs;
using SafeDrive.API.Middleware;
using SafeDrive.API.Services;
using SafeDrive.Core.Interfaces.Services;
using SafeDrive.Infra.Data.Seed;
using SafeDrive.Infra.External.Email;

var builder = WebApplication.CreateBuilder(args);

// ---- Presentation (API) layer ----
builder.Services.AddControllers(options =>
        options.Filters.Add<PasswordChangeRequiredFilter>())    // temporary password must be changed first (#4)
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter())); // enums as names (API contract, #3)
builder.Services.AddSafeDriveOpenApi();                       // OpenAPI document + JWT "Authorize" button
builder.Services.AddProblemDetails();                         // RFC 7807 error bodies
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddJwtAuthentication(builder.Configuration); // JWT bearer, secure by default (#5)
builder.Services.AddFrontendCors(builder.Configuration);      // Cors:AllowedOrigins, for a separately hosted frontend
builder.Services.AddSingleton<IPhotoStorage, LocalPhotoStorage>(); // profile and vehicle photos (#8, #10)
builder.Services.AddSignalR()                                 // live hub: driving events (FR-19), notifications (#81)
    .AddJsonProtocol(options =>
        options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddSingleton<ILiveEventPublisher, SignalRLiveEventPublisher>();
builder.Services.AddSingleton<INotificationPublisher, SignalRNotificationPublisher>();

// ---- Onion layers wired by Dependency Injection ----
builder.Services.AddCoreServices();                          // Service layer   (SafeDrive.Core)
builder.Services.AddInfrastructure(builder.Configuration);   // Repository layer (SafeDrive.Infra)
builder.Services.AddBackgroundJobs(builder.Configuration);   // Hangfire + PostgreSQL storage (#23)

// Development emails go to .eml files under the API folder unless Smtp:Host is set (#23).
builder.Services.PostConfigure<SmtpOptions>(options =>
    options.PickupDirectory = Path.Combine(builder.Environment.ContentRootPath, options.PickupDirectory));

var app = builder.Build();

// Create / upgrade the database on startup (migrations + reference data + demo accounts).
await app.Services.InitializeDatabaseAsync();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSafeDriveSwagger();               // https://localhost:7001/swagger
}

app.UseHttpsRedirection();
app.UseStaticFiles();                        // serves wwwroot/uploads (profile and vehicle photos)
app.UseCors(CorsExtensions.PolicyName);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHub<SafetyHub>(SafetyHub.Path);       // /hubs/safety: driving events for staff (FR-19), own notifications for everyone (#81)
app.UseBackgroundJobs();                     // /hangfire dashboard (Admin) + recurring jobs (#23)

app.Run();
