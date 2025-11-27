#!/usr/bin/env python3
"""Выводит в консоль сводку посещаемости и оценок по листу ОП.10."""
from pathlib import Path

import pandas as pd

DATA_FILE = Path("ИСПп 23-09.1.xlsm.xlsx")
SHEET_NAME = "ОП.10 Численные методы"
LESSON_COLS = list(range(2, 28))


def build_summary() -> pd.DataFrame:
    df = pd.read_excel(DATA_FILE, sheet_name=SHEET_NAME, header=None)
    students = []

    for _, row in df.iterrows():
        idx_raw = str(row.get(0, "")).strip()
        name = str(row.get(1, "")).strip()
        if (
            not idx_raw.isdigit()
            or not name
            or name.lower() == "nan"
            or name.startswith("ФИО")
        ):
            continue

        lessons = row.loc[LESSON_COLS]
        non_empty = lessons.dropna()
        absences = sum(str(v).strip().lower() == "нб" for v in non_empty)
        grades = []
        for val in non_empty:
            if isinstance(val, (int, float)) and not pd.isna(val):
                grades.append(int(val))
                continue
            sval = str(val).strip()
            if sval.isdigit():
                grades.append(int(sval))

        students.append(
            {
                "№": int(idx_raw),
                "ФИО": name,
                "Всего отмечено": len(non_empty),
                "Пропусков «нб»": absences,
                "Оценок всего": len(grades),
                "Список оценок": ", ".join(map(str, grades)),
            }
        )

    summary = pd.DataFrame(students).sort_values("№").reset_index(drop=True)
    return summary


def main() -> None:
    summary = build_summary()
    if summary.empty:
        print("Не найдено ни одной строки со студентами.")
        return
    print(summary.to_string(index=False))


if __name__ == "__main__":
    main()

