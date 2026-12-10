# Shop tools and prompts

The shop data is synthetic. The demo uses October and November 2026 for reports and an example date of 8 December 2026 for conversational context. Amounts are in Kenyan shillings.

| Ask the assistant                                               | Tools it can use                      |
| --------------------------------------------------------------- | ------------------------------------- |
| “Show November revenue and gross profit by day.”                | `sales_trend`                         |
| “Compare October and November sales and gross profit.”          | `compare_sales`                       |
| “Which products brought in the most revenue in November?”       | `top_products`                        |
| “What is the price, margin, and available stock for 2 kg rice?” | `find_products`                       |
| “Where did the shop’s money go in November?”                    | `monthly_expenses`, `expense_details` |
| “Which November categories went over budget?”                   | `budget_comparison`                   |
| “Which supplier invoices are still unpaid?”                     | `invoices_due`                        |
| “What needs replenishing? Compare offers for rice.”             | `low_stock`, `supplier_offers`        |
| “Find the purchase orders for RICE-2KG.”                        | `purchase_orders`                     |
| “Find the Community kitchen’s orders.”                          | `customer_orders`, `customers`        |
| “Use SQL to count November expense entries by category.”        | `query_shop`                          |

## Changes you can approve

Use **Approve**, **Reject**, or **Request changes** on the proposal. A revision has its own approval. Inspect the receipt after an approved action.

| Example prompt                                                   | Result after approval                                                   |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| “Save a November spending report called November close.”         | Saves the notes and calculated expense breakdown.                       |
| “Open a review task for expense EXP-NOV-1.”                      | Opens an internal task linked to the expense.                           |
| “Create a purchase order for 24 bags of RICE-2KG from SUP-EAST.” | Saves an internal purchase order.                                       |
| “Receive purchase order PO-…”                                    | Marks that order received and increases stock.                          |
| “Change the price of RICE-2KG to KSh 420.”                       | Updates the price after checking that the reviewed price still matches. |
| “Reserve 3 bags of RICE-2KG for CUST-001.”                       | Creates a customer order and reserves stock.                            |
| “Cancel order SO-…”                                              | Cancels the reservation and releases the stock.                         |

Use the exact order number from the receipt when receiving or cancelling. Writes stay inside the local demo database.

## SQL views

- `reporting.expenses` has dates, categories, descriptions, and amounts.
- `reporting.sales` has dates, product IDs and names, quantities, revenue, and gross profit.
- `reporting.stock` has product IDs, prices, on-hand and reserved quantities, availability, and reorder thresholds.

The SQL tool accepts one limited SELECT against one view, with basic comparisons, grouping, sorting, and five aggregate functions. The inspector shows the query and its capped result.

## Catalog and form tools

`shop-json-render` and `shop-a2ui` also expose `get_ui_catalog` (index or selected Zod schemas) and `render_ui` (validate and save the composition). Ask for bar, line, area, pie, doughnut or scatter charts. Line/area data is sorted chronologically; scatter needs numeric x values; part-to-whole charts require a single nonnegative series.

Try “Include a month filter form” or “Create a rice purchase form with quantity initially 24.” Read forms invoke named shop tools. Write forms create a proposal and pause for approval. Record selectors must use tool-returned IDs, and editable fields cannot replace fixed action parameters. Browser values are revalidated on the server.
