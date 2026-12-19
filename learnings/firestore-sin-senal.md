# Firestore sin señal: lo que no avisa

- La promesa de `setDoc`, `updateDoc` y `commit` se resuelve recién con el servidor. Para saber que el cambio
  está en el equipo: `getDocFromCache` del mismo documento, que entra en la misma fila, detrás de la escritura.
- Lo pendiente de subir se guarda **por usuario**. Lo escrito antes de iniciar sesión no sube nunca.
- Una escritura seguida en el acto por un cambio de página se pierde (ver `src/data/outbox.ts`).
- Un documento que no está en la copia del equipo se informa como «no existe» con `metadata.fromCache`. Solo con
  `fromCache: false` es cierto que no existe.
- `getAuth()` trae `apis.google.com`; `initializeAuth` sin `popupRedirectResolver`, no.
- `connectAuthEmulator` dibuja un cartel en la página: se apaga con `disableWarnings`.
