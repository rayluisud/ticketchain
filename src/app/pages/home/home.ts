import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Web3Service } from '../../services/web3';
import { ethers } from 'ethers';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatButtonModule,
            MatIconModule, MatChipsModule, MatSnackBarModule],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  public web3 = inject(Web3Service);
  private cdr = inject(ChangeDetectorRef);
  private titleService = inject(Title);
  private snack = inject(MatSnackBar);

  cantidadSeleccionada: { [id: number]: number } = { 1:1, 2:1, 3:1, 4:1, 5:1, 6:1 };
  limitesPorPersona:   { [id: number]: number } = { 1:4, 2:2, 3:4, 4:4, 5:6, 6:8 };

  // ✅ SPINNER: estado de carga individual por evento
  comprando: { [id: number]: boolean } = {};
  // ✅ Estado de carga del catálogo completo
  cargandoCatalogo: boolean = true;

  eventos = [
    { id: 1, titulo: 'Tecate Comuna 2026',       dia: '15', mes: 'OCT', lugar: 'Foro GNP Seguros, Puebla',         precioETH: '0.05', imagen: 'https://cdn.pixabay.com/photo/2016/11/22/19/15/audience-1850119_1280.jpg',                                             boletosDisponibles: 0 },
    { id: 2, titulo: 'Metallica: M72 World Tour', dia: '20', mes: 'SEP', lugar: 'Estadio GNP Seguros, CDMX',        precioETH: '0.15', imagen: 'https://images.unsplash.com/photo-1574610758891-5b809b6e6e2e?q=80&w=800&auto=format&fit=crop',                          boletosDisponibles: 0 },
    { id: 3, titulo: 'Corona Capital 2026',       dia: '20', mes: 'NOV', lugar: 'Autódromo Hermanos Rodríguez',     precioETH: '0.12', imagen: 'https://cdn.pixabay.com/photo/2016/11/23/15/48/audience-1853662_1280.jpg',                                              boletosDisponibles: 0 },
    { id: 4, titulo: 'Luis Miguel Tour 2026',     dia: '25', mes: 'NOV', lugar: 'Estadio Beto Ávila, Veracruz',    precioETH: '0.08', imagen: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=800&auto=format&fit=crop',                                                  boletosDisponibles: 0 },
    { id: 5, titulo: 'Salsa Fest 2026',           dia: '13', mes: 'JUN', lugar: 'Salsódromo Boca del Río',         precioETH: '0.03', imagen: 'https://cdn.pixabay.com/photo/2017/01/28/02/24/japan-2014616_1280.jpg',                                                  boletosDisponibles: 0 },
    { id: 6, titulo: 'Afterparty Universitario',  dia: '05', mes: 'DIC', lugar: 'Antro Local, Puerto de Veracruz', precioETH: '0.01', imagen: 'https://cdn.pixabay.com/photo/2017/07/21/23/57/concert-2527495_1280.jpg',                                                boletosDisponibles: 0 }
  ];

  async ngOnInit() {
    this.titleService.setTitle('Catálogo — TicketChain');
    setTimeout(() => this.actualizarDisponibilidad(), 1000);
  }

  async actualizarDisponibilidad() {
    this.cargandoCatalogo = true;
    this.cdr.detectChanges();
    try {
      const _abi = ["function eventos(uint256) public view returns (string, uint256, uint256, uint256)"];
      // Si no hay ethereum, igual ponemos cargando=false para no quedarse trabado
      if (!window.ethereum) { this.cargandoCatalogo = false; this.cdr.detectChanges(); return; }
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(this.web3.contractAddressTicketChain, _abi, provider);
      for (let evento of this.eventos) {
        try {
          const data = await contract['eventos'](evento.id);
          evento.boletosDisponibles = Number(data[2]);
        } catch (e) { console.error("Error leyendo evento:", evento.id, e); }
      }
    } finally {
      this.cargandoCatalogo = false;
      this.cdr.detectChanges();
    }
  }

  cambiarCantidad(eventoId: number, delta: number, disponibles: number) {
    const actual = this.cantidadSeleccionada[eventoId] ?? 1;
    const limite = this.limitesPorPersona[eventoId] ?? 4;
    const max    = Math.min(limite, disponibles);
    const nuevo  = actual + delta;
    if (nuevo >= 1 && nuevo <= max) this.cantidadSeleccionada[eventoId] = nuevo;
  }

  precioTotal(precioETH: string, eventoId: number): string {
    return (parseFloat(precioETH) * (this.cantidadSeleccionada[eventoId] ?? 1)).toFixed(4);
  }

  toast(msg: string, tipo: 'ok' | 'err' | 'info' = 'info') {
    const panelClass = tipo === 'ok' ? 'snack-ok' : tipo === 'err' ? 'snack-err' : 'snack-info';
    this.snack.open(msg, '✕', { duration: 4000, horizontalPosition: 'right', verticalPosition: 'bottom', panelClass });
  }

  async comprarBoleto(eventoId: number, precio: string, disponibles: number) {
    if (disponibles === 0) return;

    // ✅ IMPACTO MEDIO 3: Verificar red antes de comprar
    const esSepolia = await this.web3.verificarRedSepolia();
    if (!esSepolia) {
      this.toast('⚠️ Cambia MetaMask a la red Sepolia para comprar.', 'err');
      return;
    }

    const cantidad = this.cantidadSeleccionada[eventoId] ?? 1;
    const total    = (parseFloat(precio) * cantidad).toFixed(4);

    // ✅ SPINNER: activar estado de carga para este evento
    this.comprando[eventoId] = true;
    this.cdr.detectChanges();

    try {
      this.toast(`Confirma la compra de ${cantidad} boleto(s) en MetaMask...`, 'info');
      await this.web3.comprarTicket(eventoId, precio, cantidad);
      await this.actualizarDisponibilidad();
      this.cantidadSeleccionada[eventoId] = 1;
      this.toast(`✅ ¡Compra exitosa! ${cantidad} boleto(s) por ${total} ETH en tu wallet.`, 'ok');
    } catch (error: any) {
      if (error.message === 'WRONG_NETWORK') {
        this.toast('⚠️ Cambia MetaMask a la red Sepolia.', 'err');
      } else if (error.code === 'ACTION_REJECTED' || error.code === 4001) {
        this.toast('Transacción cancelada por el usuario.', 'info');
      } else if (error.code === 'INSUFFICIENT_FUNDS') {
        this.toast('❌ Fondos insuficientes en tu wallet.', 'err');
      } else {
        this.toast('❌ ' + (error.reason || error.message || 'La transacción falló.'), 'err');
      }
    } finally {
      // ✅ SPINNER: desactivar siempre, éxito o error
      this.comprando[eventoId] = false;
      this.cdr.detectChanges();
    }
  }
}