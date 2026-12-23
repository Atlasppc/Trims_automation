# ATLAS PPC | Automatic trims dashboard
## A–Z implementation guide for your IDE

**Goal** — Turn the four existing workbooks into a line-by-line weekly dashboard and forecast. Staff keep updating the existing sources. The dashboard computes status without a second entry screen.

**First run on Windows** — Extract `Trims_IDE_Complete.zip` to a private folder. Open its `Trims_IDE` folder in your IDE. With Python 3.12 installed, run `Setup.cmd` once and then `Verify.cmd`. Look for **17 tests passed** and **9 report files match**. Open `private/output/Verified_2026-12-23.zip` and start with `Line_gaps.csv`.

**If you use an IDE coding assistant**, verify the kit first, then copy the prompt in section Y. Your website can use the engine directly without running the folder watcher.

> **Private production information.** This kit includes your four original workbooks, company names, order details and staff comments. Keep the full kit outside your repository and web root. Copy only the code you need into a development repository. Never upload the kit to a public repository or public web folder.

| What you want to do | Sections |
|---|---|
| Set up the project and repeat the verified example | A–F |
| Run on live files with no repeated typing | G–J |
| Understand the source mappings and decisions | K–P |
| Connect your own website and build the table in your sketch | Q–U |
| Test, troubleshoot, hand off and release | V–Z |

## A. Understand the deliverable

The kit contains an executable Python calculation engine, test fixtures, Windows helpers, an optional folder watcher and an example report. It has no web server, user accounts, public URL or cloud credentials. The host application supplies its own frontend, authentication, file access and backend jobs.

There are three separate questions.

1. **What did the line report?** Read `factory_result` and the original `code`.
2. **Do other sources raise a concern?** Read `decision`, `warnings`, `exceptions` and `order_pending`.
3. **Is the required quantity physically available?** Read `quantity_ready`. With the supplied four files this stays unknown. The warehouse fabric field cannot prove trim issuance.

## B. Locate everything

Open the folder containing `run.py`. All relative file paths and commands below start there.

| File or folder | Use |
|---|---|
| `Trims_IDE_Guide.md` | This guide |
| `Setup.cmd`, `Verify.cmd` | Local Windows setup and reproducibility check |
| `run.py` | Verify the example, refresh once or watch a synced folder |
| `refresh.py` | Four-file adapter and ZIP export |
| `trims.py` | Workbook readers, date selection, matches, matrix and views |
| `achievement.py` | Results, exceptions, routing and summary counts |
| `test_core.py`, `test_auto.py`, `test_runner.py` | Fourteen core tests and three IDE helper tests |
| `requirements.txt` | Original dependency ranges for integration |
| `offline.lock`, `wheels/`, `licenses/` | Pinned packages, hashes and license texts for offline installation |
| `.vscode/` | VS Code tasks and debug launches |
| `private/inputs/` | Frozen copies of the four uploaded workbooks. Leave them unchanged for verification. |
| `private/reference/Trims_Auto_Core.zip` | The earlier original core ZIP, preserved unchanged |
| `private/reference/Trims_Auto_Results_2026-12-23.zip` | The earlier original results ZIP, preserved unchanged |
| `private/output/` | Generated report archives, created on demand |
| `README.md` | Short API and field reference |

The engine is already extracted. Do not unzip the reference archives over your project. A virtual environment is created locally and is intentionally excluded from the download.

## C. Prepare Windows and your IDE

