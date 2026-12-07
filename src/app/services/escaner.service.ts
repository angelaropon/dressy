import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/lazy';
import { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint } from '@capacitor/barcode-scanner';
import { PermisosService } from './permisos.service';

/** Formato exacto del contenido del QR de un ticket DRESSY */
const PATRON_QR = /^DRESSY:(DR-[A-F0-9]{8})$/;

/**
 * Escáner de tickets QR (plugin oficial @capacitor/barcode-scanner).
 * Usa la cámara del dispositivo; antes se pide el permiso con su explicación.
 * Solo acepta QR con el formato de DRESSY: cualquier otro contenido se rechaza
 * (protección contra QR manipulados o con enlaces/código).
 */
@Injectable({ providedIn: 'root' })
export class EscanerService {
  constructor(
    private permisos: PermisosService,
    private router: Router,
    private alertCtrl: AlertController
  ) {}

  /** Flujo del empleado: escanea el QR y abre el ticket. Si falla, permite escribir el folio. */
  async escanearYAbrir(): Promise<void> {
    try {
      const folio = await this.escanearTicket();
      if (folio) this.router.navigate(['/ticket', folio]);
    } catch (e: any) {
      await this.pedirFolioManual(e?.message ?? 'No se pudo leer el código.');
    }
  }

  /** Alternativa sin cámara: escribir el folio impreso debajo del QR. */
  async pedirFolioManual(motivo = 'Escribe el folio que aparece debajo del QR.'): Promise<void> {
    const a = await this.alertCtrl.create({
      header: 'Buscar ticket',
      message: motivo,
      inputs: [{ name: 'folio', type: 'text', placeholder: 'DR-XXXXXXXX', attributes: { maxlength: 11, autocapitalize: 'characters' } }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Abrir', role: 'confirm' },
      ],
    });
    await a.present();
    const { role, data } = await a.onDidDismiss();
    if (role !== 'confirm') return;
    const folio = `${data?.values?.folio ?? ''}`.trim().toUpperCase();
    if (!folioValido(folio)) {
      await this.pedirFolioManual('Ese folio no es válido. Debe tener el formato DR-XXXXXXXX.');
      return;
    }
    this.router.navigate(['/ticket', folio]);
  }

  /** En el navegador, revisa que exista una cámara antes de abrir el escáner web. */
  private async hayCamaraWeb(): Promise<boolean> {
    try {
      const dispositivos = await navigator.mediaDevices?.enumerateDevices?.();
      return !!dispositivos?.some((d) => d.kind === 'videoinput');
    } catch {
      return false;
    }
  }

  /** Regresa el folio leído, null si se canceló. Lanza error si el QR no es de DRESSY. */
  async escanearTicket(): Promise<string | null> {
    const ok = await this.permisos.asegurarCamara('La cámara se usa para escanear el código QR del ticket del cliente.');
    if (!ok) return null;
    if (!this.permisos.nativa && !(await this.hayCamaraWeb())) {
      throw new Error('Este equipo no tiene cámara disponible. Escribe el folio que aparece debajo del QR.');
    }
    let texto = '';
    try {
      const r = await CapacitorBarcodeScanner.scanBarcode({
        hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
        scanInstructions: 'Apunta la cámara al QR del ticket',
        scanButton: false,
      });
      texto = (r?.ScanResult ?? '').trim();
    } catch (e: any) {
      const m = `${e?.message ?? ''}`.toLowerCase();
      if (m.includes('cancel')) return null;
      throw new Error('No se pudo usar el escáner. Intenta de nuevo.');
    }
    if (!texto) return null;
    return folioDeQr(texto);
  }
}

/** Valida el contenido de un QR y devuelve el folio. Exportada para pruebas unitarias. */
export function folioDeQr(texto: string): string {
  const m = PATRON_QR.exec(texto.trim().toUpperCase());
  if (!m) throw new Error('Este código no es un ticket de DRESSY.');
  return m[1];
}

/** Valida un folio escrito a mano. */
export function folioValido(folio: string): boolean {
  return /^DR-[A-F0-9]{8}$/.test(folio.trim().toUpperCase());
}
