using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.Common;

/// <summary>
/// Shared paging parameters for every list endpoint (<c>?page=1&amp;pageSize=10</c>).
/// Inherit from it in a list's query class so all lists page the same way.
/// </summary>
public class PagedQuery
{
    public const int MaxPageSize = 100;

    [Range(1, int.MaxValue, ErrorMessage = "Page must be 1 or more.")]
    public int Page { get; set; } = 1;

    [Range(1, MaxPageSize, ErrorMessage = "PageSize must be between 1 and 100.")]
    public int PageSize { get; set; } = 10;

    /// <summary>Rows to skip for the current page. A method, not a property, so it is not a query parameter.</summary>
    public int RowsToSkip() => (Page - 1) * PageSize;
}
