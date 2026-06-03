import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Web3Service } from '../../services/web3';
import { QRCodeComponent } from 'angularx-qrcode';

@Component({
  selector: 'app-mis-boletos',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule, QRCodeComponent, MatSnackBarModule],
  templateUrl: './mis-boletos.html',
  styleUrl: './mis-boletos.css',
})
export class MisBoletosComponent implements OnInit {
  public web3 = inject(Web3Service);
  private cdr = inject(ChangeDetectorRef);
  private snack = inject(MatSnackBar);
  private titleService = inject(Title);

  misBoletosIndividuales: any[] = [];
  cargando = true;

  eventosCatalogo = [
    { id: 1, titulo: 'Tecate Comuna 2026',       lugar: 'Foro GNP Seguros, Puebla',         fecha: '15 OCT 2026', img: 'https://cdn.pixabay.com/photo/2016/11/22/19/15/audience-1850119_1280.jpg' },
    { id: 2, titulo: 'Metallica: M72 World Tour', lugar: 'Estadio GNP Seguros, CDMX',        fecha: '20 SEP 2026', img: 'https://images.unsplash.com/photo-1574610758891-5b809b6e6e2e?q=80&w=800&auto=format&fit=crop' },
    { id: 3, titulo: 'Corona Capital 2026',       lugar: 'Autódromo Hermanos Rodríguez',      fecha: '20 NOV 2026', img: 'https://cdn.pixabay.com/photo/2016/11/23/15/48/audience-1853662_1280.jpg' },
    { id: 4, titulo: 'Luis Miguel Tour 2026',     lugar: 'Estadio Beto Ávila, Veracruz',      fecha: '25 NOV 2026', img: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=800&auto=format&fit=crop' },
    { id: 5, titulo: 'Salsa Fest 2026',           lugar: 'Salsódromo Boca del Río',           fecha: '13 JUN 2026', img: 'https://cdn.pixabay.com/photo/2017/01/28/02/24/japan-2014616_1280.jpg' },
    { id: 6, titulo: 'Afterparty Universitario',  lugar: 'Antro Local, Puerto de Veracruz',   fecha: '05 DIC 2026', img: 'https://cdn.pixabay.com/photo/2017/07/21/23/57/concert-2527495_1280.jpg' }
  ];

  // ✅ Clave secreta compartida entre mis-boletos y validador
  // En producción estaría en un backend — para esta dApp es suficiente
  static readonly SECRET_KEY = 'TICKETCHAIN_SEPOLIA_2026_FAIRTR4DE';

  constructor() {
    effect(() => {
      if (this.web3.account()) {
        this.cargarBoletos();
      } else {
        this.misBoletosIndividuales = [];
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  async ngOnInit() {
    this.titleService.setTitle('Mis Boletos — TicketChain');
    if (this.web3.account()) await this.cargarBoletos();
    else this.cargando = false;
  }

  // ✅ HMAC-SHA256 usando la Web Crypto API nativa del navegador
  // Genera un hash de 64 caracteres hex que depende de TODOS los datos + la clave secreta
  // Si cambias UN solo carácter del payload, el hash es completamente diferente
  private async generarHMAC(payload: string): Promise<string> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(MisBoletosComponent.SECRET_KEY);
    const messageData = encoder.encode(payload);

    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false, ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
    const hashArray = Array.from(new Uint8Array(signature));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ✅ Formato del token: {HMAC_PRIMEROS32}.{wallet}.{eventId}.{numBoleto}.{HMAC_ULTIMOS32}
  // El HMAC se divide y se pone al inicio y al final — así cualquier modificación
  // rompe tanto el inicio como el final del token. Es imposible adivinar el hash correcto
  // sin conocer la clave secreta.
  // Ejemplo: a3f2b1c4d5e6f7a8.0x934c...f182.2.1.b9c0d1e2f3a4b5c6
  private async generarToken(wallet: string, eventId: number, numeroBoleto: number): Promise<string> {
    const payload = `${wallet.toLowerCase()}:${eventId}:${numeroBoleto}`;
    const hmac = await this.generarHMAC(payload);
    const hmacInicio = hmac.substring(0, 16);  // primeros 16 chars del hash
    const hmacFinal  = hmac.substring(48, 64); // últimos 16 chars del hash
    // El token mezcla el hash con los datos — se ve completamente diferente entre boletos
    return `${hmacInicio}.${wallet.toLowerCase()}.${eventId}.${numeroBoleto}.${hmacFinal}`;
  }

  async cargarBoletos() {
    this.cargando = true;
    this.misBoletosIndividuales = [];
    this.cdr.detectChanges();

    if (!this.web3.account()) { this.cargando = false; return; }

    try {
      const boletos: any[] = [];
      for (let evento of this.eventosCatalogo) {
        const cantidad = await this.web3.consultarMisBoletos(evento.id);
        for (let i = 1; i <= cantidad; i++) {
          // generarToken es async porque usa Web Crypto
          const qrData = await this.generarToken(this.web3.account()!, evento.id, i);
          boletos.push({
            ...evento,
            numeroBoleto: i,
            totalBoletos: cantidad,
            qrData,
            copiado: false
          });
        }
      }
      this.misBoletosIndividuales = boletos;
    } catch (error) {
      console.error("Error al cargar boletos:", error);
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }

  async copiarQR(qrData: string) {
    try {
      await navigator.clipboard.writeText(qrData);
      const boleto = this.misBoletosIndividuales.find(b => b.qrData === qrData);
      if (boleto) {
        boleto.copiado = true;
        this.cdr.detectChanges();
        setTimeout(() => { boleto.copiado = false; this.cdr.detectChanges(); }, 2000);
      }
    } catch (err) {
      console.error("No se pudo copiar:", err);
    }
  }

  async transferir(boleto: any) {
    const address = prompt("Ingresa la wallet del destinatario (0x...):");
    if (!address || address.length !== 42) {
      this.snack.open('❌ Dirección inválida.', '✕', { duration: 3000, panelClass: 'snack-err' });
      return;
    }
    try {
      this.snack.open('Confirma la transferencia en MetaMask...', '', { duration: 4000, panelClass: 'snack-info' });
      await this.web3.transferirBoleto(address, boleto.id, 1, "0");
      this.snack.open('✅ ¡Transferencia completada!', '✕', { duration: 4000, panelClass: 'snack-ok' });
      await this.cargarBoletos();
    } catch (error: any) {
      this.snack.open('❌ ' + (error.reason || error.message), '✕', { duration: 5000, panelClass: 'snack-err' });
    }
  }

  verEnEtherscan() {
    window.open(`https://sepolia.etherscan.io/address/${this.web3.account()}`, '_blank');
  }
}