using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SafeDrive.Core.Exceptions;

namespace SafeDrive.API.Middleware;

/// <summary>
/// Turns exceptions into RFC 7807 ProblemDetails responses so every error has the same JSON shape.
/// Business exceptions from the service layer map to their status code with their message;
/// anything else is logged and returned as a generic 500 without internal details.
/// </summary>
public sealed class GlobalExceptionHandler : IExceptionHandler
{
    /// <summary>Partial unique index on Trips: one trip In Progress per driver (TripConfiguration).</summary>
    private const string OneTripInProgressIndex = "UX_Trips_OneInProgressPerDriver";
    private const string OneTripPerVehicleIndex = "UX_Trips_OneInProgressPerVehicle";

    private readonly IProblemDetailsService _problemDetailsService;
    private readonly ILogger<GlobalExceptionHandler> _logger;

    public GlobalExceptionHandler(IProblemDetailsService problemDetailsService, ILogger<GlobalExceptionHandler> logger)
    {
        _problemDetailsService = problemDetailsService;
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            BadRequestException => (StatusCodes.Status400BadRequest, "Bad request"),
            UnauthorizedException => (StatusCodes.Status401Unauthorized, "Unauthorized"),
            ForbiddenException => (StatusCodes.Status403Forbidden, "Forbidden"),
            NotFoundException => (StatusCodes.Status404NotFound, "Not found"),
            ConflictException => (StatusCodes.Status409Conflict, "Conflict"),
            // Safety net for races the service checks cannot see (two requests with the same e-mail at once).
            DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } }
                => (StatusCodes.Status409Conflict, "Conflict"),
            _ => (StatusCodes.Status500InternalServerError, "Server error")
        };

        if (status == StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(exception, "Unhandled exception for {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        }

        httpContext.Response.StatusCode = status;

        return await _problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = new ProblemDetails
            {
                Status = status,
                Title = title,
                Detail = exception switch
                {
                    AppException => exception.Message,
                    // Two "start trip" requests at the same moment: the second hits the one-trip-in-progress index (#13).
                    DbUpdateException { InnerException: PostgresException { ConstraintName: OneTripInProgressIndex } }
                        => "You already have a trip in progress. End it before starting a new one.",
                    // Two drivers start a trip in the same vehicle at the same moment (#121).
                    DbUpdateException { InnerException: PostgresException { ConstraintName: OneTripPerVehicleIndex } }
                        => "This vehicle is already on a trip in progress. Choose another vehicle.",
                    DbUpdateException when status == StatusCodes.Status409Conflict => "A record with the same unique value already exists.",
                    _ => "An unexpected error occurred."
                }
            }
        });
    }
}
