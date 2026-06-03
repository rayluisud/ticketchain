import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './shared/navbar/navbar';
import { Web3Service } from './services/web3';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private web3 = inject(Web3Service);

  // ✅ IMPACTO MEDIO 1: Al arrancar la app, intentar restaurar sesión
  // sin pedirle nada al usuario si MetaMask ya estaba conectada
  async ngOnInit() {
    await this.web3.restaurarSesion();
  }
}