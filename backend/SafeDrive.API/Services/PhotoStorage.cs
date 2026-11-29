namespace SafeDrive.API.Services;

/// <summary>
/// Saves uploaded photos under <c>wwwroot/uploads/{folder}</c> and serves them as <c>/uploads/{folder}/{file}</c>.
/// Used for profile photos (FR-05) and vehicle photos (FR-07).
/// </summary>
public interface IPhotoStorage
{
    /// <summary>Folder for profile photos.</summary>
    const string Users = "users";

    /// <summary>Folder for vehicle photos.</summary>
    const string Vehicles = "vehicles";

    /// <summary>Null when the file is an acceptable photo; otherwise the reason it was rejected.</summary>
    Task<string?> ValidateAsync(IFormFile? file, CancellationToken cancellationToken = default);

    /// <summary>Saves a validated file under a random name and returns its public URL.</summary>
    Task<string> SaveAsync(IFormFile file, string folder, CancellationToken cancellationToken = default);

    /// <summary>Removes a photo saved by this storage. Null, empty or foreign URLs are ignored.</summary>
    void Delete(string? photoUrl);
}

public sealed class LocalPhotoStorage : IPhotoStorage
{
    public const long MaxBytes = 2 * 1024 * 1024;

    private static readonly string[] AllowedExtensions = { ".jpg", ".jpeg", ".png", ".webp" };
    private static readonly string[] Folders = { IPhotoStorage.Users, IPhotoStorage.Vehicles };

    private readonly string _uploadsRoot;
    private readonly ILogger<LocalPhotoStorage> _logger;

    public LocalPhotoStorage(IWebHostEnvironment env, ILogger<LocalPhotoStorage> logger)
    {
        var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        _uploadsRoot = Path.Combine(webRoot, "uploads");
        _logger = logger;
    }

    public async Task<string?> ValidateAsync(IFormFile? file, CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length == 0) return "No file uploaded.";
        if (file.Length > MaxBytes) return "File is too large (max 2MB).";

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(extension)) return "Only jpg, jpeg, png and webp files are allowed.";

        // The extension is chosen by the client, so also check the file really starts like an image.
        return await HasImageSignatureAsync(file, cancellationToken)
            ? null
            : "The file is not a valid jpg, png or webp image.";
    }

    public async Task<string> SaveAsync(IFormFile file, string folder, CancellationToken cancellationToken = default)
    {
        EnsureKnownFolder(folder);

        var directory = Path.Combine(_uploadsRoot, folder);
        Directory.CreateDirectory(directory);

        // Random name: we never trust the name the client sent.
        var fileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName).ToLowerInvariant()}";
        await using (var stream = File.Create(Path.Combine(directory, fileName)))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        return $"/uploads/{folder}/{fileName}";
    }

    public void Delete(string? photoUrl)
    {
        if (string.IsNullOrEmpty(photoUrl)) return;

        // Only "/uploads/{known folder}/{file}" is ours; anything else is left alone.
        var parts = photoUrl.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length != 3 || parts[0] != "uploads" || !Folders.Contains(parts[1])) return;

        var path = Path.Combine(_uploadsRoot, parts[1], Path.GetFileName(parts[2]));
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            // A leftover file is not worth failing the request for.
            _logger.LogWarning(ex, "Could not delete photo {Path}", path);
        }
    }

    private static void EnsureKnownFolder(string folder)
    {
        if (!Folders.Contains(folder))
            throw new ArgumentOutOfRangeException(nameof(folder), folder, "Unknown photo folder.");
    }

    private static async Task<bool> HasImageSignatureAsync(IFormFile file, CancellationToken cancellationToken)
    {
        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
        if (read < 4) return false;

        var isJpeg = header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;
        var isPng = header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47;
        var isWebp = read >= 12
                     && header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F'
                     && header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P';
        return isJpeg || isPng || isWebp;
    }
}
