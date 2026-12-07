import { Injectable } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Firestore, addDoc, collection, getFirestore, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Resena {
  id?: string;
  id_producto: number;
  autor: string;
  estrellas: number;
  comentario: string;
  fecha?: Date | null;
}

/**
 * SERVICIO EN LA NUBE 2: Firebase Cloud Firestore
 * Base de datos NoSQL en la nube de Google para las reseñas de cada prenda.
 * onSnapshot mantiene la lista sincronizada en tiempo real: si otra persona
 * publica una reseña, aparece sola en todos los celulares (patrón Observer con RxJS).
 */
@Injectable({ providedIn: 'root' })
export class ResenasService {
  private db: Firestore | null = null;

  get configurado(): boolean {
    return !environment.firebase.apiKey.startsWith('TU_');
  }

  private firestore(): Firestore {
    if (!this.configurado) {
      throw new Error('Firebase no está configurado. Revisa environment.ts');
    }
    if (!this.db) {
      const app: FirebaseApp = getApps()[0] ?? initializeApp(environment.firebase);
      this.db = getFirestore(app);
    }
    return this.db;
  }

  resenas$(idProducto: number): Observable<Resena[]> {
    return new Observable<Resena[]>((obs) => {
      let cancelar = () => {};
      try {
        const q = query(collection(this.firestore(), 'resenas'), where('id_producto', '==', idProducto));
        cancelar = onSnapshot(
          q,
          (snap) => {
            // Se ordena aquí (más reciente primero) para no requerir un índice compuesto en Firestore
            const lista: Resena[] = snap.docs.map((d) => {
              const r = d.data() as any;
              return {
                id: d.id,
                id_producto: r.id_producto,
                autor: r.autor,
                estrellas: r.estrellas,
                comentario: r.comentario,
                fecha: r.fecha?.toDate?.() ?? null,
              };
            });
            lista.sort((a, b) => (b.fecha?.getTime() ?? Date.now()) - (a.fecha?.getTime() ?? Date.now()));
            obs.next(lista.slice(0, 30));
          },
          (err) => obs.error(err)
        );
      } catch (e) {
        obs.error(e);
      }
      return () => cancelar();
    });
  }

  async publicar(r: Resena): Promise<void> {
    const comentario = r.comentario.trim();
    if (r.estrellas < 1 || r.estrellas > 5) throw new Error('Elige de 1 a 5 estrellas');
    if (comentario.length < 3 || comentario.length > 300) {
      throw new Error('El comentario debe tener entre 3 y 300 caracteres');
    }
    await addDoc(collection(this.firestore(), 'resenas'), {
      id_producto: r.id_producto,
      autor: r.autor.trim().split(/\s+/)[0] || 'Cliente',
      estrellas: r.estrellas,
      comentario,
      fecha: serverTimestamp(),
    });
  }
}
