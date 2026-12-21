// La salida de emergencia (docs/publicacion.md): reemplaza a pwa/sw.js cuando se compila con SALIDA_DE_EMERGENCIA=1. En
// cada equipo borra los archivos guardados de la app y se da de baja; desde ahí la app se abre siempre de internet.
// No toca los datos: la copia de Firestore, la sesión y las claves `lagranja/…` no viven en `caches`. No recarga nada:
// puede haber un formulario abierto.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const nombres = (await caches.keys()).filter((nombre) => nombre.startsWith('lagranja-app-'))
      await Promise.all(nombres.map((nombre) => caches.delete(nombre)))
      await self.registration.unregister()
    })(),
  ),
)
