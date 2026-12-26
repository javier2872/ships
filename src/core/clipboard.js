// Copiar un texto al portapapeles → promesa: true si se ha copiado; false si el móvil no deja
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // sin permiso, o un navegador sin portapapeles: se enseña el texto para copiarlo a mano
  }
}
