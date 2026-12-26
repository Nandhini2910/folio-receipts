export async function choose(page, title, value) {
  await page.getByRole("button", { name: title }).click();
  await page
    .locator("dialog[open]")
    .getByRole("button", { name: value, exact: true })
    .click();
}
