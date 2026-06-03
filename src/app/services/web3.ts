import { Injectable, signal, computed } from '@angular/core';
import { ethers } from 'ethers';

@Injectable({
  providedIn: 'root'
})
export class Web3Service {
  public account  = signal<string | null>(null);
  public balance  = signal<string | null>(null);
  public chainId  = signal<number | null>(null);
  public readonly SEPOLIA_CHAIN_ID = 11155111;

  // ✅ ROLES: señales reactivas para controlar acceso en toda la app
  // ownerAddress se carga al conectar y se usa para comparar
  public ownerAddress = signal<string | null>(null);

  // esOwner: true solo si la wallet conectada es la misma que desplegó el contrato
  public esOwner = computed(() => {
    const acc   = this.account();
    const owner = this.ownerAddress();
    if (!acc || !owner) return false;
    return acc.toLowerCase() === owner.toLowerCase();
  });

  // esStaff: persiste en sessionStorage — se activa cuando el staff
  // ingresa el código correcto y se limpia al desconectar o cerrar pestaña
  public esStaff = signal<boolean>(false);

  // Código de acceso del staff — solo el owner lo conoce
  // En producción vendría de un backend o variable de entorno
  public readonly STAFF_CODE = 'STAFF2026TC';

  public contractAddressTicketChain = '0x299ecFDC8AA27051f645b4734cacA1C8197fa22A';
  public provider: any;

  private abi = [
    "function crearEvento(string _nombre, uint256 _precio, uint256 _cantidad, uint256 _limite) public",
    "function comprarBoleto(uint256 _eventId, uint256 _cantidad) public payable",
    "function transferirBoleto(address _de, address _a, uint256 _eventId, uint256 _cantidad, uint256 _precioVenta) public",
    "function retirarFondos() public",
    "function balanceOf(address account, uint256 id) public view returns (uint256)",
    "function eventos(uint256) public view returns (string, uint256, uint256, uint256)",
    "function owner() public view returns (address)"
  ];

  private async getContract(useSigner = false) {
    if (!this.provider) throw new Error("Provider no inicializado.");
    if (useSigner) {
      const signer = await this.provider.getSigner();
      return new ethers.Contract(this.contractAddressTicketChain, this.abi, signer);
    }
    return new ethers.Contract(this.contractAddressTicketChain, this.abi, this.provider);
  }

  async verificarRedSepolia(): Promise<boolean> {
    if (!this.provider) return false;
    const network = await this.provider.getNetwork();
    return Number(network.chainId) === this.SEPOLIA_CHAIN_ID;
  }

  // ✅ Carga el owner del contrato y actualiza la señal
  private async cargarOwner() {
    try {
      const contract = await this.getContract(false);
      const owner = await contract['owner']();
      this.ownerAddress.set(owner);
    } catch (e) {
      console.error("Error cargando owner:", e);
    }
  }

  private registrarListeners() {
    window.ethereum.removeAllListeners?.('accountsChanged');
    window.ethereum.removeAllListeners?.('chainChanged');

    window.ethereum.on('accountsChanged', (accounts: string[]) => {
      if (accounts.length === 0) {
        this.account.set(null);
        this.balance.set(null);
        this.chainId.set(null);
        // ✅ Al cambiar de cuenta, limpiar rol de staff
        this.esStaff.set(false);
        sessionStorage.removeItem('tc_staff_auth');
      } else {
        this.account.set(accounts[0]);
        this.getBalance();
        // ✅ Al cambiar cuenta, recargar owner para recalcular esOwner
        this.cargarOwner();
        // ✅ Limpiar staff al cambiar cuenta — debe autenticarse de nuevo
        this.esStaff.set(false);
        sessionStorage.removeItem('tc_staff_auth');
      }
    });

    window.ethereum.on('chainChanged', (chainIdHex: string) => {
      this.chainId.set(parseInt(chainIdHex, 16));
      this.provider = new ethers.BrowserProvider(window.ethereum);
      this.getBalance();
    });
  }

