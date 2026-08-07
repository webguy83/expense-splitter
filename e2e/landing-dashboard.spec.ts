import { test, expect } from '@playwright/test';

test.describe('Expense Splitter E2E smoke test', () => {
  test.beforeEach(async ({ page }) => {
    // Clear localStorage to start with a fresh slate
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('should go through the guest flow, create a group, and log an expense', async ({ page }) => {
    // 1. Visit Landing Page
    await page.goto('/');
    await expect(page).toHaveTitle(/Expense Splitter/i);

    // 2. Click "Try as Guest" to authenticate locally
    const guestBtn = page.getByRole('button', { name: /try as guest/i });
    await expect(guestBtn).toBeVisible();
    await guestBtn.click();

    // 3. Verify redirection to Dashboard
    await page.waitForURL('**/dashboard');
    await expect(page.getByText(/guest user/i)).toBeVisible();

    // 4. Create a new group
    // Click create group button
    const createGroupBtn = page.getByTitle(/create new group/i).first();
    await expect(createGroupBtn).toBeVisible();
    await createGroupBtn.click();

    // Fill form details
    const groupNameInput = page.getByPlaceholder(/Kyoto Trip 2026/i);
    await groupNameInput.fill('Kyoto Trip');
    await page.getByPlaceholder(/Roommates utility splits/i).fill('Testing travel splits');
    
    // Select default currency
    await page.locator('#group-currency-select').selectOption('JPY');

    // Submit group creation
    await page.getByRole('button', { name: 'Create Group', exact: true }).click();

    // Verify group created
    await expect(page.getByText('Kyoto Trip').first()).toBeVisible();
    await expect(page.getByText('Testing travel splits').first()).toBeVisible();

    // 5. Add a member to the group
    await page.getByRole('button', { name: /\+ Add Member/i }).click();
    await page.getByPlaceholder(/Sam Rivera/i).fill('Dev Okafor');
    await page.getByPlaceholder(/sam@example.com/i).fill('dev@example.com');
    await page.getByRole('button', { name: 'Add Member', exact: true }).click();

    // Verify member added (check initials D or avatar color indicator)
    await expect(page.locator('app-balance-sheet').getByText('Dev Okafor')).toBeVisible();

    // 6. Log an expense
    await page.getByRole('button', { name: /\+ Log Expense/i }).click();
    
    // Fill details
    await page.getByPlaceholder(/Kyoto ryokan/i).fill('Sushi Banquet');
    await page.getByPlaceholder(/0.00/i).fill('15000'); // 15,000 JPY
    
    // Click Add Expense
    await page.getByRole('button', { name: /Add Expense/i }).click();

    // Verify expense logged in timeline and balances updated
    await expect(page.getByText('Sushi Banquet').first()).toBeVisible();

    // Verify balances calculated:
    // With 2 members (Guest User + Dev Okafor), 15000 split equally is 7500 JPY each.
    // Payer (Guest User) paid 15000, owes 7500 -> Net balance is +7500 JPY.
    // Dev Okafor paid 0, owes 7500 -> Net balance is -7500 JPY.
    // Check for "7,500" amount or formatted currency output.
    await expect(page.getByText('7,500').first()).toBeVisible();
  });
});
