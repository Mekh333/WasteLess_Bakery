# Verification

The local tests use synthetic records. The shared workflow uses the Firebase Authentication and Firestore emulators with a dedicated demo project ID. A live Firebase project was outside the verified environment.

| Case | Expected result | How to reproduce |
| --- | --- | --- |
| Leftover and discard totals | 100 produced, 80 sold and 5 discarded gives 20 leftover, 20% leftover and 5% discard | Enter a valid record and use a single-day product report |
| Invalid counts | Negative or fractional quantities, overselling and excessive discard are rejected | Change the failed field on the record form. Rules tests also exercise cross-field limits. |
| Duplicate and changed entry | One record exists per date and product. Caught conflicts preserve the latest version. | Create a record twice. The second attempt directs the user to the existing record. |
| Weekday calculation | Previous sales of 210, 220, 230 and 220 average 220. A 5% buffer recommends 231. | Run the domain tests. |
| Manual fallback and override | A new product accepts a manual plan. Edited quantities persist. | Use the production planner and edit the selected date and product. |
| Restricted access | Unassigned accounts cannot read data. Only managers can manage membership, products and plans. | Run the rules tests and the two-account browser scenario. |
| Archive and restore | Archived products disappear from active selection while historical records remain accessible. | Archive a catalogue entry and use **Show archived products** to restore it. |
| Exports | A report CSV contains only the chosen range and product. | Export a report and verify its headings and rows. |

Use `npm test`, `npm run test:firebase` and `npm run build` to repeat the checks. Install Chromium for Playwright before running browser tests. Actual staff entry time, adoption, live Firebase configuration and changes in food waste require separate evaluation.

## Recorded results

Results for release 1.0.0 on 8 December 2026, using Node 24, Chromium and the Firebase Local Emulator Suite.

| Command or check | Result |
| --- | --- |
| `npm test` | 9 tests passed |
| `npm run test:firebase` | 5 rules tests and 4 browser workflows passed |
| `npm run build` | Production bundle built |
| Offline HTML | Opened with the network disabled. A newly added product was still present after reloading. |

The shared browser workflow registered two users, granted staff access, saved a staff record, generated and saved a manager override, checked the saved plan as staff, signed back in and confirmed the effect of revoking access.
