using SafeDrive.API.Extensions;
using SafeDrive.Infra.Data.Seed;

var builder = WebApplication.CreateBuilder(args);

// ---- Presentation (API) layer ----
builder.Services.AddControllers();
builder.Services.AddSafeDriveOpenApi();      // OpenAPI document + JWT "Authorize" button

// ---- Onion layers wired by Dependency Injection ----
builder.Services.AddCoreServices();                          // Service layer   (SafeDrive.Core)
builder.Services.AddInfrastructure(builder.Configuration);   // Repository layer (SafeDrive.Infra)

var app = builder.Build();

// Create / upgrade the database on startup (applies migrations + reference data).
await app.Services.InitializeDatabaseAsync();

if (app.Environment.IsDevelopment())
{
    app.UseSafeDriveSwagger();               // https://localhost:7001/swagger
}

app.UseHttpsRedirection();
app.UseStaticFiles();                        // serves wwwroot/uploads (profile and vehicle photos)
app.UseAuthorization();
app.MapControllers();

app.Run();
