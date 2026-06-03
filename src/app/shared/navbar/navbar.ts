import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { Web3Service } from '../../services/web3';
import { NoMetamaskDialogComponent } from '../no-metamask-dialog/no-metamask-dialog';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule, RouterModule, MatToolbarModule,
    MatButtonModule, MatIconModule, MatMenuModule,
    MatDividerModule, MatDialogModule
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar {
  public web3 = inject(Web3Service);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  conectarWallet() {
    if (!window.ethereum) {
      this.dialog.open(NoMetamaskDialogComponent, {
        width: '420px',
        panelClass: 'metamask-dialog'
      });
      return;
    }
    this.web3.connectWallet();
  }

  // ✅ Navega a Staff Control — la pantalla de login está dentro del validador
  irAStaffControl() {
    this.router.navigate(['/validador']);
  }

  // ✅ Cerrar sesión de staff desde el menú
  cerrarSesionStaff() {
    this.web3.cerrarSesionStaff();
    this.router.navigate(['/']);
  }

  async copiarDireccion() {
    const addr = this.web3.account();
    if (!addr) return;
    await navigator.clipboard.writeText(addr);
  }

  verEnEtherscan() {
    window.open(`https://sepolia.etherscan.io/address/${this.web3.account()}`, '_blank');
  }

  desconectar() {
    this.web3.account.set(null);
    this.web3.balance.set(null);
    this.web3.chainId.set(null);
    this.web3.ownerAddress.set(null);
    // ✅ Limpiar sesión de staff al desconectar wallet
    this.web3.cerrarSesionStaff();
    this.router.navigate(['/']);
  }
}