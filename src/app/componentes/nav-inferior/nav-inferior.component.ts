import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { bagHandle, bagHandleOutline, home, homeOutline, person, personOutline, receipt, receiptOutline } from 'ionicons/icons';

export type Seccion = 'inicio' | 'catalogo' | 'apartados' | 'perfil';

/** Barra de navegación inferior (Inicio, Catálogo, Apartados, Perfil). */
@Component({
  selector: 'app-nav-inferior',
  standalone: true,
  imports: [IonicModule, RouterLink],
  host: { style: 'display: block; flex-shrink: 0;' },
  template: `
    <nav class="nav-inferior" aria-label="Navegación principal">
      @for (s of secciones; track s.id) {
        <a [routerLink]="s.ruta" routerDirection="root" [replaceUrl]="true" [class.activo]="activo === s.id"
           [attr.aria-current]="activo === s.id ? 'page' : null">
          <ion-icon [name]="activo === s.id ? s.icono : s.icono + '-outline'" aria-hidden="true"></ion-icon>
          {{ s.texto }}
        </a>
      }
    </nav>
  `,
})
export class NavInferiorComponent {
  @Input() activo: Seccion = 'inicio';

  secciones = [
    { id: 'inicio', texto: 'Inicio', ruta: '/home', icono: 'home' },
    { id: 'catalogo', texto: 'Catálogo', ruta: '/catalogo', icono: 'bag-handle' },
    { id: 'apartados', texto: 'Apartados', ruta: '/apartados', icono: 'receipt' },
    { id: 'perfil', texto: 'Perfil', ruta: '/perfil', icono: 'person' },
  ];

  constructor() {
    addIcons({ home, homeOutline, bagHandle, bagHandleOutline, receipt, receiptOutline, person, personOutline });
  }
}
