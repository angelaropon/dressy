import { Component, computed, signal } from '@angular/core';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  checkmarkCircle,
  chevronForward,
  closeCircle,
  cubeOutline,
  qrCodeOutline,
  receiptOutline,
  timeOutline,
} from 'ionicons/icons';
import { AuthService } from '../../services/auth.service';
import { Apartado, ApartadosService, EstadoApartado } from '../../services/apartados.service';
import { CloudinaryService } from '../../services/nube/cloudinary.service';
import { mensajeError } from '../../utils/errores';
import { etiquetaEstado } from '../../utils/estados';
import { NavInferiorComponent } from '../../componentes/nav-inferior/nav-inferior.component';
import { EscanerService } from '../../services/escaner.service';

type Filtro = 'todos' | EstadoApartado;

const ACTIVOS: EstadoApartado[] = ['Pendiente', 'Listo para recoger'];

@Component({
  selector: 'app-apartados',
  templateUrl: './apartados.page.html',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink, CurrencyPipe, NgTemplateOutlet, NavInferiorComponent],
})
export class ApartadosPage {
  apartados = signal<Apartado[]>([]);
  cargando = signal(false);
  error = signal('');
  esEmpleado = signal(false);
  miId = signal(0);

  /** Empleado: ver los de clientes o los suyos */
  vista = signal<'clientes' | 'mios'>('clientes');
  filtro = signal<Filtro>('todos');
  busqueda = signal('');

  filtros = computed<{ id: Filtro; texto: string }[]>(() => [
    { id: 'todos', texto: 'Todos' },
    { id: 'Pendiente', texto: 'Pendientes' },
    { id: 'Listo para recoger', texto: 'Listos' },
    { id: 'Entregado', texto: this.esEmpleado() ? 'Entregados' : 'Recogidos' },
    { id: 'Cancelado', texto: 'Cancelados' },
  ]);

  /** Apartados de la vista actual (sin filtrar por estado) */
  base = computed(() => {
    const todos = this.apartados();
    if (!this.esEmpleado()) return todos;
    const mios = (a: Apartado) => a.id_usuario === this.miId();
    return this.vista() === 'mios' ? todos.filter(mios) : todos.filter((a) => !mios(a));
  });

  visibles = computed(() => {
    const f = this.filtro();
    const q = this.busqueda().trim().toLowerCase();
    return this.base().filter(
      (a) =>
        (f === 'todos' || a.estado === f) &&
        (!q || a.folio.toLowerCase().includes(q) || a.producto.toLowerCase().includes(q) || a.cliente.toLowerCase().includes(q))
    );
  });

  activos = computed(() => this.visibles().filter((a) => ACTIVOS.includes(a.estado)));
  historial = computed(() => this.visibles().filter((a) => !ACTIVOS.includes(a.estado)));

  cuantos = (f: Filtro) => (f === 'todos' ? this.base().length : this.base().filter((a) => a.estado === f).length);

  titulo = computed(() =>
    !this.esEmpleado() ? 'Mis apartados' : this.vista() === 'mios' ? 'Mis apartados' : 'Apartados de clientes'
  );

  constructor(
    private servicio: ApartadosService,
    private auth: AuthService,
    private router: Router,
    public cloudinary: CloudinaryService,
    public escaner: EscanerService
  ) {
    addIcons({ bagHandleOutline, checkmarkCircle, chevronForward, closeCircle, cubeOutline, qrCodeOutline, receiptOutline, timeOutline });
  }

  async ionViewWillEnter() {
    const u = await this.auth.usuarioActual();
    this.esEmpleado.set(u?.rol === 'empleado');
    this.miId.set(u?.id_usuario ?? 0);
    await this.cargar();
  }

  async cargar(evento?: any) {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.apartados.set(await this.servicio.listar());
    } catch (e: any) {
      if (e?.status === 401) {
        await this.auth.olvidarSesion();
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      // Sin conexión: muestra los tickets guardados en el celular
      const locales = await this.servicio.ticketsLocales();
      this.apartados.set(locales);
      this.error.set(mensajeError(e) + (locales.length ? '. Mostrando tickets guardados en tu celular.' : ''));
    } finally {
      this.cargando.set(false);
      evento?.target?.complete();
    }
  }

  cambiarVista(v: any) {
    this.vista.set(v === 'mios' ? 'mios' : 'clientes');
    this.filtro.set('todos');
  }

  etiqueta(estado: string): string {
    return etiquetaEstado(estado, this.esEmpleado());
  }

  claseEstado(estado: string): string {
    return 'estado estado-' + estado.toLowerCase().replace(/\s+/g, '-');
  }

  icono(estado: string): string {
    return { Pendiente: 'time-outline', 'Listo para recoger': 'bag-handle-outline', Entregado: 'checkmark-circle', Cancelado: 'close-circle' }[estado] ?? 'receipt-outline';
  }

  fotoRespaldo(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith('sin-foto.svg')) img.src = 'assets/sin-foto.svg';
  }
}
