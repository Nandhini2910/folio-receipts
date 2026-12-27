# Folio • Interface and interaction reference

## Public beta · 1.4

Sign-in offers Create an account with a password confirmation field and a privacy notice. Existing users keep their credentials. Distinguish erasing a ledger from deleting the entire account. Explain data loss, recheck the password and require confirmation.

## Hosted access

Show username and password at sign-in and a secondary first-time action to reveal the invitation field. Explain the absence of email reset before activation. Hide database configuration in preconfigured builds.

## Cloud edition

After Android unlock, show sign-in with the destination and connection requirements. Cloud storage is labeled on the dashboard and settings. Keep photo loading cancellable and distinguish a failed or uncertain save from success. Offer refresh, sign-out and clearly scoped cloud erase separately. Migration is explicit through backup and restore.
Version 1.0 | Companion to SPEC.md | Light theme

## Art direction
A pocket ledger with the tactile detail of a printed receipt. Use an ink wordmark beside a violet perforated slip, generous white space and one bold violet spending panel. A tilted illustrated till slip with a mint check, stars and translucent orbital lines anchors the right side. Keep real amounts in live text. The design should feel personal without making an overrun feel like a game.

|Role|Token or rule|
|---|---|
|Canvas and surface|#F7F8FC and white. Ink #18192E, supporting text #626478. Borders #E6E7F0.|
|Primary|#603BE2, hero gradient deep violet to luminous purple. White text. Mint #68F2C1 highlights progress.|
|Categories|Groceries mint, Dining peach, Transport blue, Shopping lilac, Bills gold, Health rose, Travel cyan, Other gray. Use matching outlined glyphs and visible labels.|
|Typography|Bundled Manrope variable with system fallback. 800 for wordmark, amounts and headings. 700 for labels. 500–600 for supporting copy. Tabular figures. 14–16 px body, 20–26 px sections, responsive 32–44 px hero.|
|Geometry|4 px grid. 20 px phone gutters, 16 px vertical rhythm, 24 px panel radius, 14 px input radius. Minimal shadow. Lucide stroke icons. Aim for 48 px controls.|
|Layout|Single column on phone. Center a bounded workspace on desktop with summary and details side by side. Fixed floating bottom dock respects safe areas. Add scroll clearance for last row.|

## Screen map and content order
- **Home** — brand, currency and settings. Month navigator. Violet net spend card with budget action, progress and remaining or over. Spending by category uses a segmented strip and legended amounts. Recent receipts link to full history. First use presents a specific invitation to scan, with an empty balance and no fake activity.
- **Receipts** — month navigator, keyword search and category filter, matching rows. Each row has a colored merchant category tile, merchant, date and category, signed amount and disclosure. No matches offers recovery by clearing filters. Selecting a row opens its editable detail.
- **Scan** — elevated violet scan glyph centered between two pairs of dock destinations. Present camera first, library and manual alternatives, and a short privacy note. Progress announces local recognition. Cancel returns to the underlying screen. Failed decode offers retry. No result is silently accepted.
- **Review / edit** — full-height scrolling dialog on phone, bounded dialog on desktop. Title and close, photo with larger inspection view, recognition caution and expandable text, transaction type, amount and currency, merchant, date, category and notes. Primary save at end. Destructive action separated. Duplicate prompt must allow cancellation. After saving reveal the destination period.
- **Insights** — summary totals, comparison to preceding calendar month, category breakdown and budget access. Retain negative figures. Pair all colors with words and numbers.
- **Budget** — monthly limit editor and remaining amount. Save or remove only for displayed currency and month. Distinguish no limit from a fully used limit.
- **Settings** — currency selector, CSV and complete backup actions, restore, data handling explanation and separate erase action. Explicitly say that restore replaces local data.

## Behavior and accessibility
Use native buttons, field labels and dialog semantics. Keep focus inside modal and return it on dismissal. Escape invokes same policy as close. Mark active destination programmatically. Logical focus order follows reading order. Use visible keyboard outlines and live feedback. Status must use words as well as color. Never truncate financial amounts. Long merchant names can ellipsize in lists with full text in detail. Prefer immediate state changes over decorative motion. Provide a way to cancel every pending scan. Avoid OS permission prompts on launch.

### Visual acceptance
At 390×844, brand, month, balance, first action and dock should fit without scrolling. At 320 px wide prevent horizontal page scroll. At tablet width avoid stretching a transaction line across the entire screen. Inspect empty, populated, refund-heavy, over-limit, error and long-text states. Reference captures use synthetic records only. When changing layout regenerate the visual reference after comparing live values to the examples in SPEC.md.

## 1.1 product review and access

Android starts with a private unlock action. Review places grouped product lines just below the total, with category tiles, subtotals, edit and remove actions, followed by a reconciliation notice. Price edits remain provisional until Apply and Save. Category and currency buttons open a rounded choice sheet with a selected check, title and dismiss button. Insights separates the dated forecast and its data window from actual monthly totals.

## 1.2 forecast and planning

The [forecast example](reference/forecast.png) shows a synthetic mixed-model month. The lead amount is the sum of category estimates. A mint row shows the expected range when enough observations exist. Trend words, method labels and numbers carry meaning independently of colour. Expand the method disclosure to see limitations. The month shown above each forecast or budget projection identifies its time frame independently of the historical ledger selector. Savings buttons show the current choice and announce the revised amount.
