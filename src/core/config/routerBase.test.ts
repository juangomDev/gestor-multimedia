import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BASE_PATH,
  normalizeViteBase,
  resolveRouterBasename,
  resolveAppAssetUrl,
  computeSubpathRedirect,
} from './routerBase';

describe('core/config/routerBase (Subruta /boveda en Vite 8 + React Router v7)', () => {
  it('normaliza el prefijo Vite siempre con barra inicial y final', () => {
    expect(DEFAULT_BASE_PATH).toBe('/boveda/');
    expect(normalizeViteBase(undefined)).toBe('/boveda/');
    expect(normalizeViteBase('')).toBe('/boveda/');
    expect(normalizeViteBase('/boveda')).toBe('/boveda/');
    expect(normalizeViteBase('boveda')).toBe('/boveda/');
    expect(normalizeViteBase('/boveda///')).toBe('/boveda/');
    expect(normalizeViteBase('/')).toBe('/');
  });

  it('normaliza basename de React Router v7 SIN barra final para evitar pantalla en blanco', () => {
    expect(resolveRouterBasename('/boveda/')).toBe('/boveda');
    expect(resolveRouterBasename('/boveda')).toBe('/boveda');
    expect(resolveRouterBasename('/boveda///')).toBe('/boveda');
    expect(resolveRouterBasename('/')).toBe('/');
    expect(resolveRouterBasename('')).toBe('/');
  });

  it('resuelve rutas de assets relativas respetando BASE_URL sin duplicar prefijo', () => {
    expect(resolveAppAssetUrl('https://cdn.example.com/logo.png', '/boveda/')).toBe(
      'https://cdn.example.com/logo.png'
    );
    expect(resolveAppAssetUrl('/logo.png', '/boveda/')).toBe('/boveda/logo.png');
    expect(resolveAppAssetUrl('logo.png', '/boveda/')).toBe('/boveda/logo.png');
    expect(resolveAppAssetUrl('/boveda/logo.png', '/boveda/')).toBe('/boveda/logo.png');
    expect(resolveAppAssetUrl('/logo.png', '/')).toBe('/logo.png');
  });

  it('calcula redirección 302 exacta cuando falta la barra final en /boveda (preservando querystring)', () => {
    expect(computeSubpathRedirect('/boveda', '/boveda/')).toBe('/boveda/');
    expect(computeSubpathRedirect('/boveda?foo=1&bar=2', '/boveda/')).toBe('/boveda/?foo=1&bar=2');
    expect(computeSubpathRedirect('/boveda/', '/boveda/')).toBeNull();
    expect(computeSubpathRedirect('/boveda/login', '/boveda/')).toBeNull();
    expect(computeSubpathRedirect('/boveda-otro', '/boveda/')).toBeNull();
    expect(computeSubpathRedirect('/', '/')).toBeNull();
  });
});
