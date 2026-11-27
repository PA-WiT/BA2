"""Recalculate Excel formulas in LibreOffice and print the results, to check the numbers a page claims.

Usage (from the repo root):
  python3 .claude/skills/build-week-from-deck/scripts/recalc_excel.py public/data/jam-tasting.csv formulas.json

formulas.json maps a cell to a formula exactly as the page shows it (numbers and text cells are allowed too):
  {"H1": "=AVERAGE(E2:E21)", "H2": "=MODE.MULT(E2:E21)", "J2": 45}
The CSV is loaded into the sheet from A1. Newer functions get the _xlfn. prefix LibreOffice needs; MODE.MULT is
written as an array formula spilling down 3 cells. Prints each cell and its value. Needs openpyxl and soffice.
"""
import csv
import json
import os
import re
import subprocess
import sys
import tempfile

import openpyxl
from openpyxl.worksheet.formula import ArrayFormula

NEW_FUNCS = ['MODE.MULT', 'MODE.SNGL', 'STDEV.S', 'STDEV.P', 'VAR.S', 'VAR.P', 'QUARTILE.INC', 'QUARTILE.EXC',
             'PERCENTILE.INC', 'PERCENTILE.EXC', 'NORM.S.DIST', 'NORM.S.INV', 'NORM.DIST', 'NORM.INV', 'T.TEST',
             'T.DIST', 'T.DIST.RT', 'T.DIST.2T', 'T.INV', 'T.INV.2T', 'BINOM.DIST', 'FORECAST.LINEAR', 'CHISQ.TEST',
             'CONCAT', 'TEXTJOIN', 'IFS', 'MAXIFS', 'MINIFS', 'XLOOKUP']


def prefix(formula):
    for f in sorted(NEW_FUNCS, key=len, reverse=True):
        formula = re.sub(rf'(?<![\w.]){re.escape(f)}\(', f'_xlfn.{f}(', formula)
    return formula


csv_path, spec_path = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path))
wb = openpyxl.Workbook()
ws = wb.active
for row in csv.reader(open(csv_path, newline='')):
    ws.append([float(x) if re.fullmatch(r'-?\d+(\.\d+)?', x) else x for x in row])
for cell, value in spec.items():
    if isinstance(value, str) and value.startswith('='):
        f = prefix(value)
        if 'MODE.MULT' in value:
            col, row = re.match(r'([A-Z]+)(\d+)', cell).groups()
            ws[cell] = ArrayFormula(f'{cell}:{col}{int(row) + 2}', f)
        else:
            ws[cell] = f
    else:
        ws[cell] = value
with tempfile.TemporaryDirectory() as tmp:
    xlsx = os.path.join(tmp, 'check.xlsx')
    wb.save(xlsx)
    subprocess.run(['soffice', '--headless', '--convert-to', 'csv', '--outdir', tmp, xlsx], check=True, capture_output=True)
    grid = list(csv.reader(open(os.path.join(tmp, 'check.csv'), newline='')))


def value_at(cell):
    col, row = re.match(r'([A-Z]+)(\d+)', cell).groups()
    c = 0
    for ch in col:
        c = c * 26 + ord(ch) - 64
    r = int(row) - 1
    return grid[r][c - 1] if r < len(grid) and c - 1 < len(grid[r]) else ''


for cell, value in spec.items():
    shown = value_at(cell)
    if isinstance(value, str) and 'MODE.MULT' in value:
        col, row = re.match(r'([A-Z]+)(\d+)', cell).groups()
        shown = ', '.join(v for v in (value_at(f'{col}{int(row) + i}') for i in range(3)) if v and v != '#N/A')
    print(f'{cell:>5}  {value!s:<45}  -> {shown}')
