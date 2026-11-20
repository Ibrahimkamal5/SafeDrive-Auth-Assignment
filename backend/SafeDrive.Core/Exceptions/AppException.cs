namespace SafeDrive.Core.Exceptions;

/// <summary>
/// Base class for expected business errors. Services throw these; the API's global exception handler
/// turns each one into the matching HTTP status with a ProblemDetails body, so services never deal with HTTP.
/// </summary>
public abstract class AppException : Exception
{
    protected AppException(string message) : base(message)
    {
    }
}
