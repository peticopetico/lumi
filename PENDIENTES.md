# Pendientes para la versión final

## Horarios de uso (pedido el 2026-12-08)

**Lumi sabe la hora y avisa cuando es tarde.**
- Usa la hora local del dispositivo donde se abre la app (zona horaria del navegador, no la del servidor).
- Ejemplo: a partir de la hora fijada, Lumi dice con cariño que ya es tarde y propone despedirse hasta mañana.
- Por edades, si la familia no fija nada: más pronto para 6-9 que para 14-17.
- El aviso no castiga: es amable, coherente con «Mi cielo».

**Sección del panel familiar para fijar horarios, por perfil.**
- Franja permitida: por ejemplo, de 9:00 a 20:30, con opción de horarios distintos entre semana y fines de semana.
- Qué pasa fuera de horario: solo un aviso amable, o bloqueo hasta la hora de inicio.
- **Comprobación en el servidor (`/api/chat` y `/api/voice`), no solo en la página.** Si no, se puede saltar.
  - Guardar la zona horaria del perfil.
  - El navegador la envía, pero manda la guardada, para que cambiar el reloj del dispositivo no sirva para saltárselo.
- **Migración:** columnas de horario en `children`, por ejemplo `schedule jsonb` y `time_zone text`. El RLS ya existente las cubre.
- **Resumen semanal:** mostrar los intentos de uso fuera de horario.

## Versión bilingüe castellano / inglés (pedido el 2026-12-09, OBLIGATORIO para el entregable)

**Botón «ES / EN» arriba, visible en todas las páginas** (portada, acceso, panel familiar, Lumi, privacidad).
- Se recuerda la elección (cookie o `localStorage`). La primera vez se usa el idioma del navegador.
- **Toda la interfaz traducida:** textos, etiquetas de los globos, respuestas tocables fijas, mensajes de error, panel y política de privacidad.
- **Lumi habla en el idioma elegido:**
  - El servidor recibe el idioma e indica al modelo que responda en él, con las mismas reglas por edad.
  - Los aperturas de sección («¡A jugar!» → "Let's play!") y el saludo, también traducidos.
- **Filtros de seguridad en los dos idiomas** (palabras no aptas, apuros y datos personales en inglés). El teléfono de ayuda depende del país: 116 111 en la UE, y en inglés indicar el recurso equivalente.
- **Voz:** Nova Sonic con una voz inglesa en inglés, y la voz del navegador en el idioma elegido.
- **Trivias y juegos:** las opciones «A) B) C)» y «OPCIONES:» deben funcionar igual en inglés («OPTIONS:» o mantener la etiqueta interna).
- **Sección Idiomas:** en inglés, practica castellano (o el idioma que elija la familia).
- **Opcional:** idioma por perfil infantil en el panel.
- README y artículo con un resumen en inglés; el vídeo, con subtítulos en inglés.

## Acceso directo en la portada (pedido el 2026-12-09)

- Hoy, para entrar con una cuenta que ya existe, hay que pulsar «Crear cuenta» y bajar hasta el final hasta encontrar «Acceder».
- **Arreglo:** botón **«Entrar»** visible arriba en la portada (junto al botón ES / EN), que lleve a `/acceso` con el formulario de inicio de sesión abierto por defecto.
- El registro con código, como segunda opción («¿Tienes un código de invitación? Crear cuenta»).
