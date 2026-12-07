export async function selectBySearch(page, label, query) {
  const field = page.getByRole("combobox", { name: label, exact: true });
  await field.fill(query);
  await field.press("Enter");
}
