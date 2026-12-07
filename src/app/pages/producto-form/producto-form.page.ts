import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, IonicModule, ToastController } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { add, cameraOutline, imageOutline, imagesOutline, pencil, trashOutline } from 'ionicons/icons';
import { CamaraService } from '../../services/camara.service';
import { CatalogoService, Categoria, ProductoForm, Variante } from '../../services/catalogo.service';
import { CloudinaryService } from '../../services/nube/cloudinary.service';
import { mensajeError } from '../../utils/errores';

@Component({
  selector: 'app-producto-form',
  templateUrl: './producto-form.page.html',
  standalone: true,
  imports: [IonicModule, FormsModule],
})
export class ProductoFormPage {
  idProducto = 0;
  categorias = signal<Categoria[]>([]);
  guardando = signal(false);
  subiendo = signal(false);
  error = signal('');
  cargando = signal(false);

  form: ProductoForm = this.vacio();

  fotoRespaldo(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith('sin-foto.svg')) img.src = 'assets/sin-foto.svg';
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private catalogo: CatalogoService,
    public cloudinary: CloudinaryService,
    public camara: CamaraService,
    private alertCtrl: AlertController,
    private toast: ToastController
  ) {
    addIcons({ add, cameraOutline, imageOutline, imagesOutline, pencil, trashOutline });
  }

  private vacio(): ProductoForm {
    return { nombre: '', descripcion: '', precio: 0, id_categoria: 0, imagen_url: '', variantes: [{ talla: '', color: '', stock: 0 }] };
  }

  get editando(): boolean {
    return this.idProducto > 0;
  }

  async ionViewWillEnter() {
    const id = this.route.snapshot.paramMap.get('id');
    this.idProducto = id && id !== 'nuevo' ? Number(id) : 0;
    this.error.set('');
    this.cargando.set(true);
    try {
      this.categorias.set(await this.catalogo.categorias());
      if (this.editando) {
        const p = await this.catalogo.producto(this.idProducto);
        this.form = {
          nombre: p.nombre,
          descripcion: p.descripcion ?? '',
          precio: p.precio,
          id_categoria: p.id_categoria,
          imagen_url: p.imagen_url ?? '',
          variantes: (p.variantes ?? []).map((v) => ({ talla: v.talla, color: v.color, stock: v.stock })),
        };
      } else {
        this.form = this.vacio();
      }
    } catch (e: any) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  agregarVariante() {
    this.form.variantes.push({ talla: '', color: '', stock: 0 });
  }

  quitarVariante(i: number) {
    if (this.form.variantes.length > 1) this.form.variantes.splice(i, 1);
  }

  /** Navegador: foto elegida con el selector de archivos */
  async fotoElegida(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (archivo) await this.subir(archivo);
  }

  /** Celular: abre la cámara (pide permiso la primera vez) */
  async tomarFoto() {
    await this.conCamara(() => this.camara.tomarFoto());
  }

  /** Celular: abre la galería */
  async elegirGaleria() {
    await this.conCamara(() => this.camara.elegirDeGaleria());
  }

  private async conCamara(obtener: () => Promise<File | null>) {
    this.error.set('');
    try {
      const archivo = await obtener();
      if (archivo) await this.subir(archivo);
    } catch (e: any) {
      this.error.set(e?.message ?? 'No se pudo obtener la foto');
    }
  }

  /** Sube la foto a Cloudinary (servicio en la nube) */
  private async subir(archivo: File) {
    this.subiendo.set(true);
    this.error.set('');
    try {
      this.form.imagen_url = await this.cloudinary.subirImagen(archivo);
      await this.avisar('Foto subida a Cloudinary');
    } catch (e: any) {
      this.error.set(e?.message ?? 'No se pudo subir la foto');
    } finally {
      this.subiendo.set(false);
    }
  }

  private validar(): string {
    const f = this.form;
    if (f.nombre.trim().length < 3) return 'El nombre debe tener al menos 3 caracteres';
    if (!f.id_categoria) return 'Selecciona una categoría';
    if (!(Number(f.precio) > 0)) return 'El precio debe ser mayor a 0';
    if (f.imagen_url && !/^https:\/\//i.test(f.imagen_url.trim())) return 'La URL de la foto debe empezar con https://';
    if (!f.variantes.length) return 'Agrega al menos una talla/color';

    const vistas = new Set<string>();
    for (const v of f.variantes) {
      if (!v.talla.trim() || !v.color.trim()) return 'Cada variante necesita talla y color';
      const s = Number(v.stock);
      if (!Number.isInteger(s) || s < 0) return 'La existencia debe ser un número entero de 0 en adelante';
      const clave = `${v.talla.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;
      if (vistas.has(clave)) return `La combinación ${v.talla} / ${v.color} está repetida`;
      vistas.add(clave);
    }
    return '';
  }

  async guardar() {
    this.error.set(this.validar());
    if (this.error()) return;

    const datos: ProductoForm = {
      ...this.form,
      nombre: this.form.nombre.trim(),
      descripcion: this.form.descripcion.trim(),
      precio: Number(this.form.precio),
      id_categoria: Number(this.form.id_categoria),
      imagen_url: this.form.imagen_url.trim(),
      variantes: this.form.variantes.map((v: Variante) => ({
        talla: v.talla.trim(),
        color: v.color.trim(),
        stock: Number(v.stock),
      })),
    };

    this.guardando.set(true);
    try {
      if (this.editando) {
        await this.catalogo.actualizar(this.idProducto, datos);
        await this.avisar('Producto actualizado');
      } else {
        await this.catalogo.crear(datos);
        await this.avisar('Producto agregado al catálogo');
      }
      this.router.navigateByUrl('/catalogo', { replaceUrl: true });
    } catch (e: any) {
      this.error.set(mensajeError(e));
    } finally {
      this.guardando.set(false);
    }
  }

  async eliminar() {
    const alerta = await this.alertCtrl.create({
      header: 'Eliminar producto',
      message: 'El producto dejará de mostrarse en el catálogo. Los apartados existentes se conservan.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'confirm', cssClass: 'alert-peligro' },
      ],
    });
    await alerta.present();
    if ((await alerta.onDidDismiss()).role !== 'confirm') return;

    try {
      await this.catalogo.eliminar(this.idProducto);
      await this.avisar('Producto eliminado');
      this.router.navigateByUrl('/catalogo', { replaceUrl: true });
    } catch (e: any) {
      this.error.set(mensajeError(e));
    }
  }

  private async avisar(mensaje: string) {
    const t = await this.toast.create({ message: mensaje, duration: 2000, color: 'success', position: 'top' });
    await t.present();
  }
}
