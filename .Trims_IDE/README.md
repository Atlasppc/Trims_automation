# Automatic trim achievement • website core

This is a Python module for the website. No form, manually maintained check register or database is needed to produce a result. The IDE kit includes private samples under private/. Keep that folder out of source control.

## Use with a website

Install requirements.txt under Python 3.10+ and place the three Python modules together on the Python import path. Run python -m unittest from the extracted directory.

```python
from refresh import automatic
from trims import view

# Each argument accepts original Excel bytes or a local path.
result = automatic(meeting_xlsx, article_bom_xlsb, trims_master_xlsb, factory_plan_xlsb)
line_table = list(view(result, "departments", week=0))
individual_items = list(view(result, "matrix", week=0))
pending = list(view(result, "pending", week=0))
follow_up = list(view(result, "follow_up", week=0, location="HO"))
forecast = list(view(result, "departments", week=1))
```

The default date is today in India. To reproduce the sample pass as_of="2026-12-23". Week 0 is Monday through Saturday. forecast_weeks defaults to 1 and reports dated schedules only. No projections are invented.

For an upload or cloud file update, the host supplies all four Excel files and runs automatic again. The module does not sign in or schedule web jobs. For Google Drive and OneDrive, download the private Excel originals through your backend. Re-run after a source version changes and at local midnight. To avoid reparsing unchanged workbooks, cache the output of trims.ingest in memory keyed on all four source versions and call trims.report(snapshot) when the date changes. Use a background worker with file size and resource limits. Publish complete JSON only after successful processing. Keep previous results marked stale on failure. Excel formulas must have saved values. The adapter expects the original sheet names and column layout. Escape workbook text when displaying it.

## Run directly on an existing folder
```
python refresh.py "C:\Trims" --out "C:\Reports\Weekly.zip"
```
The script reads OVER ALL MEETING FILE.xlsx, BOM WITH ARTICLE WISE DETAILS NEW1.xlsb, Trims File Master1.xlsb and OVER ALL FACTORY PLAN.xlsb in the supplied folder. A locally synced folder works as long as the files are fully available. The script replaces the specified results ZIP only. It is a single refresh, suitable for calling from an existing job. Optional arguments include --date 2026-12-23 and --weeks 1.

## Display rules

- Group by location and line, then display each plan date, buyer and order separately. Use the locations list for tabs or dropdowns. Show factory_result and decision side by side. Show exceptions as badges and follow_up as the suggested contact and question. Detailed rows include matrix, articles, master_refs, history and source_row.
- R means sewing and packing both reported achieved. SWR is partial with sewing achieved and packing missing. NR means neither achieved. NA means not applicable. An empty or invalid code is unknown. Only reported_gaps identifies a gap declared on that line. The order-wide pending view additionally includes open order indications.
- decision uses the line declaration, with review for missing codes, or when R lacks a running identity, has unresolved combined orders, or has a conflicting open order or status. Partial and NR remain visible even when a different source disagrees. An order-level exception can concern another article. Review is a system classification, never a requirement to enter data. Refreshing the source automatically recalculates it. No name is invented when the assignee is unavailable.
- stages[stage].reported is the plan declaration. stages[stage].order_indicator is the Trims Master signal. stages[stage].line is the separate physical quantity check. quantity_ready is null when not demonstrated. WH fabric is not evidence of cutting trim receipt. No sewing or packing code, achieved SKU count, purchase order or supplier dispatch proves issued quantity. The legacy optional checks interface remains available for machine-generated issue records. It is not used by automatic().
- A matrix item marked Yes is a required order candidate. item_result uses the item's receipt date or explicit status. Unknown is not a shortage. Receipt at order level does not prove issue at line. Only explicit structured pending evidence produces a named item. Narrative comments are retained as context. Exact article matches use buyer, order, design number and name, product, size, colour and PO quantity.
- Order SKU totals apply to the current Master only. The archive has inconsistent headers, so archived SKU counts are excluded. A full SKU tally cannot override a pending carton, stiffener or pallet. A pending approval in Held By suggests merchandising. A purchase hold or supply gap suggests purchase. A missing line receipt after a completed record suggests stores. These are routing suggestions, not blame.
- pp_age measures calendar days from PP meeting to report date. commit_lead measures PP to commitment. overdue_days measures days since the order commitment only for reported line gaps or a quantity shortage. order_overdue_days is separate. Both are follow-up clocks, not proof of a supplier delay. Missing or conflicting due dates produce null. commit_after_plan_days highlights future supply risk before anything becomes overdue.
- po_qty and wh_qty are non-additive running order totals from Meeting R and BT. product_po_qty and product_wh_qty restrict totals to an exact product. Repeated article keys or missing values suppress unsafe totals. Do not add quantities across dates or lines. Keep source_qty, explicit plan_qty and target distinct. Combined order strings are not split without an allocation.
- A4 NEW and A5 -NEW take precedence per location on dates when populated. Older sheets fill other dates. Excluded plans remain in alternate_plans. This is a default assumption, not a verified publication rule. The report function accepts an active sheet override. A shifted Kiabi row is realigned by one column only when exactly one neighbouring buyer and order pair matches the running Meeting index, a recognised trim code and a numeric quantity. The row is flagged and its uncertain target suppressed.
- CSV files are convenience views. dashboard.json contains full precision, source references and alternate rows. A repeated order in multiple plans represents multiple plan entries, not distinct orders. Keep all generated outputs private.
