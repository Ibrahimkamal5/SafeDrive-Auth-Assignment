namespace SafeDrive.Core.Common;

/// <summary>
/// One page of a server-side paged list. Every list endpoint returns this shape so the Angular
/// pagination component works the same everywhere (FR-06, FR-09, FR-13).
/// </summary>
public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => TotalCount == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);

    public bool HasNextPage => Page < TotalPages;

    public bool HasPreviousPage => Page > 1;

    /// <summary>Maps the items of a page while keeping its paging information.</summary>
    public PagedResult<TOut> Map<TOut>(Func<T, TOut> map) =>
        new(Items.Select(map).ToList(), Page, PageSize, TotalCount);
}
