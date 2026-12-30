/** Replace control characters (including ANSI escapes) in untrusted text. */
export function sanitize(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f-\u009f]/g, "?");
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Make text safe inside a markdown table cell. */
export function mdCell(s: string): string {
  return sanitize(s).replace(/[|`<>\[\]\\]/g, "\\$&");
}

export function scoreColor(score: number): string {
  if (score >= 90) return "brightgreen";
  if (score >= 80) return "green";
  if (score >= 70) return "yellow";
  if (score >= 60) return "orange";
  return "red";
}
