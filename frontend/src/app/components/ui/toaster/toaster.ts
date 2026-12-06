import { Component, inject } from '@angular/core';
import { ToastService } from '../../../services/toast';
import { Icon } from '../icon/icon';

/** Shows the ToastService messages in the bottom-right corner (#79). Placed once, in the root component. */
@Component({
  selector: 'app-toaster',
  imports: [Icon],
  templateUrl: './toaster.html',
  styleUrl: './toaster.css',
})
export class Toaster {
  protected readonly toastService = inject(ToastService);
}
