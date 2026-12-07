import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

const CLAVE = 'favoritos';

/** Prendas favoritas del cliente, guardadas en el celular. */
@Injectable({ providedIn: 'root' })
export class FavoritosService {
  ids = signal<number[]>([]);
  private cargado = false;

  async cargar() {
    if (this.cargado) return;
    const { value } = await Preferences.get({ key: CLAVE });
    try {
      this.ids.set(value ? (JSON.parse(value) as number[]) : []);
    } catch {
      this.ids.set([]);
    }
    this.cargado = true;
  }

  es(id: number): boolean {
    return this.ids().includes(id);
  }

  async alternar(id: number) {
    await this.cargar();
    const lista = this.es(id) ? this.ids().filter((x) => x !== id) : [...this.ids(), id];
    this.ids.set(lista);
    await Preferences.set({ key: CLAVE, value: JSON.stringify(lista) });
  }

  async limpiar() {
    this.ids.set([]);
    this.cargado = false;
    await Preferences.remove({ key: CLAVE });
  }
}
