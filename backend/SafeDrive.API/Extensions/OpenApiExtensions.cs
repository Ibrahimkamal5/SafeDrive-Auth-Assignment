namespace SafeDrive.API.Extensions;

/// <summary>
/// OpenAPI document (built-in ASP.NET Core generator) + Swagger UI with the JWT Authorize button.
/// Document: <c>/openapi/v1.json</c> · UI: <c>/swagger</c> (Development only).
/// </summary>
public static class OpenApiExtensions
{
    public static IServiceCollection AddSafeDriveOpenApi(this IServiceCollection services)
    {
        services.AddOpenApi(options =>
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info.Title = "SafeDrive API";
                document.Info.Version = "v1";
                document.Info.Description = "Driver Behavior & Safety System — Team SafeDrive-04 (Dalil Academy).";
                return Task.CompletedTask;
            });

            options.AddDocumentTransformer<BearerSecuritySchemeTransformer>();
        });

        return services;
    }

    public static WebApplication UseSafeDriveSwagger(this WebApplication app)
    {
        // The document must stay reachable without a token (authorization is secure by default).
        app.MapOpenApi().AllowAnonymous();

        app.UseSwaggerUI(options =>
        {
            options.SwaggerEndpoint("/openapi/v1.json", "SafeDrive API v1");
            options.RoutePrefix = "swagger";
            options.DocumentTitle = "SafeDrive API";
            options.EnablePersistAuthorization();   // keeps the token after a page refresh
            options.DisplayRequestDuration();
        });

        return app;
    }
}
