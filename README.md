# Mambo Recetas

App para tu Galaxy Note 10+, al lado del Cecotec Mambo 11090. Tiene 1.001 recetas propias pensadas para tus aparatos: el Mambo, la freidora de aire, el horno-micro y la plancha Qilive Q.5953.

## Qué hay dentro

- `ui/`: las pantallas de tu diseño (`boards.js`), el motor que las ejecuta (`dc.js`), los datos reales (`recetas.json`) y los enganches (`adapters.js`, `data.js`, `app.js`).
- `core/`: el "cerebro" en Rust, sin nada externo. Lee el recetario, recomienda, escala cantidades y da la hora en 12 o 24 h. Tiene pruebas: `cargo test --manifest-path core/Cargo.toml`.
- `src-tauri/`: la caja que convierte las pantallas en una app de Android (Tauri 2) y le presta el cerebro en Rust.
- `.github/workflows/android.yml`: la receta para que GitHub fabrique el APK solo.
- `android/mambo.keystore`: la "firma" de la app. Con ella, cada versión nueva se instala encima de la anterior sin perder tus favoritas. Es para uso personal: guarda el repositorio como privado.

## Novedades de esta versión

- Buscar con filtros: tiempo, aparatos e ingredientes (que sí y que no).
- Plan: las flechas cambian de semana y puedes programar comida y cena (o «Rellenar huecos»).
- Fotos de recetas: se bajan solas en segundo plano; también puedes poner la tuya (cámara o galería) y fotos de tus accesorios.
- Todoist: pega tu token en la pantalla Compra y se envían las tareas.
- Pantalla completa sin barra superior y margen para la cámara en horizontal.
- S Pen: el dibujo coincide con el trazo, el botón del lápiz pasa de paso y borra.

## Cómo conseguir el APK (sin instalar nada en tu ordenador)

1. Crea un repositorio privado vacío en GitHub, por ejemplo `mambo-recetas`.
2. Sube esta carpeta entera (botón "Add file" > "Upload files", arrastra todo).
3. Ve a la pestaña **Actions**. Verás "APK para el Note 10+" trabajando. Tarda unos 15 o 20 minutos.
4. Cuando salga en verde, entra en esa ejecución y descarga **MamboRecetas-apk** (abajo del todo).
5. Pásalo al Note 10+ (Drive, cable o correo), descomprime y abre `MamboRecetas.apk`.
6. Android te pedirá permiso para "instalar apps desconocidas" de esa app (Archivos, Chrome…). Acéptalo solo para esto.

## Hacerlo tú en el ordenador

Necesitas Rust, Node 20, Java 17, Android Studio (SDK y NDK). Luego:

```
npm install
npx tauri icon app-icon.png
npx tauri android init
npx tauri android build --apk --target aarch64
```

## Notas

- Tus datos (nombre, favoritas, despensa, compra) se guardan solo en el móvil.
- Las recetas son versiones propias. No se copian textos de libros, de Thermomix ni de Cookidoo.