Use a writable folder such as `C:\PPC\Trims_IDE`. Avoid running from inside the ZIP. Use Python 3.12 for the tested interpreter version. The core requires Python 3.10 or later. The package includes the three Python dependencies. It does not include the Python interpreter. If necessary, obtain Python from [python.org](https://www.python.org/downloads/windows/).

In PowerShell, open the project folder and check Python.

```powershell
Set-Location -LiteralPath 'C:\PPC\Trims_IDE'
py -3.12 --version
Get-ChildItem -LiteralPath '.\private\inputs'
```

If the launcher is missing but `python --version` shows 3.12, use `python` instead of `py -3.12` in the creation command below. The commands use the environment interpreter directly, so PowerShell script activation is unnecessary.

## D. Install dependencies

**Windows shortcut.** Run `.\Setup.cmd` or double-click it. It creates `.venv`, installs packages from the bundled wheels and runs the test suite. A successful run ends with `OK`.

**Equivalent PowerShell commands** for a transparent first setup are below. Use either approach.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --no-index --find-links wheels --require-hashes -r offline.lock
.\.venv\Scripts\python.exe -m unittest -v
```

**Linux or macOS terminal**

```bash
python3 -m venv .venv
./.venv/bin/python -m pip install --no-index --find-links wheels --require-hashes -r offline.lock
./.venv/bin/python -m unittest -v
./.venv/bin/python run.py verify
```

The verified dependencies are openpyxl 3.1.5, pyxlsb 1.0.10 and et_xmlfile 2.0.0. Use a new environment for this project. The test messages about reading files and watching a temporary folder are expected. The watcher test simulates changes and exits.

## E. Configure the IDE

**VS Code or a compatible editor.** Open the extracted folder. Select the interpreter at `.venv\Scripts\python.exe` on Windows or `.venv/bin/python` on Linux. Under Run Task, choose **Trims • Unit tests** or **Trims • Verify four workbooks**. With Python debugging available, the supplied launch configurations run the sample or ask for the live folder. You can always use the terminal instead.

**PyCharm or another IDE.** Use the same interpreter, set the working directory to the folder containing `run.py`, choose `run.py` as the script and set parameters to `verify`. Create a second configuration for `once --folder "C:\PPC\Live"` when ready. Avoid starting a persistent watcher inside every web worker.

## F. Verify the real four-workbook example

Run `.\Verify.cmd`, or run the following in PowerShell.

```powershell
.\.venv\Scripts\python.exe run.py verify
```

This uses the fixed report date **23 December 2026**, so it works even after the current week changes. Allow the workbook reads to finish. The runner compares parsed JSON and the other extracted files against the original archive. ZIP timestamps do not affect the comparison.

```text
PASS: 9 report files match the bundled reference.
Week 0: 456 plans, 240 reported gaps.
Week 1: 329 plans, 207 reported gaps.
```

The verified archive is `private/output/Verified_2026-12-23.zip`. If verification fails, keep the original reference in place and follow section W. Do not replace the expected output with a newly generated file simply to make verification pass.

## G. Prepare the live folder once

Choose a separate folder that your existing team updates. For example, use `C:\PPC\Live` or an organisation-approved synced folder. The folder adapter expects exactly these names directly inside that folder.

| Source file | Sheets and data |
|---|---|
| `OVER ALL MEETING FILE.xlsx` | Sheet1, RUNNING articles, PP meeting dates, buyer, order, quantities and locations |
| `BOM WITH ARTICLE WISE DETAILS NEW1.xlsb` | BOM, required trims and item milestones |
| `Trims File Master1.xlsb` | Master and completed2, order review, commitments, purchaser and remarks |
| `OVER ALL FACTORY PLAN.xlsb` | Production dates, locations, line blocks, order, trim codes and planning measures |

The upload adapter can accept other filenames because it receives the four roles explicitly. For a folder, keep the names above or adapt the name lists in both `run.py` and `refresh.py` together. The kit does not guess roles from the newest file. Save recalculated Excel workbooks before syncing. The readers use saved cell values and do not run Excel macros or recalculate formulas.

## H. Refresh once

```powershell
.\.venv\Scripts\python.exe run.py once --folder 'C:\PPC\Live'
```

The default report date is today in India. The result is `private/output/Latest.zip`. A successful refresh replaces that archive. It never edits the source workbooks. To reproduce a past date or extend the forecast, specify both options explicitly.

```powershell
.\.venv\Scripts\python.exe run.py once --folder '.\private\inputs' --date 2026-12-23 --weeks 1
```

This example also replaces `Latest.zip`. Run it before using the live folder or use `verify` to keep your live output separate. A backdated run uses the contents of the supplied workbooks. It cannot reconstruct a previous file version.

## I. Refresh automatically from OneDrive or Google Drive

Sync the authorised folder to the machine running Python and make the four files locally readable. Use the actual local folder path, including spaces. Do not paste a cloud sharing URL into `--folder`.

```powershell
$source = 'C:\PPC\Live'
.\.venv\Scripts\python.exe run.py watch --folder $source --seconds 60 --weeks 1
```

The watcher refreshes at startup, checks file sizes and modification times between runs and refreshes when a file changes, the India date rolls over or the output is removed. It waits three seconds for stability, checks for changes during reading and retries failed refreshes. A failed refresh leaves the previous archive in place. Check its `as_of` date and the last successful run before using it. A sync client may deliver different files at different times, so this alone cannot certify that all four belong to the same business revision.

Keep the process running. **Ctrl+C** stops it. Running this command does not create a service or scheduled task. If your backend already handles refreshes, use section Q instead. Run only one writer per output folder. Never use a public URL for these workbooks.

## J. Read the results

| Member of the results ZIP | When to open it |
|---|---|
| `Line_gaps.csv` | First daily check. Current-week NR rows followed by SWR rows. |
| `This_week.csv` | Every selected current-week plan row, including unknowns and exceptions |
| `Forecast.csv` | Next scheduled week or weeks, including plans that already show gaps |
| `summary.json` | Week-level counts by code, decision and stage |
| `dashboard.json` | Full dataset, including current and forecast rows, evidence, alternatives and traceability |
| `departments.json` | Current-week stage view |
| `matrix.json` | Current-week order BOM candidates grouped by trim |
| `pending.json` | Wider queue including order-level open items and awaiting-line evidence |
| `Read_me.txt` | Short field notes for a recipient |

When opening a CSV in Excel, import buyer and order as text to protect leading zeros and long IDs. CSV is for review. Use JSON for application logic. An empty CSV can mean that no rows met the filter.

## K. Reconcile the example before coding the UI

The report week is Monday 21 through Saturday 26 December. Week 1 is Monday 28 December through Saturday 2 January 2027. Sunday is excluded from plan rows. Ageing uses calendar days.

| Factory declaration | Current week | Forecast |
|---|---:|---:|
| R — sewing and packing reported received | 133 | 66 |
| SWR — sewing received, packing missing | 233 | 140 |
| NR — neither received | 7 | 67 |
| NA — excluded from applicable counts | 2 | 9 |
| Missing or unusable code | 81 | 47 |
| **Total plan entries** | **456** | **329** |
| **Entries reporting a gap, SWR + NR** | **240** | **207** |

Of 133 current-week R entries, 16 retain the achieved decision and 117 move to review. Together with 81 unknown codes this gives 198 review entries. Review does not mean a confirmed shortage. These counts are dated plan entries. An order can appear on more than one line or date.

## L. Match orders and quantities safely

- The factory plan anchors each displayed row. The meeting index contains RUNNING rows only. Unmatched plan records remain visible with warnings.
- Match buyer and order after normalising whitespace, case and numeric IDs. For exact BOM matches add design number, design name, product, size, colour and PO quantity. Missing or ambiguous article matches remain flagged.
- `po_qty` and `wh_qty` are non-additive order totals. The Meeting fields are R, PO QTY, and BT, WH QTY. WH is warehouse-to-cutting fabric. It does not represent zipper, label or carton issue. `product_po_qty` and `product_wh_qty` use an exact product match.
- Keep `source_qty`, `target` and `plan_qty` separate. A target is a capacity figure. A missing explicit daily plan must not be silently replaced by capacity. A combined PO remains one plan. Never allocate its entire quantity to every order.
- A4 NEW and A5 -NEW take priority on dates with populated entries at that location. Older plans remain in `alternate_plans`. This is an assumption. The sample removes 41 overlapping current-week rows from the raw 497. For an approved permanent sheet selection, call `report(snapshot, active={"A4": "A4 NEW", "A5": "A5 -NEW"})`. A fixed choice disables that location's fallback.
- A shifted Kiabi block is realigned only when there is one qualifying neighbouring buyer/order match. Check `aligned_offset`, `source_row` and the warning. The uncertain target is suppressed.

## M. Decode achievement without duplicate entry

| Code | Sewing | Packing | Initial result |
|---|---|---|---|
| R | Achieved | Achieved | `achieved` |
| SWR | Achieved | Not achieved | `partial` |
| NR | Not achieved | Not achieved | `not_achieved` |
| NA | Not applicable | Not applicable | `not_applicable` |
| Blank or invalid | Unknown | Unknown | `unknown` and review |

Display the original code, factory result and screened decision separately. An R line with an open order, unresolved order split or certain source conflicts becomes review. SWR and NR stay visible when the Master disagrees. The engine retains conflict reasons. An order-wide comment may concern another article. Do not infer a specific missing trim solely from the department code.

A Yes in the BOM establishes that an item is required. Its explicit receipt or status drives `item_result`. A purchase date, full SKU tally or dispatch remark does not prove delivery. All 17,715 required BOM entries in this snapshot lacked individual receipt dates. The core does not assume a default cutting classification from sewing and packing.

## N. Interpret dates and escalation

| Field | Meaning |
|---|---|
| `pp_age` | Report date minus the unique PP meeting date |
| `commit_lead` | Unique commitment date minus the unique PP meeting date |
| `overdue_days` | Days past a valid commitment for reported line gaps or an evidenced quantity shortage, floored at zero |
| `order_overdue_days` | Same clock for an open order, separately scoped |
| `commit_after_plan_days` | Positive days when the order promise falls after a relevant production plan |
| `days_to_plan` | Signed days until the production date |

Unresolved or missing dates can produce null. Display an em dash and a reason. A 0 means a valid calculation with no elapsed overdue days. Never convert null to 0. Do not present an order commitment clock as proven supplier delay.

**Traceable example.** Filter TSCO, Line S, buyer 39, order 12063, plan date 26 December 2026. The plan has NR, the Master row is 243 and the plan row is 12. The PP meeting was 27 October and commitment was 30 November. On 23 December the PP age is 57 days, lead is 34 days and the follow-up clock is 23 days. Both stages are reported missing. Purchase is the suggested contact.

## O. Route follow-ups

Use `follow_up.department`, `person`, `reason` and `question`. Show the associated purchaser, merchandiser and store name from `people` when available. Routing suggests who can answer a question. It does not assign fault.

| Evidence | Suggested contact |
|---|---|
| Unresolved identity, split, invalid code or plan discrepancy | PPC |
| Approval or merchandising hold | Merchandising |
| Pending supply, PO or transit | Purchase |
| Completed supply with a missing factory issue, or recorded quantity gap | Stores |

A blank person stays unassigned. The app can supply an existing directory keyed by location or by location and line via the optional `stores` mapping. The engine generates questions only. It does not send email or WhatsApp messages.

## P. Preserve the physical-quantity boundary

The four files alone support reported trim status. They do not demonstrate that enough trim units were issued or reserved per line. Show `quantity_ready: null` as **quantity unverified**. Leave cutting trim status unknown unless independent evidence is available.

If an ERP or stores feed becomes available, derive the optional `checks` mapping in code. Use the plan ID and revision from the first report. A record requires stage, article, trim, unit, required, issued, reserved, received, confirmed_by, confirmed_on and a unique reference. The optional due field is the line due date. Pass the result to `report(snapshot, checks=checks)`. See `test_core.py` for the exact nested shape. Only mark a stage complete when the source covers every mandatory trim.

Coverage shortage equals `max(0, required - issued - outstanding_reserved)`. Physical line balance equals `max(0, required - received)`. Issued already includes physically received quantities. Avoid reserving the same units for two plans. Never populate an unknown quantity from PO or WH just to get a green result.

## Q. Connect the website backend

Use the four core modules together in a private Python worker directory on the server. Keep `achievement.py`, `trims.py`, `refresh.py` and imported project modules together. The included runner is the fourth file for folder use. The imports are flat, so set that directory on the Python import path or convert the imports together when creating a package. If your main application is Node.js, PHP or another language, keep this Python process behind the backend and consume its JSON.

The application can use the following function directly. Each argument is raw file bytes or a local path. Preserve the argument order.

```python
from refresh import automatic
from trims import view

def calculate_dashboard(meeting, bom, master, plan, as_of=None):
    data = automatic(meeting, bom, master, plan, as_of=as_of, forecast_weeks=1)
    return data

def table_rows(data, mode="departments", week=0, location=None, line=None):
    return list(view(data, mode=mode, week=week, location=location, line=line))
```

For a quick check inside the root folder, run this short snippet with the selected interpreter.

```python
from refresh import from_folder
from trims import view

data = from_folder("private/inputs", "2026-12-23", 1)
print(data["summary"][0]["factory"])
rows = list(view(data, "departments", week=0, location="HO", line="LINE A"))
print([(r["date"], r["order"], r["decision"]) for r in rows])
```

Do not parse Excel on every page request. Cache the parsed snapshot by all four revision IDs. Recompute `report(snapshot)` when the India date rolls over, and rebuild the snapshot if any input changes. Store a validated version in private storage and serve the last successfully published result.

## R. Choose a source adapter

| Mode | Host application work | Input to the engine |
|---|---|---|
| Upload | Receive four named upload slots. Validate user access, allowed types, size and role. Keep original binary bytes. | Call `automatic` with the four byte arrays |
| Locally synced folder | Use section I or call `from_folder` from a job on the same machine | Local folder containing the original filenames |
| Hosted Google Drive | Use an authorised read-only connection. Store four file IDs and revisions. Download original Excel files when changed. | Four original byte arrays, not HTML sharing pages |
| Hosted OneDrive | Use an authorised connection and stable drive/item IDs. Compare provider revisions and fetch changed content. | Same order of four byte arrays |

The two hosted adapters are integration instructions for your backend. They are not preconfigured in this kit. Keep service credentials in server-side secret storage. Prefer private connections over publicly accessible share links. Do not convert XLSB to CSV or Google Sheets as an intermediate step.

For a hosted refresh, capture the four source versions before downloading and compare again afterward. If a version moved, discard the mixed result and retry. Process only a stable set. If extraction fails or the expected layout changes, keep the last good version, mark it stale and display the time of the last successful refresh.

## S. Define the website interface

These are suggested routes for your existing backend. No HTTP listener is started by the kit.

| Route | Return or action |
|---|---|
| `POST /api/trims/refresh` | Start one authorised background job and return a job ID |
| `GET /api/trims/status` | Source version, last successful refresh, loading or stale state, report date |
| `GET /api/trims/summary?week=0` | Selected entry from `data["summary"]` plus date range and locations |
| `GET /api/trims/rows?week=0&mode=departments&location=HO` | Filtered, paginated rows from `view` |
| `GET /api/trims/detail/{id}?sheet=HO&source_row=12` | Exact row from `data["rows"]` after checking ID, sheet, source row and snapshot version |
| `GET /api/trims/export` | Authorised download of the most recent results archive |

The full example dashboard is about 15 MB uncompressed. Send only the current page and fetch article details on demand. A plan ID can repeat when source rows are identical. Use a snapshot-specific key with sheet and source row for display and detail lookup. Keep the plan ID and revision for evidence matching. Handle duplicate plans as flagged cases.

## T. Reproduce the hand-drawn table

Keep the display compact. Show location tabs, a location dropdown and an All locations group. Default to Monday–Saturday, with a forecast selector. Keep the line column and heading visible during scrolling. Give each order and date its own row under the line. No charts or data-entry controls are required.

| Heading | Data source |
|---|---|
| Location, Line, Plan date | `location`, `line`, `date` |
| Buyer, Order, Product | `buyer`, `order`, `product` |
| PO Qty, Plan Qty, WH Qty | `po_qty`, `plan_qty`, `wh_qty`, labelled with order or plan scope |
| PP Meeting, Commit | `pp_dates`, `commit_dates`, including any conflicting values |
| Lead, PP Age, Overdue | `commit_lead`, `pp_age`, `overdue_days` |
| Cutting, Sewing, Packing | In the department view use `departments[stage].reported`. In full detail use `stages[stage].reported`. |
| Status | `code`, `factory_result`, `decision` with warnings |
| Responsible | `follow_up.department` and `follow_up.person` |
| Details | `articles`, `matrix`, `master_refs`, `history`, `latest_comment`, `follow_up.question` |

Provide text as well as colour. Suggested labels are green Achieved, amber Partial, red Not achieved, blue Review and grey Not applicable or Unknown. Keep the latter two distinct. Never display a green received result as proof of the full quantity reaching the line.

## U. Implement the three requested views

1. **Individual trims** — `view(data, "matrix", week=0)`. Render trim names as columns. Expand to the design, size, colour and BOM row. Each cell can have multiple item records. Do not select the first arbitrarily.
2. **Department summary** — `view(data, "departments", week=0)`. Display cutting, sewing and packing with both the factory declaration and the Master indicator.
3. **Pending** — `view(data, "pending", week=0)`. Include outstanding stages, named order items, conflicts and purchase context. For the narrower line-gap count, filter on nonempty `reported_gaps`.

Two additional filters are available using `"exceptions"` and `"follow_up"`. Use `week=1` for the first forecast week. A current-week ZIP view is not the entire forecast. Use the full dashboard or call the view function with the required week.

## V. Test before connecting production

Run these checks from the extracted project root.

```powershell
.\.venv\Scripts\python.exe -m unittest -v
.\.venv\Scripts\python.exe run.py verify
```

| Acceptance check | Expected result |
|---|---|
| Unit and runner tests | 17 pass, including 14 original core tests |
| Reference comparison | All nine result members match |
| Current week | 456 plans and 240 reported line gaps |
| Forecast week | 329 plans and 207 reported line gaps |
| SWR | Sewing achieved and only packing in reported gaps |
| NR | Both sewing and packing appear in reported gaps |
| Contradictory R and carton pending | Factory result retained, decision review |
| Blank trim code | Review without inventing a shortage |
| Competing commitments | No fabricated overdue clock |
| Unchanged scheduled inputs | Watcher avoids duplicate refreshes |
| Empty result or failed parse | Runner retains the previous archive |

For a website smoke test, upload the same four reference inputs in the designated slots, set the server test date to 2026-12-23 and compare your response with the reference. Then disable the fixed date. Check that another unauthorised user cannot fetch files or private row details.

## W. Troubleshoot

| Symptom | Action |
|---|---|
| Python launcher missing | Check `python --version`. Use the installed interpreter to create `.venv`. |
| ModuleNotFoundError | Confirm the IDE uses the project interpreter. Repeat the offline install command in section D. |
| Cannot import achievement or trims | Open the folder containing the modules and use it as the working directory. |
| Workbook missing | Confirm all four names in section G. Check for a hidden duplicate extension or an online-only placeholder. |
| Bad ZIP, locked or incomplete file | Wait for a complete saved and synced workbook. Protected or corrupt inputs may require an authorised readable source. |
| No plans in selected weeks | Check the report date, factory sheet layout and whether dates are actual Excel dates. Use verify for the frozen sample. |
| Reference mismatch | Restore the bundled sample copies and reference ZIP. Confirm the pinned packages. Retest before editing business rules. |
| Many review rows | Compare the code, product match, master review, BOM rows and commitment dates. Check alternate plans. |
| Latest.zip is stale | Inspect the process terminal, modification time, source availability and report date. The watcher must remain running. |
| Missing store contact | Leave the name blank until a reliable assignment source is connected. |
| Access denied when replacing output | Close the output ZIP in other programs, choose a writable project location and avoid multiple refresh jobs. |

## X. Keep the project private and maintainable

Keep your four source workbooks, original reference ZIPs, outputs and credentials outside version control. The included `.gitignore` is a convenience. Check `git status --short` and review what is staged before any commit. Keep the two reference archives unchanged. Do not include private source data in coding-agent prompts or logs.

For a new workbook layout, update the parsing adapter against a copy and add a regression test for that layout. Keep the verified baseline until you have explained each change in counts. A core change that intentionally changes the snapshot output should have a separately versioned reference and release note.

## Y. Copy this prompt into your IDE coding assistant

Use this after opening your website repository. Give the IDE access to the source modules and tests without publishing the private folder.

```text
Integrate the supplied Python trims calculation engine into this project's existing
architecture. Inspect the repository and identify its actual stack first. Preserve
the existing frontend, authentication, navigation and deployment conventions.
Keep the calculation rules in achievement.py, trims.py and refresh.py. Do not
duplicate them in JavaScript. If the backend is not Python, use a private Python
worker and validated JSON. Never commit the private workbooks, reports or credentials.

Implement four named Excel upload slots plus a replaceable read-only source adapter
for Google Drive or OneDrive. Use the existing authorised server connection if
available. Do not hardcode credentials or invent live data. Refresh on a stable
source revision change and at the India date boundary. Keep the last good snapshot
on error. Show the report date, last refresh time and stale state.

Build one compact table matching sections T and U of Trims_IDE_Guide.md.
Use location tabs, dropdown and grouped all-locations mode. Show each dated order
under its line. Include current week and forecast, department, item matrix and
pending views, source details, all three ageing measures and responsible contacts.
Do not add manual trim data-entry forms. Display reported status separately from
screened decisions and physical quantity readiness. Preserve unknown values and
conflicts. Never sum repeated PO or WH totals. Do not send messages automatically.

Run the supplied tests and add integration tests for upload roles, stale data,
authorisation and table filters. Use the fixed 2026-12-23 reference only for testing.
Report files changed, commands run, results, remaining configuration and any
unverified cloud paths. Do not deploy or publish private data.
```

## Z. Go-live checklist

- [ ] The reference run matches all nine report members.
- [ ] The four live source roles are correct and original formulas have saved values.
- [ ] PPC has reviewed the A4 and A5 date-based version preference.
- [ ] Production uses India-local dates, with no fixed verification date.
- [ ] Only one refresh process writes to each output location.
- [ ] The website distinguishes source declaration, review, line gaps and quantity evidence.
- [ ] Access to source files and staff comments is restricted to authorised users.
- [ ] The team can see when a refresh failed and when the last successful data was loaded.
- [ ] The dashboard refreshes from the source without retyping trim information.

**Verification scope.** Python 3.12 on Linux was used for the offline installation, tests and real workbook comparison. The Windows command files and IDE configuration are included for your machine. Windows GUI execution, your website repository and live Google Drive or OneDrive connections have not been tested here.
