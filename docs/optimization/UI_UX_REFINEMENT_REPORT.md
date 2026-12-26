# Visual review

## Follow-up visual checks

Retained the original 63 pairs and captured 63 additional pairs comparing the optimized starting build with the candidate. Initial fixed-delay captures included a menu skeleton and incomplete staff loads. Repeated these views after content and fonts settled against identical synthetic orders. The [local review gallery](../../output/playwright/rc-settled.html) shows 63 pairs with matching height and 0.00% changed pixels at the comparison precision (RGB tolerance 12 per channel). The checked-in summary is [visual-comparison.json](visual-comparison.json).

Checked 320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1536 and 1920 px plus landscape 844 × 390. Customer checks covered horizontal overflow, missing images, text clipping, controls, cart, checkout and navigation. Full-page pairs cover 360, 390, 768 and 1440, including staff pages. No real mobile keyboard or device was available. The later WebKit trigger correction sets focus on activation before the native modal opens. The later offline alert only affects the disconnected state. Neither changes these resting layouts.

## Previous optimization record

[Compare all 63 paired screenshots](../../output/playwright/compare.html) or open the [before](../../output/playwright/before/) and [after](../../output/playwright/after/) folders. The comparison viewer uses relative paths and runs locally. Use the dropdown to change pages. Select a picture for full resolution.

| State | Before | After |
|---|---|---|
| Mobile home, 390 | [Original](../../output/playwright/before/390-home.png) | [Final](../../output/playwright/after/390-home.png) |
| Desktop home, 1440 | [Original](../../output/playwright/before/1440-home.png) | [Final](../../output/playwright/after/1440-home.png) |
| Mobile options, 390 | [Original](../../output/playwright/before/390-custom.png) | [Final](../../output/playwright/after/390-custom.png) |
| Tablet menu, 768 | [Original](../../output/playwright/before/768-menu.png) | [Final](../../output/playwright/after/768-menu.png) |
| Cart, 360 | [Original](../../output/playwright/before/360-cart.png) | [Final](../../output/playwright/after/360-cart.png) |
| Checkout, 1440 | [Original](../../output/playwright/before/1440-checkout.png) | [Final](../../output/playwright/after/1440-checkout.png) |
| Staff, 390 | [Original](../../output/playwright/stable-base/390-admin-dashboard.png) | [Final](../../output/playwright/stable-final/390-admin-dashboard.png) |

## Intentional changes

| Classification | Area | Reason |
|---|---|---|
| Performance | Hero | Removed four staggered entrance effects. The headline, description, actions and benefits appear together. The same image loads early at an appropriate width. |
| Responsive | Location line | Grouped the place name and hours to avoid isolated fragments. Narrow phones put hours on the next line. |
| Refinement | Home and menu | Kept the headline, offer terms and all commercial facts. Shortened repeated directions, described separate cups for colleagues, clarified the static customization preview and removed an unsupported claim about remembered choices. |
| Accessibility | Labels, links, forms, captions and footer | Strengthened text against cream and maroon using the existing colors. Preserved the poster face, body face, size hierarchy, tokens and section order. |
| Refinement | Buttons, cards and drawer | Shorter transitions, consistent tap handling and immediate feedback. Existing radii, grouping, icon family and hover language remain. |
| Responsive | Menu and cart | Gave small choice labels room, allowed unavailable text and long names to wrap, tightened the quantity and remove row. The chat shortcut yields while menu controls intersect it. Cart notices clear the shortcut and safe area. |
| Accessibility | Menu tabs and drawer | Linked tabs to the active panel, added arrow, Home and End keys, restored focus after Escape and provided clearance for fixed controls. |
| Accessibility | WhatsApp order dialog | Native modal focus containment, initial and first-invalid field focus, Escape, background scroll lock, safe-area spacing and focus return. No automatic WhatsApp send. |
| Accessibility | Staff toolbar | Added accessible names for icon-only sound, view and logout actions, with tighter phone spacing. No change to staff workflow. |
| Performance | Delivery, menu and cart imagery | Responsive AVIF copies preserve the JPEG source, positioning and framing. Custom and remote URLs retain their original path. |
| Accessibility | Checkout and lazy pages | Compact loading status while routes resolve. Submission waits for live menu and settings checks. |

The Contact team-order link now uses the same prefilled greeting as the other general WhatsApp links, retaining the number and editable handoff. The cart is eager after testing uncovered a delay between navigation and cart lines. These two nonvisual changes and the final keyboard wrap do not change the captured page layout.

## Verification boundaries

The capture script uses 360, 390, 768 and 1440 px widths, a common emulator catalog and the same cart selections. It includes full home sections, drawer where present, menu and custom options, cart, checkout, contact, tracking, reset, unknown route, staff login and five authorized staff screens. [Pixel comparison](../../output/playwright/comparison.json) measures the percentage of overlapping pixels differing by more than 12 levels in any RGB channel and records page heights. Text reflow moves content below it. AVIF changes individual pixels. The first captures included different order counts. The rebuilt baseline did not show the optional notifications prompt, so the aligned comparison dismisses it where present. Original captures retain the prompt. The viewer and pixel comparison use the aligned retakes for authenticated screens. Additional [baseline staff](../../output/playwright/stable-base/) and [final staff](../../output/playwright/stable-final/) sets use the same synthetic orders and product data across all four widths. The [confirmation capture](../../output/playwright/after/confirmation.png) is final only. Screenshot comparison does not establish identical production data, every order state, physical keyboard behavior or full WCAG conformance.
