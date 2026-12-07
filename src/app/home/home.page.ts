import { ChangeDetectorRef, Component, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Apartado, ApartadosService } from '../services/apartados.service';
import { CatalogoService, Producto } from '../services/catalogo.service';
import { CloudinaryService } from '../services/nube/cloudinary.service';
import { Clima, ClimaService } from '../services/externas/clima.service';
import { PushService } from '../services/push.service';
import { EscanerService } from '../services/escaner.service';
import { addIcons } from 'ionicons';
import {
  add,
  bagHandleOutline,
  checkmarkDoneOutline,
  chevronForward,
  receiptOutline,
  shirtOutline,
  storefrontOutline,
  ticketOutline,
  timeOutline,
  qrCodeOutline,
} from 'ionicons/icons';

interface CategoriaInicio {
  id: number;
  nombre: string;
  foto: string | null;
  total: number;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage {
  nombre = '';
  esEmpleado = false;
  listo = false;
  clima = signal<Clima | null>(null);
  errorClima = signal(false);

  productos = signal<Producto[]>([]);
  apartados = signal<Apartado[]>([]);
  cargandoDatos = signal(true);

  /** Las 8 prendas más recientes del catálogo */
  novedades = computed(() => this.productos().slice(0, 8));

  /** Una tarjeta por categoría, con la foto de su prenda más reciente */
  categorias = computed<CategoriaInicio[]>(() => {
    const mapa = new Map<number, CategoriaInicio>();
    for (const p of this.productos()) {
      const c = mapa.get(p.id_categoria);
      if (c) c.total++;
      else mapa.set(p.id_categoria, { id: p.id_categoria, nombre: p.categoria, foto: p.imagen_url, total: 1 });
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  });

  /** Cliente: su apartado activo más reciente */
  ultimoApartado = computed(() =>
    this.apartados().find((a) => a.estado === 'Pendiente' || a.estado === 'Listo para recoger') ?? null
  );

  /** Empleado: resumen de la tienda */
  pendientes = computed(() => this.apartados().filter((a) => a.estado === 'Pendiente'));
  listos = computed(() => this.apartados().filter((a) => a.estado === 'Listo para recoger').length);

  constructor(
    private auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private climaSrv: ClimaService,
    private push: PushService,
    private catalogo: CatalogoService,
    private apartadosSrv: ApartadosService,
    public cloudinary: CloudinaryService,
    private escaner: EscanerService
  ) {
    addIcons({
      add,
      bagHandleOutline,
      checkmarkDoneOutline,
      chevronForward,
      receiptOutline,
      shirtOutline,
      storefrontOutline,
      ticketOutline,
      timeOutline,
      qrCodeOutline,
    });
  }

  get inicial(): string {
    return (this.nombre || '?').charAt(0).toUpperCase();
  }

  async ionViewWillEnter() {
    const u = await this.auth.usuarioActual();
    if (!u) {
      this.router.navigateByUrl('/login', { replaceUrl: true });
      return;
    }
    this.nombre = u.nombre;
    this.esEmpleado = u.rol === 'empleado';
    this.listo = true;
    this.cdr.markForCheck();
    this.cargarClima();
    this.cargarDatos();
    this.push.iniciar();
  }

  private async cargarDatos() {
    // Si algo falla, el inicio se muestra igual sin esa sección
    const [productos, apartados] = await Promise.allSettled([this.catalogo.productos(), this.apartadosSrv.listar()]);
    if (productos.status === 'fulfilled') this.productos.set(productos.value);
    if (apartados.status === 'fulfilled') this.apartados.set(apartados.value);
    const sinSesion = [productos, apartados].some((r) => r.status === 'rejected' && (r.reason as any)?.status === 401);
    this.cargandoDatos.set(false);
    if (sinSesion) {
      await this.auth.olvidarSesion();
      this.router.navigateByUrl('/login', { replaceUrl: true });
    }
  }

  private async cargarClima() {
    try {
      this.clima.set(await this.climaSrv.actual());
      this.errorClima.set(false);
    } catch {
      this.errorClima.set(true);
    }
  }

  escanear() {
    this.escaner.escanearYAbrir();
  }

  verCategoria(id: number) {
    this.router.navigate(['/catalogo'], { queryParams: { categoria: id } });
  }

  claseEstado(estado: string): string {
    return 'estado estado-' + estado.toLowerCase().replace(/\s+/g, '-');
  }

  fotoRespaldo(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith('sin-foto.svg')) img.src = 'assets/sin-foto.svg';
  }

  async salir() {
    await this.push.quitar();
    await this.auth.cerrarSesion();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
