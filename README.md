# Estantería

Tus libros, películas y series en una sola app (PWA para iPhone e iPad).

- Inicio con portadas, Estantería con lomos por género, Listas ordenables.
- Valoración en cuartos de estrella, diario de lecturas y visionados.
- Importa de Goodreads (.csv) y Letterboxd (.zip) sin duplicar.
- Escáner de código de barras para libros.
- Retos del año, estadísticas, resumen del año, logros e imágenes para compartir.

## Publicar

1. Repo público `estanteria` en GitHub; sube todo el contenido de esta carpeta.
2. Settings › Pages › Source: **GitHub Actions**.
3. Firebase: proyecto `estanteria`, Authentication (email/contraseña), Firestore (eur3) con las reglas de `firestore.rules`.
4. Pega el `firebaseConfig` en `src/firebase.ts`.
5. La app queda en https://alvaroelorriaga.github.io/estanteria/

Sin `firebaseConfig` la app funciona en «modo prueba» (datos solo en el dispositivo).
