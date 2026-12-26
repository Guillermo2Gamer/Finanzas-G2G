# Actualizaciones de FINORA

FINORA revisa `version.json` al abrir, al entrar a Ajustes y con el botón
**Buscar actualización**. Si hay versión nueva muestra el aviso
«Actualización disponible» y en Ajustes las novedades.

- **Web:** Actualizar limpia solo las cachés de FINORA (no datos ni sesión),
  actualiza el service worker y recarga con `?v=<versión>`.
- **App Android:** Actualizar descarga el APK, verifica su SHA-256 y abre el
  instalador de Android. Android siempre pide confirmar; nunca es silencioso.
  La primera vez puede pedir permitir que FINORA instale apps.

## Publicar una versión nueva

1. Sube `FINORA_VERSION` en `index.html`, `versionName`/`versionCode` del APK
   (build-manual.py y android/app/build.gradle) y compila el APK con la misma
   llave. El build sincroniza la web desde finora-src a los assets del APK.
2. Parte el APK en base64 de 3 pedazos con **nombre único por versión**,
   ej. `FINORA-IA-2.5.1.apk.b64.1/.2/.3`. Nunca reutilices las URLs de
   la versión anterior: GitHub Pages/el celular cachean (max-age=600) y
   pueden mezclar partes viejas con el manifiesto nuevo (pasó en 2.5.1).
   (un solo archivo de ~11 MB no cabe en el push a GitHub, HTTP 413).
   **Corta en múltiplos de 4 caracteres**: Android decodifica cada parte
   por separado con `Base64InputStream`; si una parte no termina en
   múltiplo de 4, el APK se corrompe en la frontera y el SHA no coincide
   (pasó en el primer intento de 2.5.0). Antes de publicar, verifica que
   cada parte decodifica independiente y que al concatenar los bytes el
   SHA-256 es el del APK.
3. Actualiza `version.json`: version, webVersion, apkVersion,
   apkVersionCode, releasedAt, notes, apkParts y apkSha256 del APK.
4. Publica primero las 3 partes y después index.html, sw.js, version.json.
   FINORA avisa sola en cuanto el manifiesto nuevo está en línea.

Desde 2.4.9 el APK descargado en `cache/updates/FINORA-IA.apk` se borra
solo al abrir FINORA ya actualizada; si la actualización aún no se instala,
se conserva para reintentar sin descargar otra vez.

Desde 2.5.2 el logo exacto blanco/dorado se usa en toda FINORA y el icono
launcher Android cambia al logo nuevo tras la celebración de Año Nuevo
(activity-alias, sin perder datos).
