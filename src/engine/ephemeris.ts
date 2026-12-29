import SwissEph from 'swisseph-wasm';

let sweInstance: SwissEph | null = null;
let initPromise: Promise<SwissEph> | null = null;

/**
 * Singleton offline Swiss Ephemeris loader.
 * Loads swisseph.wasm + swisseph.data directly from app bundle memory (100% offline).
 */
export async function getSwissEph(): Promise<SwissEph> {
  if (sweInstance) return sweInstance;
  if (!initPromise) {
    initPromise = (async () => {
      const swe = new SwissEph();
      await swe.initSwissEph();
      sweInstance = swe;
      return swe;
    })();
  }
  return initPromise;
}

export function getSwissEphSync(): SwissEph {
  if (!sweInstance) {
    throw new Error('Efemérides Swiss Ephemeris ainda não inicializadas. Aguarde o carregamento.');
  }
  return sweInstance;
}

export function getSwissEphVersion(): string {
  return sweInstance ? sweInstance.version() : 'loading...';
}
