namespace SafeDrive.API.Extensions;

/// <summary>
/// Cross-origin access for the Angular app when it is served from another origin than the API.
/// <para>
/// In development the Angular dev server proxies <c>/api</c>, <c>/hubs</c> and <c>/uploads</c> (proxy.conf.json),
/// so the browser sees one origin and no CORS headers are needed. When the app is hosted separately, its
/// origins are listed under <c>Cors:AllowedOrigins</c>; nothing else is allowed.
/// </para>
/// </summary>
public static class CorsExtensions
{
    public const string PolicyName = "SafeDriveFrontend";
    private const string SectionName = "Cors:AllowedOrigins";

    public static IServiceCollection AddFrontendCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection(SectionName).Get<string[]>() ?? [];

        services.AddCors(options => options.AddPolicy(PolicyName, policy =>
        {
            if (origins.Length == 0)
            {
                return;   // no origins configured: every cross-origin request is refused
            }

            policy.WithOrigins(origins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials()   // SignalR negotiates with credentials
                .WithExposedHeaders("Content-Disposition");   // file name of PDF / Excel reports (FR-28)
        }));

        return services;
    }
}
