import { Component, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular/lazy';
import { addIcons } from 'ionicons';
import { add, createOutline, heart, heartOutline, searchOutline } from 'ionicons/icons';
import { NavInferiorComponent } from '../../componentes/nav-inferior/nav-inferior.component';
import { FavoritosService } from '../../services/favoritos.service';
import { AuthService } from '../../services/auth.service';
import { CatalogoService, Categoria, Producto } from '../../services/catalogo.service';
import { CloudinaryService } from '../../services/nube/cloudinary.service';
import { mensajeError } from '../../utils/errores';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.page.html',
  standalone: true,
  imports: [IonicModule, FormsModule, RouterLink, CurrencyPipe, NavInferiorComponent],
})
export class CatalogoPage {
  categorias = signal<Categoria[]>([]);
  productos = signal<Producto[]>([]);
  categoriaSel = signal(0);
  cargando = signal(false);
  error = signal('');
  esEmpleado = signal(false);
  busqueda = '';

  fotoRespaldo(ev: Event) {
    const img = ev.target as HTMLImageElement;
    if (!img.src.endsWith('sin-foto.svg')) img.src = 'assets/sin-foto.svg';
  }

  constructor(
    private catalogo: CatalogoService,
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    public cloudinary: CloudinaryService,
    public favoritos: FavoritosService
  ) {
    addIcons({ add, createOutline, heart, heartOutline, searchOutline });
  }

  async ionViewWillEnter() {
    const u = await this.auth.usuarioActual();
    this.esEmpleado.set(u?.rol === 'empleado');
    await this.favoritos.cargar();
    if (!this.categorias().length) {
      try {
        this.categorias.set(await this.catalogo.categorias());
      } catch (e: any) {
        if (await this.revisarSesion(e)) return;
      }
    }
    // Desde el inicio se puede abrir el catálogo ya filtrado: /catalogo?categoria=ID
    const cat = Number(this.route.snapshot.queryParamMap.get('categoria'));
    if (cat > 0) this.categoriaSel.set(cat);
    await this.cargar();
    setTimeout(() => document.querySelector('.chips ion-chip.activo')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 100);
  }

  private async revisarSesion(e: any): Promise<boolean> {
    if (e?.status === 401) {
      await this.auth.olvidarSesion();
      this.router.navigateByUrl('/login', { replaceUrl: true });
      return true;
    }
    return false;
  }

  async cargar(evento?: any) {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.productos.set(
        await this.catalogo.productos({ categoria: this.categoriaSel(), q: this.busqueda })
      );
    } catch (e: any) {
      if (await this.revisarSesion(e)) return;
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
      evento?.target?.complete();
    }
  }

  elegirCategoria(id: number) {
    this.categoriaSel.set(id);
    this.cargar();
  }

  alternarFavorito(ev: Event, id: number) {
    ev.stopPropagation();
    this.favoritos.alternar(id);
  }

  editar(ev: Event, p: Producto) {
    ev.stopPropagation();
    this.router.navigate(['/admin/producto', p.id_producto]);
  }
}
