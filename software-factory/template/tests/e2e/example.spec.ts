import { expect, test } from "./app.ts";

test("[EX.1] add an example and see it in the list", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Name").fill("First");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("listitem")).toHaveText(["First"]);
});
