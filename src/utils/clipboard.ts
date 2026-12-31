/**
 * Copy text to the clipboard.
 *
 * The synchronous `execCommand("copy")` path is tried first: it runs inside the
 * original click gesture and cannot be blocked by a clipboard permission
 * prompt. If that is unsupported, the async Clipboard API is used instead.
 * Resolves true when the text was handed to the clipboard.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    area.remove();
    if (ok) return true;
  } catch {
    // fall through to the async API
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
