import { Injectable } from '@angular/core'
import { ToastController } from '@ionic/angular'

@Injectable({
    providedIn: 'root',
})
export class ClipboardService {
    constructor(private toastController: ToastController) {}

    async copyToClipboard(value: string, fieldName?: string): Promise<void> {
        try {
            await navigator.clipboard.writeText(value)
            await this.showSuccessToast(fieldName ? `${fieldName} copied!` : 'Copied to clipboard!')
        } catch (error) {
            console.error('Failed to copy to clipboard:', error)
            await this.showErrorToast('Failed to copy to clipboard')
        }
    }

    private async showSuccessToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 2000,
            color: 'success',
            position: 'bottom',
        })
        await toast.present()
    }

    private async showErrorToast(message: string): Promise<void> {
        const toast = await this.toastController.create({
            message,
            duration: 3000,
            color: 'danger',
            position: 'bottom',
        })
        await toast.present()
    }
}
