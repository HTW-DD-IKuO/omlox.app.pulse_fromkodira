import { Component, effect } from '@angular/core'
import { Router } from '@angular/router'
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel } from '@ionic/angular/standalone'
import { ConfigService } from '../services'
import { addIcons } from 'ionicons'
import { location, list, settings } from 'ionicons/icons'

@Component({
    selector: 'app-tabs',
    templateUrl: 'tabs.page.html',
    styleUrls: ['tabs.page.scss'],
    standalone: true,
    imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
    constructor(
        private configService: ConfigService,
        private router: Router,
    ) {
        addIcons({ location, list, settings })

        // Start with settings tab if not configured
        effect(() => {
            if (!this.configService.isConfigured()) {
                this.router.navigate(['/tabs/settings'])
            }
        })
    }
}
