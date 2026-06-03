import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, effect, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Web3Service } from '../../services/web3';
import { ethers } from 'ethers';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule,
    MatIconModule, MatSnackBarModule,
    MatTooltipModule   // ✅ FIX: necesario para [matTooltip] en el botón de retiro
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  public web3 = inject(Web3Service);
  private cdr = inject(ChangeDetectorRef);
  private titleService = inject(Title);
  private snack = inject(MatSnackBar);

  balanceContrato: string = '—';
  versionContrato: string = 'v1.2 (Sepolia Testnet)';
  redActiva: string = 'Conectando...';
  cargando = false;
  ownerContrato: string = '';

  get esOwner(): boolean {
    if (!this.web3.account() || !this.ownerContrato) return false;
    return this.web3.account()!.toLowerCase() === this.ownerContrato.toLowerCase();
  }

  private abiOwner = ["function owner() public view returns (address)"];

  constructor() {
    effect(() => {
      const cuenta = this.web3.account();
      if (cuenta) {
        this.obtenerDatosDashboard();
      } else {
        this.balanceContrato = '—';
        this.ownerContrato = '';
        this.redActiva = 'Conecta tu wallet para ver datos';
        this.cdr.detectChanges();
      }
    });
  }

  async ngOnInit() {
    this.titleService.setTitle('Dashboard — TicketChain');
    if (this.web3.account()) await this.obtenerDatosDashboard();
  }

  async obtenerDatosDashboard() {
    if (!this.web3.provider) return;
    this.cargando = true;
    this.cdr.detectChanges();
    try {
      const balanceWei = await this.web3.provider.getBalance(this.web3.contractAddressTicketChain);
      this.balanceContrato = parseFloat(ethers.formatEther(balanceWei)).toFixed(4);

      const ownerContract = new ethers.Contract(
        this.web3.contractAddressTicketChain,
        this.abiOwner,
        this.web3.provider
      );
      this.ownerContrato = await ownerContract['owner']();

      const network = await this.web3.provider.getNetwork();
      const chainId = Number(network.chainId);
      this.redActiva = chainId === 11155111
        ? 'Sepolia Testnet ✅'
        : `Red desconocida ⚠️ (Chain ID: ${chainId})`;
    } catch (e) {
      console.error('Error al cargar datos del dashboard', e);
      this.balanceContrato = 'Error';
    } finally {
      this.cargando = false;
      this.cdr.detectChanges();
    }
  }

  async retirarGanancias() {
    try {
      this.snack.open('Confirma el retiro en MetaMask...', '', { duration: 3000, panelClass: 'snack-info' });
      await this.web3.retirarFondosContrato();
      this.snack.open('✅ Retiro exitoso. ETH enviado a tu wallet.', '✕', { duration: 4000, panelClass: 'snack-ok' });
      await this.obtenerDatosDashboard();
    } catch (error: any) {
      const msg = error.reason || error.message || 'Error desconocido';
      this.snack.open('❌ ' + msg, '✕', { duration: 5000, panelClass: 'snack-err' });
    }
  }
}