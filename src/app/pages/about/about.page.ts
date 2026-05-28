import { Component } from '@angular/core'
import { Router } from '@angular/router'
import {
    IonHeader,
    IonToolbar,
    IonContent,
    IonButton,
    IonIcon,
    IonBackButton,
    IonButtons,
} from '@ionic/angular/standalone'
import { HeaderService } from '../../services'
import { addIcons } from 'ionicons'
import { arrowBack } from 'ionicons/icons'

@Component({
    selector: 'app-about',
    templateUrl: './about.page.html',
    styleUrls: ['./about.page.scss'],
    standalone: true,
    imports: [IonHeader, IonToolbar, IonContent, IonButton, IonIcon, IonBackButton, IonButtons],
})
export class AboutPage {
    constructor(
        private router: Router,
        public headerService: HeaderService,
    ) {
        addIcons({ arrowBack })
    }

    goBack(): void {
        this.router.navigate(['/tabs/settings'])
    }
}
