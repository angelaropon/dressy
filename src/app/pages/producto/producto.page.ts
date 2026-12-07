import { Component, computed, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular/lazy';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import { add, bagHandleOutline, heart, heartOutline, remove, star, starOutline } from 'ionicons/icons';
import { FavoritosService } from '../../services/favoritos.service';
import { colorHex } from '../../utils/colores';
import { AuthService } from '../../services/auth.service';
import { ApartadosService } from '../../services/apartados.service';
import { CatalogoService, Producto, Variante } from '../../services/catalogo.service';
import { CloudinaryService } from '../../services/nube/cloudinary.service';
import { Resena, ResenasService } from '../../services/nube/resenas.service';
import { DivisasService } from '../../services/externas/divisas.service';
import { mensajeError } from '../../utils/errores';

const MAX_PIEZAS = 5;

@Component({
  selector: 'app-producto',
  templateUrl: './producto.page.html',
  standalone: true,
  imports: [IonicModule, FormsModule, CurrencyPipe, DatePipe],
})
export class ProductoPage {
  producto = signal<Producto | null>(null);
  error = signal('');
  cargando = signal(true);
  apartando = signal(false);
  tallaSel = signal('');
  colorSel = signal('');
  cantidad = signal(1);
  tasaUsd = signal<number | null>(null);
  esEmpleado = signal(false);
  confirmando = signal<{ nombre: string; talla: string; color: string; cantidad: number } | null>(null);

  // Reseñas (Firebase)
  resenas = signal<Resena[]>([]);
  errorResenas = signal('');
  publicando = signal(false);
  estrellas = 0;
  comentario = '';
  private sub?: Subscription;
  private nombreUsuario = '';

  tallas = computed(() => [...new Set((this.producto()?.variantes ?? []).map((v) => v.talla))]);
  colores = computed(() =>
    (this.producto()?.variantes ?? []).filter((v) => v.talla === this.tallaSel()).map((v) => v.color)
  );
  variante = computed<Variante | undefined>(() =>
    this.producto()?.variantes?.find((v) => v.talla === this.tallaSel() && v.color === this.colorSel())
  );
  maxCantidad = computed(() => Math.min(MAX_PIEZAS, this.variante()?.stock ?? 0));
  precioUsd = computed(() => {
    const p = this.producto();
    const t = this.tasaUsd();
    return p && t ? p.precio * t : null;
  });

  fotoRespaldo(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith('sin-foto.svg')) img.src = 'assets/sin-foto.svg';
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private catalogo: CatalogoService,
    private apartados: ApartadosService,
    private auth: AuthService,
    private divisas: DivisasService,
    public resenasSrv: ResenasService,
    public cloudinary: CloudinaryService,
    private toast: ToastController,
    public favoritos: FavoritosService
  ) {
    addIcons({ add, bagHandleOutline, heart, heartOutline, remove, star, starOutline });
  }

  async ionViewWillEnter() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const u = await this.auth.usuarioActual();
    this.nombreUsuario = u?.nombre ?? '';
    this.esEmpleado.set(u?.rol === 'empleado');
    await this.favoritos.cargar();
    await this.cargar(id);
    this.cargarTipoCambio();
    this.escucharResenas(id);
  }

  ionViewWillLeave() {
    this.sub?.unsubscribe();
    this.confirmando.set(null);
  }

  hex(color: string): string {
    return colorHex(color);
  }


  async cargar(id: number) {
    this.cargando.set(true);
    this.error.set('');
    try {
      const p = await this.catalogo.producto(id);
      this.producto.set(p);
      // Preselecciona la primera combinación con existencia
      const primera = p.variantes?.find((v) => v.stock > 0) ?? p.variantes?.[0];
      this.tallaSel.set(primera?.talla ?? '');
      this.colorSel.set(primera?.color ?? '');
      this.cantidad.set(1);
    } catch (e: any) {
      if (e?.status === 401) {
        await this.auth.olvidarSesion();
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarTipoCambio() {
    try {
      this.tasaUsd.set(await this.divisas.tasaUsd());
    } catch {
      this.tasaUsd.set(null); // si falla, simplemente no se muestra el precio en USD
    }
  }

  private escucharResenas(id: number) {
    this.sub?.unsubscribe();
    if (!this.resenasSrv.configurado) {
      this.errorResenas.set('Las reseñas estarán disponibles al configurar Firebase.');
      return;
    }
    this.errorResenas.set('');
    this.sub = this.resenasSrv.resenas$(id).subscribe({
      next: (lista) => this.resenas.set(lista),
      error: (e) => this.errorResenas.set('No se pudieron cargar las reseñas: ' + (e?.message ?? e)),
    });
  }

  elegirTalla(t: string) {
    this.tallaSel.set(t);
    const conStock = this.colores().find((c) =>
      this.producto()?.variantes?.some((v) => v.talla === t && v.color === c && v.stock > 0)
    );
    this.colorSel.set(conStock ?? this.colores()[0] ?? '');
    this.cantidad.set(1);
  }

  elegirColor(c: string) {
    this.colorSel.set(c);
    this.cantidad.set(1);
  }

  stockDe(color: string): number {
    return this.producto()?.variantes?.find((v) => v.talla === this.tallaSel() && v.color === color)?.stock ?? 0;
  }

  cambiarCantidad(delta: number) {
    const n = this.cantidad() + delta;
    if (n >= 1 && n <= this.maxCantidad()) this.cantidad.set(n);
  }

  apartar() {
    const v = this.variante();
    const p = this.producto();
    if (!v?.id_variante || !p || v.stock < 1) return;
    this.confirmando.set({ nombre: p.nombre, talla: v.talla, color: v.color, cantidad: this.cantidad() });
  }

  async confirmarApartado() {
    const v = this.variante();
    const p = this.producto();
    this.confirmando.set(null);
    if (!v?.id_variante || !p) return;

    this.apartando.set(true);
    try {
      const a = await this.apartados.crear(v.id_variante, this.cantidad());
      this.router.navigate(['/ticket', a.folio], { replaceUrl: true });
    } catch (e: any) {
      await this.avisar(mensajeError(e), 'danger');
      await this.cargar(p.id_producto); // refresca existencias
    } finally {
      this.apartando.set(false);
    }
  }

  async publicarResena() {
    const p = this.producto();
    if (!p) return;
    this.publicando.set(true);
    try {
      await this.resenasSrv.publicar({
        id_producto: p.id_producto,
        autor: this.nombreUsuario,
        estrellas: this.estrellas,
        comentario: this.comentario,
      });
      this.estrellas = 0;
      this.comentario = '';
      await this.avisar('¡Gracias por tu reseña!');
    } catch (e: any) {
      await this.avisar(e?.message ?? 'No se pudo publicar la reseña', 'danger');
    } finally {
      this.publicando.set(false);
    }
  }

  private async avisar(mensaje: string, color: 'success' | 'danger' = 'success') {
    const t = await this.toast.create({ message: mensaje, duration: 2500, color, position: 'top' });
    await t.present();
  }
}
