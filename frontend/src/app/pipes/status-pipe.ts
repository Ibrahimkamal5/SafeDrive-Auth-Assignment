import { Pipe, PipeTransform } from '@angular/core';

/**
 * An account's status for display: `{{ user.isActive | status }}` shows "Active" or "Inactive".
 * Pure (the default): it runs again only when the value changes.
 */
@Pipe({
  name: 'status',
})
export class StatusPipe implements PipeTransform {
  transform(isActive: boolean | null | undefined): string {
    return isActive ? 'Active' : 'Inactive';
  }
}
