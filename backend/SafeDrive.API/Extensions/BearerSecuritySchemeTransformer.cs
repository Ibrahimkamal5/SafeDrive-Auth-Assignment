using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace SafeDrive.API.Extensions;

/// <summary>
/// Adds the JWT "Bearer" security scheme to the OpenAPI document, which makes Swagger UI show the
/// <b>Authorize</b> button. Paste the token returned by the login endpoint and every request
/// sent from Swagger carries <c>Authorization: Bearer &lt;token&gt;</c>.
/// </summary>
internal sealed class BearerSecuritySchemeTransformer : IOpenApiDocumentTransformer
{
    public const string SchemeName = "Bearer";

    public Task TransformAsync(OpenApiDocument document, OpenApiDocumentTransformerContext context, CancellationToken cancellationToken)
    {
        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        document.Components.SecuritySchemes[SchemeName] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "Log in, copy the token from the response and paste it here (without the word Bearer)."
        };

        // Applies to every operation; endpoints marked [AllowAnonymous] simply ignore the header.
        document.Security ??= new List<OpenApiSecurityRequirement>();
        document.Security.Add(new OpenApiSecurityRequirement
        {
            [new OpenApiSecuritySchemeReference(SchemeName, document)] = new List<string>()
        });

        return Task.CompletedTask;
    }
}
