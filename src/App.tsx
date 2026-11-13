import { NavLink, Route, Routes, useLocation } from 'react-router-dom';

import { Icono } from './ui/componentes/Icono';
import { AjustesIngredientesPage, AjustesPage } from './ui/paginas/AjustesPage';
import { AnadirCompraPage, CompraPage } from './ui/paginas/CompraPage';
import { EscanerPage } from './ui/paginas/EscanerPage';
import {
  EditarBotePage,
  EditarProductoPage,
  IngredientesProductoPage,
  NuevoBotePage,
  NuevoProductoPage,
} from './ui/paginas/FormulariosPage';
import { NeceserPage } from './ui/paginas/NeceserPage';
import { ProductoPage } from './ui/paginas/ProductoPage';

/** Las pestañas solo se ven en las dos pantallas principales, como en la APK. */
const CON_PESTANAS = new Set(['/', '/compra']);

export default function App() {
  const { pathname } = useLocation();
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<NeceserPage />} />
        <Route path="/compra" element={<CompraPage />} />
        <Route path="/compra/anadir" element={<AnadirCompraPage />} />
        <Route path="/producto/escanear" element={<EscanerPage />} />
        <Route path="/producto/nuevo" element={<NuevoProductoPage />} />
        <Route path="/producto/:id" element={<ProductoPage />} />
        <Route path="/producto/:id/editar" element={<EditarProductoPage />} />
        <Route path="/producto/:id/ingredientes" element={<IngredientesProductoPage />} />
        <Route path="/producto/:id/bote/nuevo" element={<NuevoBotePage />} />
        <Route path="/bote/:id/editar" element={<EditarBotePage />} />
        <Route path="/ajustes" element={<AjustesPage />} />
        <Route path="/ajustes/ingredientes" element={<AjustesIngredientesPage />} />
        <Route path="*" element={<NeceserPage />} />
      </Routes>
      {CON_PESTANAS.has(pathname) && (
        <nav className="pestanas">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'activa' : '')}>
            <Icono nombre="neceser" />
            Neceser
          </NavLink>
          <NavLink to="/compra" className={({ isActive }) => (isActive ? 'activa' : '')}>
            <Icono nombre="compra" />
            Compra
          </NavLink>
        </nav>
      )}
    </div>
  );
}
