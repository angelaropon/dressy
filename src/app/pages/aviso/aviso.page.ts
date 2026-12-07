import { ChangeDetectorRef, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NavController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';
import { ConsentimientoService } from '../../services/consentimiento.service';

@Component({
  selector: 'app-aviso',
  templateUrl: './aviso.page.html',
  standalone: false,
})
export class AvisoPage {
  /** Cuando se abre desde "Mi perfil" solo se consulta; no cambia el consentimiento del registro. */
  soloLectura = false;

  constructor(
    private nav: NavController,
    private route: ActivatedRoute,
    private consentimiento: ConsentimientoService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ shieldCheckmarkOutline });
  }

  ionViewWillEnter() {
    this.soloLectura = this.route.snapshot.queryParamMap.get('desde') === 'perfil';
    this.cdr.markForCheck();
  }

  responder(acepta: boolean) {
    this.consentimiento.respuesta = acepta;
    this.nav.navigateBack('/registro');
  }

  volver() {
    this.nav.navigateBack('/perfil');
  }
}
