import * as SecureStore from 'expo-secure-store';
import { getMeta } from '../db/database';
import { Producto } from '../types';

const BACKEND_URL = 'http://192.168.1.129:3000';

// --- Helpers de sesión ---

export async function guardarToken(token: string): Promise<void> {
  await SecureStore.setItemAsync('jwt_token', token);
}

export async function obtenerToken(): Promise<string | null> {
  return await SecureStore.getItemAsync('jwt_token');
}

export async function borrarToken(): Promise<void> {
  await SecureStore.deleteItemAsync('jwt_token');
}

async function getSpreadsheetId(): Promise<string> {
  const id = await getMeta('spreadsheet_id');
  if (!id) throw new Error('No hay spreadsheet_id configurado');
  return id;
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await obtenerToken();
  if (!token) throw new Error('No hay sesión. Inicia sesión con Google.');
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

// --- Peticiones genéricas ---

async function get(path: string): Promise<any> {
  const headers = await authHeaders();
  const res = await fetch(`${BACKEND_URL}${path}`, { headers });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error ?? `Error del servidor: ${res.status}`);
  }
  return json;
}

async function post(path: string, body: object): Promise<any> {
  const headers = await authHeaders();
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error ?? `Error del servidor: ${res.status}`);
  }
  return json;
}

// --- Endpoints de Sheets ---

export async function leerProductos(): Promise<any[][]> {
  const sid = await getSpreadsheetId();
  const json = await get(`/api/sheets/productos?spreadsheet_id=${sid}`);
  return json.values ?? [];
}

export async function leerUsuarios(): Promise<any[][]> {
  const sid = await getSpreadsheetId();
  const json = await get(`/api/sheets/usuarios?spreadsheet_id=${sid}`);
  return json.values ?? [];
}

export async function leerIdsMovimientos(): Promise<string[]> {
  const sid = await getSpreadsheetId();
  const json = await get(`/api/sheets/movimientos/ids?spreadsheet_id=${sid}`);
  const rows: any[][] = json.values ?? [];
  return rows
    .map(row => (row[0] != null ? String(row[0]).trim() : ''))
    .filter(id => id !== '');
}

export async function appendMovimientos(rows: any[][]): Promise<void> {
  const sid = await getSpreadsheetId();
  await post('/api/sheets/movimientos', {
    spreadsheet_id: sid,
    rows,
  });
}

export async function crearProducto(fila: Producto): Promise<void> {
  const sid = await getSpreadsheetId();
  await post('/api/sheets/productos', {
    spreadsheet_id: sid,
    fila: [
      fila.id,
      fila.nombre,
      fila.precio,
      '', // stock_actual (fórmula)
      fila.stock_minimo,
      fila.activo,
    ],
  });
}

export async function actualizarProducto(
  producto_id: string,
  columna: 'nombre' | 'precio' | 'stock_minimo' | 'activo',
  valor: any
): Promise<void> {
  const sid = await getSpreadsheetId();
  await post('/api/sheets/productos/actualizar', {
    spreadsheet_id: sid,
    producto_id,
    columna,
    valor,
  });
}