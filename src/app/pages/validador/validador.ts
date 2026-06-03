import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Web3Service } from '../../services/web3';
import { MisBoletosComponent } from '../mis-boletos/mis-boletos';

@Component({
  selector: 'app-validador',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatButtonModule,
            MatIconModule, MatInputModule, MatFormFieldModule, MatSnackBarModule],
  templateUrl: './validador.html',
  styleUrl: './validador.css',
})
export class ValidadorComponent implements OnInit {
  public web3 = inject(Web3Service);
  private cdr = inject(ChangeDetectorRef);
  private titleService = inject(Title);
  private snack = inject(MatSnackBar);

  // ✅ Login de staff
  codigoIngresado = '';
  mostrarCodigo = false;
  loginError = false;
  intentosFallidos = 0;
  bloqueado = false;

  ngOnInit() {
    this.titleService.setTitle('Staff Control — TicketChain');
  }

  // ✅ Intenta autenticar al staff con el código ingresado
  intentarAcceso() {
    if (this.bloqueado) return;

    const ok = this.web3.autenticarStaff(this.codigoIngresado);
    if (ok) {
      this.loginError = false;
      this.intentosFallidos = 0;
      this.snack.open('✅ Acceso de Staff concedido.', '', { duration: 2000, panelClass: 'snack-ok' });
      this.cdr.detectChanges();
    } else {
      this.loginError = true;
      this.intentosFallidos++;
      this.codigoIngresado = '';
      // ✅ Bloquear tras 5 intentos fallidos
      if (this.intentosFallidos >= 5) {
        this.bloqueado = true;
        this.snack.open('🚫 Demasiados intentos. Acceso bloqueado.', '', { duration: 6000, panelClass: 'snack-err' });
      }
      this.cdr.detectChanges();
    }
  }

  // ─── Validador QR (igual que antes) ─────────────────────────────────────

  datosEscaneados = '';
  resultadoValidacion: 'pendiente' | 'valido' | 'invalido' = 'pendiente';
  mensajeValidacion = '';
  detallesBoleto: any = null;
  isProcessing = false;

  private catalogoEventos: { [id: number]: { titulo: string; lugar: string; fecha: string; img: string } } = {
    1: { titulo: 'Tecate Comuna 2026',       lugar: 'Foro GNP Seguros, Puebla',         fecha: '15 OCT 2026', img: 'https://cdn.pixabay.com/photo/2016/11/22/19/15/audience-1850119_1280.jpg' },
    2: { titulo: 'Metallica: M72 World Tour', lugar: 'Estadio GNP Seguros, CDMX',        fecha: '20 SEP 2026', img: 'https://images.unsplash.com/photo-1574610758891-5b809b6e6e2e?q=80&w=800&auto=format&fit=crop' },
    3: { titulo: 'Corona Capital 2026',       lugar: 'Autódromo Hermanos Rodríguez',      fecha: '20 NOV 2026', img: 'https://cdn.pixabay.com/photo/2016/11/23/15/48/audience-1853662_1280.jpg' },
    4: { titulo: 'Luis Miguel Tour 2026',     lugar: 'Estadio Beto Ávila, Veracruz',      fecha: '25 NOV 2026', img: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=800&auto=format&fit=crop' },
    5: { titulo: 'Salsa Fest 2026',           lugar: 'Salsódromo Boca del Río',           fecha: '13 JUN 2026', img: 'https://cdn.pixabay.com/photo/2017/01/28/02/24/japan-2014616_1280.jpg' },
    6: { titulo: 'Afterparty Universitario',  lugar: 'Antro Local, Puerto de Veracruz',   fecha: '05 DIC 2026', img: 'https://cdn.pixabay.com/photo/2017/07/21/23/57/concert-2527495_1280.jpg' },
  };

  private readonly SECRET_KEY = MisBoletosComponent.SECRET_KEY;

  private async verificarHMAC(wallet: string, eventId: number, numeroBoleto: number, hmacInicioToken: string, hmacFinalToken: string): Promise<boolean> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(this.SECRET_KEY);
    const payload = `${wallet.toLowerCase()}:${eventId}:${numeroBoleto}`;
    const messageData = encoder.encode(payload);
    const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
    const hashArray = Array.from(new Uint8Array(signature));
    const hmacCalculado = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hmacCalculado.substring(0, 16) === hmacInicioToken &&
           hmacCalculado.substring(48, 64) === hmacFinalToken;
  }

  async validarAcceso() {
    this.isProcessing = true;
    this.resultadoValidacion = 'pendiente';
    this.detallesBoleto = null;

    const token = this.datosEscaneados.trim();
    if (!token) { this.marcarInvalido("Ingresa el código QR."); return; }

    const partes = token.split('.');
    if (partes.length !== 5) { this.marcarInvalido("Formato incorrecto."); return; }

    const hmacInicio   = partes[0];
    const wallet       = partes[1];
    const eventId      = parseInt(partes[2], 10);
    const numeroBoleto = parseInt(partes[3], 10);
    const hmacFinal    = partes[4];

    if (hmacInicio.length !== 16 || hmacFinal.length !== 16) { this.marcarInvalido("Firma de seguridad inválida."); return; }
    if (!wallet.startsWith('0x') || wallet.length !== 42) { this.marcarInvalido("Wallet inválida."); return; }
    if (isNaN(eventId) || eventId < 1 || eventId > 6) { this.marcarInvalido(`Evento #${eventId} no existe.`); return; }
    if (isNaN(numeroBoleto) || numeroBoleto < 1) { this.marcarInvalido("Número de boleto inválido."); return; }

    try {
      const hmacValido = await this.verificarHMAC(wallet, eventId, numeroBoleto, hmacInicio, hmacFinal);
      if (!hmacValido) { this.marcarInvalido("Token falsificado. La firma criptográfica no coincide."); return; }

      const balance = await this.web3.consultarBalanceTokens(wallet, eventId);
      if (balance <= 0) { this.marcarInvalido("Esta wallet no posee boletos para este evento."); return; }
      if (numeroBoleto > balance) { this.marcarInvalido(`Boleto #${numeroBoleto} inválido. La wallet solo tiene ${balance} boleto(s).`); return; }

      const eventoInfo = this.catalogoEventos[eventId];
      this.resultadoValidacion = 'valido';
      this.mensajeValidacion = '¡Acceso Permitido!';
      this.detallesBoleto = {
        wallet: wallet.slice(0, 6) + '...' + wallet.slice(-4),
        eventId, numeroBoleto, boletosRestantes: balance,
        titulo: eventoInfo?.titulo ?? `Evento #${eventId}`,
        lugar:  eventoInfo?.lugar  ?? '—',
        fecha:  eventoInfo?.fecha  ?? '—',
        img:    eventoInfo?.img    ?? '',
      };
    } catch (error) {
      this.marcarInvalido("Error de conexión con la blockchain.");
    } finally {
      this.isProcessing = false;
      this.cdr.detectChanges();
    }
  }

  marcarInvalido(mensaje: string) {
    this.resultadoValidacion = 'invalido';
    this.mensajeValidacion = `Acceso Denegado: ${mensaje}`;
    this.isProcessing = false;
    this.cdr.detectChanges();
  }

  limpiar() {
    this.datosEscaneados = '';
    this.resultadoValidacion = 'pendiente';
    this.detallesBoleto = null;
  }
}