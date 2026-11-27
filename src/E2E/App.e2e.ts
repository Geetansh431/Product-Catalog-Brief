import { expect, test } from "@playwright/test";

test("the app loads in the browser", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Product Catalog" })).toBeVisible();
});
