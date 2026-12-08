# 🌟 Lumi — aprender con luz propia

Lumi es una compañera de IA para niños y niñas de **6 a 17 años**, con **control parental** desde el primer momento.
La cuenta siempre es de un adulto (madre, padre o tutor legal), que crea perfiles infantiles por bloque de edad, elige qué
secciones pueden usar, fija un límite diario y puede revisar y borrar todas las conversaciones.

> **Estado:** beta (v0.1). Proyecto presentado al hackathon *Amplify Your Ideas* de AWS Builder Center. Etiqueta: `#social-good`.

## Las cuatro secciones: L · U · M · I

| | Sección | Qué hace |
|---|---|---|
| 📚 | **L — Lectura** | Historias, cuentos interactivos y palabras nuevas para descubrir juntos. |
| 🪐 | **U — Universo** | Preguntas curiosas sobre el espacio, la naturaleza y cómo funciona el mundo. |
| ✨ | **M — Magia** | Imaginación, juegos creativos y respuestas que despiertan la fantasía. |
| 🧩 | **I — Ingenio** | Acertijos, retos sencillos y ayuda para pensar por sí mismos. |

## Bloques de edad

| Edad | Cómo se comporta Lumi |
|---|---|
| 6–9 | Frases cortas, tono cálido, respuestas breves (máx. 250 tokens). |
| 10–13 | Explica con ejemplos y pregunta; guía, no hace los deberes. |
| 14–17 | Conversación más abierta y pensamiento crítico, con el filtro siempre activo. |

## Seguridad y privacidad

- **Sin cuentas de menores.** El adulto declara ser mayor de edad y tutor legal y acepta la política de privacidad; se guarda la versión y fecha del consentimiento.
- **Datos mínimos:** el perfil infantil solo tiene un alias y un rango de edad.
- **Doble filtro** (entrada y salida) para temas no aptos, enlaces y datos personales (teléfono, correo, DNI, dirección).
- **Detección de apuros:** si el menor expresa que está en peligro, Lumi le orienta a un adulto de confianza y al teléfono **116 111**.
- **Sin streaming:** cada respuesta del modelo se revisa entera antes de mostrarse.
- **Row Level Security** en todas las tablas: cada familia solo ve sus propios datos.
- **Datos en la UE:** backend y modelo en `eu-north-1` (Estocolmo).

## Arquitectura

```
Navegador (Next.js 16, React 19, Tailwind 4)
  │  registro / sesión, perfiles, historial  ──►  Amplify Gen 3 backend
  │                                               (PostgreSQL + Better Auth + Data API, RLS)
  └─ POST /api/chat (JWT del adulto)
        ├─ valida el perfil y el límite con RLS
        ├─ filtro de entrada
        ├─ Amazon Bedrock · Amazon Nova Lite (eu-north-1)
        ├─ filtro de salida
        └─ guarda el historial
```

| Pieza | Servicio |
|---|---|
| Web y hosting | AWS Amplify (Gen 3), plan Basic |
| Base de datos, registro y Data API | Backend de Amplify Gen 3 (PostgreSQL, Better Auth, PostgREST) |
| Modelo de IA | Amazon Bedrock — `amazon.nova-lite-v1:0` |
| Voz | Web Speech API del navegador (sin coste) |

## Ejecutarlo en local

Requisitos: Node.js 22.12+, AWS CLI v2.43+, Docker Desktop y credenciales de AWS con acceso a Bedrock en `eu-north-1`.

```bash
npm ci
aws amplifygen3 local run      # arranca la base de datos, aplica migrations/ y abre el servidor de desarrollo
```

Abre la dirección que imprime, crea una cuenta de adulto, añade un perfil infantil y pulsa **Abrir Lumi**.

## Desplegar

```bash
aws amplifygen3 deploy                     # entorno preview
aws amplifygen3 deploy --env production    # producción
```

El modelo se conecta como integración de Amplify:

```bash
aws amplifygen3 integration connect bedrock --name lumi_ai --app lumi --env preview --env production \
  --arn arn:aws:bedrock:eu-north-1::foundation-model/amazon.nova-lite-v1:0
```

## Coste

Se documenta en el artículo del hackathon. Hosting, base de datos y registro entran en el plan Basic de Amplify (0 USD/mes);
el único coste variable es Amazon Bedrock, por uso.

## Construido con

Hecho con la ayuda del skill **aws-amplify** del AWS Agent Toolkit.

## Licencia

[MIT](LICENSE) © 2026 Andrés Alejandro Villaverde Rodríguez ([@peticopetico](https://github.com/peticopetico))
