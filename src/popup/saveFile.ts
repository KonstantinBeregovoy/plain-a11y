/** How long the file stays in memory after the click, so a slow “Save as” dialog still gets it. */
const KEEP_MS = 60_000;

/**
 * Hands a file made in memory to the browser, with a link that has the `download` attribute.
 * Needs no permission. The browser decides where the file goes and whether to ask.
 */
export function saveFile(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  // Some browsers start the download only for a link that is in the document.
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
}
