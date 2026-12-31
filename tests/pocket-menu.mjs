// The Close icon also dispatches "resume". Exercise the labeled button in
// both the pre-deploy browser checks and the live multiplayer check.
export async function resumeMatch(page, touch = true) {
  const panel = page.locator('#panel');
  const resume = panel.getByRole('button', { name: 'Resume', exact: true });
  if (touch) await resume.tap();
  else await resume.click();
  await panel.waitFor({ state: 'hidden' });
  await page.locator('#battle').waitFor({ state: 'visible' });
}
