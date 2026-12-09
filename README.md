# 🌟 Lumi — aprender con luz propia

Lumi es una compañera de IA para niños y niñas de **6 a 17 años**, con **control parental** desde el primer momento.
La cuenta siempre es de un adulto (madre, padre o tutor legal), que crea perfiles infantiles por bloque de edad, elige qué
secciones pueden usar, fija un límite diario y puede revisar y borrar todas las conversaciones.

> **Estado:** beta privada (solo con código de invitación). Proyecto presentado al hackathon *Amplify Your Ideas* de AWS Builder Center. Etiqueta: `#social-good`.
>
> **Demo:** https://preview-rzpt--lumi.amplify.app

## Siete mundos para explorar

| | Sección | Qué hace |
|---|---|---|
| 📚 | **Lectura** | Cuentos interactivos en los que el niño decide cómo sigue la historia, y palabras nuevas. |
| 🪐 | **Universo** | Preguntas curiosas sobre el espacio, la naturaleza y cómo funciona el mundo. |
| ✨ | **Magia** | Imaginación: inventar personajes, mundos y canciones. |
| 🧩 | **Ingenio** | Acertijos y retos de lógica y matemáticas, con pistas antes que soluciones. |
| 🌍 | **Idiomas** | Practicar inglés (u otro idioma) con traducción y corrección amable. |
| 🎓 | **Educación** | Trivias del cole por edades con opciones A, B, C y la explicación de cada respuesta. |
| 🎮 | **Juegos** | Minijuegos por turnos con puntos: adivina el animal, ahorcado, verdadero o falso, emojis… |

## Pensada para que cualquier niño pueda usarla

- **Respuestas tocables:** cada vez que Lumi pregunta, propone 2 o 3 respuestas adaptadas a *esa* pregunta. Se puede conversar sin escribir ni hablar.
- **Voz:** mantén pulsado el micrófono y Lumi contesta hablando (Amazon Nova Sonic), si la familia lo permite.
- **Lumi crece con ellos:** su aspecto, su voz, la longitud de sus respuestas y la dificultad de los retos cambian en cada bloque de edad.
- **«Mi cielo»:** cada pregunta enciende una luz y cada cinco nace una estrella. Solo suma: sin rachas ni castigos.

## Bloques de edad

| Edad | Cómo se comporta Lumi |
|---|---|
| 6–9 | Tres frases cortas como máximo y una sola pregunta; tono cálido. |
| 10–13 | Explica con ejemplos y pregunta; guía, no hace los deberes. |
| 14–17 | Conversación más abierta y pensamiento crítico, con el filtro siempre activo. |

La longitud se garantiza en el servidor, no solo en las instrucciones al modelo.

## Seguridad y privacidad

- **Sin cuentas de menores.** El adulto declara ser mayor de edad y tutor legal y acepta la política de privacidad; se guarda la versión del consentimiento.
- **Beta solo por invitación:** el registro público está cerrado en el propio sistema de cuentas (`disableSignUp`). Solo el servidor crea cuentas, y solo con un código válido de un solo uso, guardado como hash.
- **Datos mínimos:** el perfil infantil solo tiene un alias y un rango de edad.
- **Doble filtro** (entrada y salida) para temas no aptos, enlaces y datos personales; las respuestas tocables pasan el mismo filtro.
- **Detección de apuros:** si el menor expresa que está en peligro, Lumi le orienta a un adulto de confianza y al teléfono **116 111**.
- **Exactitud:** Lumi simplifica para cada edad, pero la versión sencilla debe seguir siendo verdad.
- **Row Level Security** en todas las tablas: cada familia solo ve sus propios datos.
- **Datos en la UE:** backend y modelos en `eu-north-1` (Estocolmo).
- **Panel familiar:** resumen semanal, historial, secciones permitidas, voz on/off y borrado de la cuenta con todos sus datos.

## Arquitectura

```
Navegador (Next.js 16, React 19, Tailwind 4)
  │  sesión, perfiles, historial  ──►  Backend Amplify Gen 3 (PostgreSQL + auth + Data API, RLS)
  ├─ POST /api/signup   código de invitación → cuenta creada en el servidor (service_role)
  ├─ POST /api/chat     JWT del adulto → límite y perfil con RLS → filtro → Nova Lite → filtro → historial
  └─ POST /api/voice    JWT del adulto → Nova Sonic (voz a voz, en streaming, frase a frase filtrada)
```

| Pieza | Servicio |
|---|---|
| Web y hosting | AWS Amplify Gen 3, plan Basic |
| Base de datos, cuentas y Data API | Backend de Amplify Gen 3 (PostgreSQL) |
| Texto | Amazon Bedrock — `amazon.nova-lite-v1:0` |
| Voz | Amazon Bedrock — `amazon.nova-2-sonic-v1:0` |

## Ejecutarlo en local

Requisitos: Node.js 22.12+, AWS CLI v2 con `amplifygen3`, Docker Desktop y credenciales de AWS con acceso a Bedrock en `eu-north-1`.

```bash
npm ci
aws amplifygen3 local run      # base de datos, migraciones y servidor de desarrollo
```

Con el registro cerrado, crea tu cuenta de prueba cargando un código en la tabla `invites` local (guarda el hash SHA-256 del código en `code_hash`).

## Desplegar

```bash
aws amplifygen3 deploy                     # entorno preview
aws amplifygen3 deploy --env production    # producción
```

Los modelos se conectan como integraciones de Amplify, una por modelo (mínimo privilegio):

```bash
aws amplifygen3 integration connect bedrock --name lumi_chat --app lumi --env preview \
  --arn arn:aws:bedrock:eu-north-1::foundation-model/amazon.nova-lite-v1:0
aws amplifygen3 integration connect bedrock --name lumi_voz --app lumi --env preview --prefix SONIC \
  --arn arn:aws:bedrock:eu-north-1::foundation-model/amazon.nova-2-sonic-v1:0
```

## Coste

Hosting, base de datos y cuentas entran en el plan Basic de Amplify (0 USD/mes; si se agota lo incluido, se pausa en lugar de facturar).
El único coste variable es Amazon Bedrock, por uso: céntimos por conversación.

## Construido con

Hecho con la ayuda del skill **aws-amplify** del AWS Agent Toolkit (Amplify Gen 3: backend, migraciones, integraciones de Bedrock y despliegue).

## Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md) y el [código de conducta](CODE_OF_CONDUCT.md). Para avisar de un fallo de seguridad, sigue [SECURITY.md](SECURITY.md): nunca en un issue público.

## Licencia

[MIT](LICENSE) © 2026 [@peticopetico](https://github.com/peticopetico) · LumiArtsStudios
