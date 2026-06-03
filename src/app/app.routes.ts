import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Dashboard } from './pages/dashboard/dashboard';
import { MisBoletosComponent } from './pages/mis-boletos/mis-boletos';
import { ValidadorComponent } from './pages/validador/validador';
import { HistorialComponent } from './pages/historial/historial';
import { NotFoundComponent } from './pages/not-found/not-found';

export const routes: Routes = [
  { path: '',           component: Home },
  { path: 'mis-boletos', component: MisBoletosComponent },
  { path: 'historial',  component: HistorialComponent },
  { path: 'admin',      component: Dashboard },
  { path: 'validador',  component: ValidadorComponent },
  // ✅ 404 personalizado — debe ir siempre al final
  { path: '**',         component: NotFoundComponent }
];