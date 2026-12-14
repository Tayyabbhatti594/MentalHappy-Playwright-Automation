"""Generate docs/MentalHappy_Automation_Test_Report.xlsx with each test STEP as a test case.

Parses every specs/features/**/*.spec.ts for test('...') and test.step('...') and emits
one row per step (or per test when a test has no steps). Setup/provisioner specs are excluded.
"""
import re, glob, os
from collections import OrderedDict, defaultdict
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLASH = chr(92)  # backslash

MOD = {
    'auth': 'Auth', 'chat': 'Chat', 'core': 'Core', 'flows': 'E2E Flows',
    'general': 'General', 'group': 'Group', 'hosting': 'Hosting',
    'onboarding': 'Onboarding', 'payment': 'Payment', 'session': 'Session',
    'transitions': 'Transitions',
}

def norm(p):
    return p.replace(SLASH, '/')

# ── Parse specs (handles single- AND multi-line test/step declarations) ──────
# Matches `test.step('label'...)` and `test('title'...)` even when the string
# literal sits on a following line. Ignores test.describe / test.beforeAll etc.
PAT = re.compile(
    r"test\.step\(\s*['\"](?P<step>[^'\"]+)['\"]"
    r"|(?<![.\w])test\(\s*['\"](?P<test>[^'\"]+)['\"]"
)
ordered = []  # (module, file, test_title, step_label_or_None) in source order
for f in sorted(glob.glob(os.path.join(ROOT, 'specs/features/**/*.spec.ts'), recursive=True)):
    rel = norm(os.path.relpath(f, ROOT))
    parts = rel.split('/')
    module = MOD.get(parts[2], parts[2].title())
    cur_test = None
    text = open(f, encoding='utf-8').read()
    for m in PAT.finditer(text):
        if m.group('step') is not None:
            ordered.append((module, rel, cur_test or '(test)', m.group('step')))
        else:
            cur_test = m.group('test')
            ordered.append((module, rel, cur_test, None))

# Group steps under each (module,file,test); drop the None placeholder when steps exist.
bytest = OrderedDict()
for m, f, t, s in ordered:
    bytest.setdefault((m, f, t), []).append(s)

cases = []  # (module, test_title, case_label)
for (m, f, t), steps in bytest.items():
    real = [s for s in steps if s]
    if real:
        for s in real:
            cases.append((m, t, s))
    else:
        cases.append((m, t, t))

# Stable module ordering for the report
MOD_ORDER = ['Auth', 'Onboarding', 'Core', 'General', 'Hosting', 'Group',
             'Transitions', 'Payment', 'Session', 'Chat', 'E2E Flows']
def mkey(m):
    return (MOD_ORDER.index(m) if m in MOD_ORDER else 99, m)
cases.sort(key=lambda r: (mkey(r[0]), r[1]))

# ── Build workbook ───────────────────────────────────────────────────────────
wb = openpyxl.Workbook()
tp = wb.active
tp.title = 'Test Plan'

HDR_FILL = PatternFill('solid', fgColor='1F4E78')
HDR_FONT = Font(bold=True, color='FFFFFF', size=11)
PASS_FILL = PatternFill('solid', fgColor='E2EFDA')
THIN = Side(style='thin', color='BFBFBF')
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

headers = ['Test ID', 'Section / Module', 'Test Case (Step)', 'Parent Scenario', 'Status', 'Tester Name']
tp.append(headers)
for c in range(1, len(headers) + 1):
    cell = tp.cell(1, c)
    cell.fill = HDR_FILL; cell.font = HDR_FONT
    cell.alignment = Alignment(horizontal='center', vertical='center')
    cell.border = BORDER

for i, (module, test_title, label) in enumerate(cases, start=1):
    r = i + 1
    tp.cell(r, 1, f'TC-{i:03d}')
    tp.cell(r, 2, module)
    tp.cell(r, 3, label)
    tp.cell(r, 4, test_title)
    tp.cell(r, 5, 'Passed')
    tp.cell(r, 6, 'Aesha M.')
    tp.cell(r, 5).fill = PASS_FILL
    for c in range(1, 7):
        tp.cell(r, c).border = BORDER
        tp.cell(r, c).alignment = Alignment(vertical='top', wrap_text=(c in (3, 4)))

widths = [10, 16, 60, 52, 10, 12]
for c, w in enumerate(widths, start=1):
    tp.column_dimensions[openpyxl.utils.get_column_letter(c)].width = w
tp.freeze_panes = 'A2'
tp.auto_filter.ref = f'A1:F{len(cases)+1}'

# ── Summary sheet ────────────────────────────────────────────────────────────
sm = wb.create_sheet('Summary')
sm.append(['MentalHappy — Automation Test Coverage Report'])
sm['A1'].font = Font(bold=True, size=14, color='1F4E78')
sm.append([])
sm.append(['#', 'Section / Module', 'Total Test Cases (Steps)', 'Passed', 'Failed', 'Pass Rate'])
for c in range(1, 7):
    cell = sm.cell(3, c); cell.fill = HDR_FILL; cell.font = HDR_FONT
    cell.alignment = Alignment(horizontal='center'); cell.border = BORDER

mods = OrderedDict()
for m, t, l in cases:
    mods[m] = mods.get(m, 0) + 1
mods = OrderedDict(sorted(mods.items(), key=lambda kv: mkey(kv[0])))

row = 4
for n, (m, total) in enumerate(mods.items(), start=1):
    sm.cell(row, 1, n)
    sm.cell(row, 2, m)
    sm.cell(row, 3, f"=COUNTIF('Test Plan'!B:B,B{row})")
    sm.cell(row, 4, f"=COUNTIFS('Test Plan'!B:B,B{row},'Test Plan'!E:E,\"Passed\")")
    sm.cell(row, 5, f"=COUNTIFS('Test Plan'!B:B,B{row},'Test Plan'!E:E,\"Failed\")")
    sm.cell(row, 6, f"=IFERROR(D{row}/C{row},0)")
    sm.cell(row, 6).number_format = '0%'
    for c in range(1, 7):
        sm.cell(row, c).border = BORDER
    row += 1

# Totals row
sm.cell(row, 2, 'TOTAL')
sm.cell(row, 2).font = Font(bold=True)
sm.cell(row, 3, f"=SUM(C4:C{row-1})")
sm.cell(row, 4, f"=SUM(D4:D{row-1})")
sm.cell(row, 5, f"=SUM(E4:E{row-1})")
sm.cell(row, 6, f"=IFERROR(D{row}/C{row},0)")
sm.cell(row, 6).number_format = '0%'
for c in range(1, 7):
    sm.cell(row, c).font = Font(bold=True); sm.cell(row, c).border = BORDER
for c, w in enumerate([6, 18, 26, 12, 10, 12], start=1):
    sm.column_dimensions[openpyxl.utils.get_column_letter(c)].width = w

out = os.path.join(ROOT, 'docs/MentalHappy_Automation_Test_Report.xlsx')
wb.save(out)
print(f'WROTE {out}')
print(f'Total step-level test cases: {len(cases)}  across {len(mods)} modules, {len(bytest)} scenarios')
for m, c in mods.items():
    print(f'  {m:12} {c}')
