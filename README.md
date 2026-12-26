# Repertorio en Vivo — MVP web

Aplicación web para repertorios musicales colaborativos. Incluye:
- Crear repertorios y canciones con letra/acordes.
- Crear una sesión con código para que se unan músicos.
- Sincronizar canción activa, desplazamiento y cambios de contenido en tiempo real.
- Roles: director y músicos.

## Requisitos
- Node.js 20+
- Proyecto Supabase (gratis para comenzar)

## Instalación
1. `npm install`
2. Copiar `.env.example` a `.env` y completar las credenciales de Supabase.
3. Ejecutar el SQL de `supabase/schema.sql` en Supabase > SQL Editor.
4. `npm run dev`

## Configuración de Supabase
Crear un proyecto en https://supabase.com.
En Project Settings > API copiar:
- Project URL -> `VITE_SUPABASE_URL`
- anon/public key -> `VITE_SUPABASE_ANON_KEY`

## Importante
Este es un MVP inicial. La sincronización entre distintos celulares funciona al conectar cada navegador al mismo proyecto Supabase. Antes de usarlo en público, hay que completar las políticas de seguridad/RLS y probar permisos en un entorno real. No publicar claves `service_role` en el navegador.

## Flujo
1. El director crea o selecciona un repertorio.
2. Crea una sesión; la app genera un código de 6 caracteres.
3. Los músicos ingresan el código y se conectan como participantes.
4. El director cambia canción o desplaza la letra; Supabase Realtime propaga el estado a los demás.
