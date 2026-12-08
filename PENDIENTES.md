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
