# Servicio de la invitación (Google Apps Script)

Guarda las confirmaciones en una hoja de Google y recibe las fotos y clips de los invitados en Drive,
dentro de la cuenta de Google **de Gaby** (la novia): ahí quedan la hoja, las fotos, los clips y le llegan los avisos por correo.

## Instalación (una sola vez, en la cuenta de Google de Gaby)

1. Con la sesión de Gaby abierta (navegador de la app de Claude en la Mac de Dario): https://script.google.com/create
2. Nombre del proyecto: `Servicio invitación Gabriela y Baptiste`.
3. Reemplazar todo el contenido de `Código.gs` por `servicio/Codigo.gs` y guardar.
4. Ejecutar la función **configurar** → autorizar (Revisar permisos → cuenta de Gaby →
   Configuración avanzada → Ir a … (no seguro) → Permitir).
   Crea en Drive: carpeta «Boda Gabriela & Baptiste» con «Fotos de invitados», «Clips de invitados»
   y la hoja «Confirmaciones · Boda Gabriela & Baptiste».
5. Implementar → Nueva implementación → tipo **Aplicación web**
   - Ejecutar como: **Yo** (cuenta de Gaby)
   - Quién tiene acceso: **Cualquier usuario**
   Copiar la URL que termina en `/exec`.
6. En `index.html` y `prueba.html`: `const API='';` → `const API='<URL /exec>';`
   Con eso la invitación cambia sola: el botón dice «Confirmar asistencia», ya no abre WhatsApp,
   muestra el «¡Gracias por confirmar tu invitación!» y las fotos/clips se suben al álbum.
7. Opcional: en `Codigo.gs`, `AVISAR_TAMBIEN = ['correo de Gaby']` para que a ella también le llegue el aviso
   (después de cambiar el código: Implementar → Administrar implementaciones → editar → Nueva versión).

## Límites
- Fotos hasta 40 MB, clips hasta 400 MB (30 s máx., lo revisa la invitación).
- Correos de aviso: hasta 100 al día (límite de Gmail gratuito para Apps Script).
