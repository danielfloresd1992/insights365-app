/*  LA COOKIE DE SESIÓN EN LA WEB: la lleva el navegador (cookie httpOnly que JavaScript no ve), como en el portal
 *  insights365. Aquí no hay nada que guardar; las funciones existen para que libs/http sea el mismo en las dos. */

export const MANAGES_COOKIE = false

export async function loadSessionCookie(): Promise<void> {}

export function sessionCookie(): string | null {
  return null
}

export function saveSessionCookie(_value: string): void {}

export function clearSessionCookie(): void {}
