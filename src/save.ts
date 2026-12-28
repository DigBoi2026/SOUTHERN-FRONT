/** Hands the player a file. A hosted page blocks ordinary downloads and has its own way to do it; everywhere else a link does the job. */
export async function saveFile(name: string, data: Blob): Promise<void> {
  const C = (window as unknown as { claude?: { use?(n: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> } }).claude, d = C?.use ? await C.use('downloads').catch(() => null) : null;
  if (d) { await d.save({ filename: name, data }); return; }
  const u = URL.createObjectURL(data), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
