using SafeDrive.API.Extensions;

var builder = WebApplication.CreateBuilder(args);

// ---- Presentation (API) layer ----
builder.Services.AddControllers();
builder.Services.AddOpenApi();               // Swagger UI + JWT "Authorize" button: issue #1

// ---- Onion layers wired by Dependency Injection ----
builder.Services.AddCoreServices();                          // Service layer   (SafeDrive.Core)
builder.Services.AddInfrastructure(builder.Configuration);   // Repository layer (SafeDrive.Infra)

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseStaticFiles();                        // serves wwwroot/uploads (profile and vehicle photos)
app.UseAuthorization();
app.MapControllers();

app.Run();
