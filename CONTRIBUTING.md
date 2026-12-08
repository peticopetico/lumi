# Cómo contribuir a Lumi

¡Gracias por querer ayudar! Lumi es una app educativa para menores, así que cada cambio se revisa pensando primero en su seguridad.

## Antes de empezar

- Lee el [código de conducta](CODE_OF_CONDUCT.md).
- Para un fallo de seguridad, sigue [SECURITY.md](SECURITY.md): **nunca** en un issue público.
- Para una idea grande, abre primero un issue y lo hablamos.

## Entorno local

```bash
npm ci
aws amplifygen3 local run
```

Necesitas Node.js 22.12+, Docker y la AWS CLI con `amplifygen3`. Más detalles en el [README](README.md).

## Reglas del código

- **Comprueba antes de enviar:** `npx tsc --noEmit` y `npx eslint src` deben pasar sin errores.
- **Base de datos:** cada cambio de esquema es una migración nueva en `migrations/` (`aws amplifygen3 local migration create`). Nunca edites una migración ya aplicada.
- **Toda tabla nueva** lleva sus `grant`, row level security y políticas en su misma migración.
- **Nada de secretos en el código:** ni claves, ni códigos de invitación, ni datos reales de familias.
- **Contenido para menores:** todo texto que vea un niño pasa por los filtros de `src/lib/safety.ts`.
- **Saltos de línea LF** (lo fija `.gitattributes`): las migraciones se validan por su checksum.
- Comentarios y textos de la interfaz en español.

## Pull requests

Ramas pequeñas y con un propósito claro. Explica qué cambia, por qué y cómo lo has probado. La plantilla del PR te guía.
