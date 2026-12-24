/** Comprobación local antes de llamar al servidor; null si vale la pena enviarlo. */
export function credentialsError(email: string, password: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Escribe un correo válido.';
  if (password.length < 6) return 'La contraseña necesita al menos 6 caracteres.';
  return null;
}