  async connectWallet() {
    if (!window.ethereum) return;
    try {
      this.provider = new ethers.BrowserProvider(window.ethereum);
      await window.ethereum.request({
        method: 'wallet_requestPermissions',
        params: [{ eth_accounts: {} }]
      });
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      this.account.set(accounts[0]);
      await this.getBalance();
      const network = await this.provider.getNetwork();
      this.chainId.set(Number(network.chainId));
      // ✅ Cargar owner al conectar
      await this.cargarOwner();
      this.registrarListeners();
    } catch (error: any) {
      if (error.code === 4001) console.log("Usuario canceló.");
      else console.error("Error al conectar:", error);
    }
  }

  async restaurarSesion() {
    if (!window.ethereum) return;
    try {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      if (accounts && accounts.length > 0) {
        this.provider = new ethers.BrowserProvider(window.ethereum);
        this.account.set(accounts[0]);
        await this.getBalance();
        const network = await this.provider.getNetwork();
        this.chainId.set(Number(network.chainId));
        // ✅ Cargar owner al restaurar sesión
        await this.cargarOwner();
        // ✅ Restaurar sesión de staff si la tiene (misma pestaña)
        const staffAuth = sessionStorage.getItem('tc_staff_auth');
        if (staffAuth === 'true') this.esStaff.set(true);
        this.registrarListeners();
      }
    } catch (e) {
      console.error("Error al restaurar sesión:", e);
    }
  }

  // ✅ Autenticar staff con código
  autenticarStaff(codigo: string): boolean {
    if (codigo === this.STAFF_CODE) {
      this.esStaff.set(true);
      sessionStorage.setItem('tc_staff_auth', 'true');
      return true;
    }
    return false;
  }

  // ✅ Cerrar sesión de staff
  cerrarSesionStaff() {
    this.esStaff.set(false);
    sessionStorage.removeItem('tc_staff_auth');
  }

  async getBalance() {
    if (!this.provider || !this.account()) return;
    const balanceWei = await this.provider.getBalance(this.account()!);
    this.balance.set(`Balance: ${ethers.formatEther(balanceWei)} ETH`);
  }

  public async comprarTicket(eventId: number, precioETH: string, cantidad: number = 1) {
    const esSepolia = await this.verificarRedSepolia();
    if (!esSepolia) throw new Error("WRONG_NETWORK");
    const contract = await this.getContract(true);
    const valorPorBoleto = ethers.parseEther(String(precioETH));
    const valorTotal = valorPorBoleto * BigInt(cantidad);
    const tx = await contract["comprarBoleto"](eventId, cantidad, { value: valorTotal });
    await tx.wait();
  }

  public async crearEventoWeb(nombre: string, precioETH: string, cantidad: number, limite: number) {
    const contract = await this.getContract(true);
    const tx = await contract["crearEvento"](nombre, ethers.parseEther(precioETH), cantidad, limite);
    await tx.wait();
  }

  public async transferirBoleto(to: string, eventId: number, cantidad: number, precioReventa: string) {
    const esSepolia = await this.verificarRedSepolia();
    if (!esSepolia) throw new Error("WRONG_NETWORK");
    const contract = await this.getContract(true);
    const tx = await contract["transferirBoleto"](this.account(), to, eventId, cantidad, ethers.parseEther(precioReventa));
    await tx.wait();
  }

  public async retirarFondosContrato() {
    const esSepolia = await this.verificarRedSepolia();
    if (!esSepolia) throw new Error("WRONG_NETWORK");
    const contract = await this.getContract(true);
    const tx = await contract["retirarFondos"]();
    await tx.wait();
  }

  public async consultarBalanceTokens(walletAddress: string, eventId: number): Promise<number> {
    const contract = await this.getContract(false);
    return Number(await contract["balanceOf"](walletAddress, eventId));
  }

  public async consultarMisBoletos(eventId: number): Promise<number> {
    if (!this.account()) return 0;
    return await this.consultarBalanceTokens(this.account()!, eventId);
  }
}