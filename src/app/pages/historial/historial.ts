import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Web3Service } from '../../services/web3';
import { ethers } from 'ethers';

interface Transaccion {
  hash: string;
  fecha: string;
  evento: string;
  cantidad: number;
  montoETH: string;
  etherscanUrl: string;
}

@Component({
  selector: 'app-historial',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule],
  templateUrl: './historial.html',
  styleUrl: './historial.css',
})
export class HistorialComponent implements OnInit {
  public web3 = inject(Web3Service);
  private cdr = inject(ChangeDetectorRef);
  private titleService = inject(Title);

  transacciones: Transaccion[] = [];
  cargando = false;

  // ✅ FIX: propiedad calculada en TS, no en el template con reduce
  totalGastado: string = '0.0000';

  private catalogoEventos: { [id: number]: string } = {
    1: 'Tecate Comuna 2026',
    2: 'Metallica: M72 World Tour',
    3: 'Corona Capital 2026',
    4: 'Luis Miguel Tour 2026',
    5: 'Salsa Fest 2026',
    6: 'Afterparty Universitario',
  };

  private abiHistorial = [
    "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)"
  ];

  constructor() {
    effect(() => {
      if (this.web3.account()) {
        this.cargarHistorial();
      } else {
        this.transacciones = [];
        this.totalGastado = '0.0000';
        this.cdr.detectChanges();
      }
    });
  }

  async ngOnInit() {
    this.titleService.setTitle('Historial — TicketChain');
    if (this.web3.account()) await this.cargarHistorial();
  }

  async cargarHistorial() {
    if (!this.web3.account() || !this.web3.provider) return;
    this.cargando = true;
    this.transacciones = [];
    this.cdr.detectChanges();

    try {
      const contract = new ethers.Contract(
        this.web3.contractAddressTicketChain,
        this.abiHistorial,
        this.web3.provider
      );

      const filtro = contract.filters['TransferSingle'](
        null,
        ethers.ZeroAddress,
        this.web3.account()
      );

      const eventos = await contract.queryFilter(filtro, -50000);
      const txs: Transaccion[] = [];

      for (const ev of eventos.reverse()) {
        const log = ev as ethers.EventLog;
        const block = await ev.getBlock();
        const fecha = new Date(block.timestamp * 1000).toLocaleString('es-MX', {
          day: '2-digit', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        });

        const tx = await ev.getTransaction();
        const montoETH = parseFloat(ethers.formatEther(tx.value)).toFixed(4);
        const eventId = Number(log.args['id']);
        const cantidad = Number(log.args['value']);

        txs.push({
          hash:         ev.transactionHash,
          fecha,
          evento:       this.catalogoEventos[eventId] ?? `Evento #${eventId}`,
          cantidad,
          montoETH,
          etherscanUrl: `https://sepolia.etherscan.io/tx/${ev.transactionHash}`
        });
      }

      this.transacciones = txs;

      // ✅ FIX: calculamos el total aquí en TS después de cargar
      const total = txs.reduce((sum, t) => sum + parseFloat(t.montoETH), 0);
      this.totalGastado = total.toFixed(4);

    } catch (error) {
      console.error("Error al cargar historial:", error);
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }
}