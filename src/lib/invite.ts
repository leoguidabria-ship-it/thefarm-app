// La invitación por WhatsApp (spec 007, punto 14): el mensaje y el enlace que abre WhatsApp con él escrito.

/** El mensaje lleva un solo enlace, el del grupo (D7). */
export function inviteMessage(groupName: string, url: string): string {
  return `Te sumo a «${groupName}» en La Granja 🌞\nAcá cargamos las compras y vemos quién le paga a quién. Tocá el enlace y elegí tu nombre:\n${url}`
}

/** Sin destinatario: la persona elige en WhatsApp a quién mandarlo. */
export function whatsappUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
