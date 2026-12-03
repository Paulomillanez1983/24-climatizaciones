# Publicar sin GitHub

El sitio se puede subir directo desde esta carpeta, sin repositorio y sin pasar
por GitHub. Vercel acepta la carga de archivos desde la terminal.

## Primera vez (una sola vez)

1. Instalar Node.js si no está.
2. Abrir una terminal en esta carpeta y ejecutar:

```
npx vercel login
```

Se abre el navegador, iniciás sesión y volvés a la terminal.

3. Vincular la carpeta con el proyecto que ya existe:

```
npx vercel link
```

Elegís el equipo y el proyecto `24-climatizaciones`. Eso crea una carpeta oculta
`.vercel/` que recuerda el vínculo: no hace falta repetirlo.

4. Cargar las variables de entorno (una vez por variable):

```
npx vercel env add ADMIN_PASSWORD production
npx vercel env add ADMIN_SESSION_SECRET production
npx vercel env add BLOB_READ_WRITE_TOKEN production
```

Y, si vas a usar los avisos por WhatsApp, las que correspondan:
`WHATSAPP_PHONE_ID`, `WHATSAPP_TOKEN` y, si usás plantilla, `WHATSAPP_TEMPLATE_NAME`.

## Cada vez que quieras publicar

```
npx vercel deploy --prod
```

Sube los archivos de esta carpeta, compila las funciones de `/api` y devuelve la
dirección del sitio. No toca GitHub.

En Windows hay un atajo:

```
powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1
```

## Si preferís otra plataforma

- **Netlify**: `npx netlify deploy --prod --dir .` (las funciones de `/api` habría
  que migrarlas a Netlify Functions, no son compatibles tal cual).
- **Cloudflare Pages**: arrastrar la carpeta en el panel; las funciones también
  requieren adaptación.

Vercel es la que menos cambios pide porque el proyecto ya está armado con sus
funciones serverless.

## Si algún día volvés a GitHub

El proyecto funciona igual: Vercel detecta el repositorio y despliega en cada
push. Pero no es necesario, y si GitHub te bloquea la cuenta, la carga directa
sigue funcionando.
