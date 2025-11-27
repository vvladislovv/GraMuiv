#!/usr/bin/env python3
"""Генерация данных для веб-кабинета по всем предметам (ОГСЭ → МДК)."""
from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Dict, List

import pandas as pd

DATA_FILE = Path("ИСПп 23-09.1.xlsm.xlsx")
OUTPUT_FILE = Path("web/data/op10.json")
LESSON_COLS = list(range(2, 28))  # столбцы с отметками
MONTH_ROW_IDX = 4
DAY_ROW_IDX = 5
ACADEMIC_YEAR = 2025
SUBJECT_PREFIXES = ("ОГСЭ.", "ОП.", "МДК.")

MONTH_TO_NUMBER = {
    "Сентябрь": 9,
    "Октябрь": 10,
    "Ноябрь": 11,
    "Декабрь": 12,
    "Январь": 1,
    "Февраль": 2,
    "Март": 3,
    "Апрель": 4,
    "Май": 5,
    "Июнь": 6,
}


def build_lessons(df: pd.DataFrame) -> List[Dict[str, Any]]:
    month_row = df.iloc[MONTH_ROW_IDX]
    day_row = df.iloc[DAY_ROW_IDX]
    lessons = []
    current_month = ""

    for order, col in enumerate(LESSON_COLS, start=1):
        raw_month = month_row.get(col)
        if isinstance(raw_month, str) and raw_month.strip():
            current_month = raw_month.strip()
        raw_day = day_row.get(col)
        day = None
        if pd.notna(raw_day):
            day = int(raw_day) if isinstance(raw_day, (int, float)) else str(raw_day).strip()

        month_number = MONTH_TO_NUMBER.get(current_month, None)
        iso_date = None
        if month_number and isinstance(day, int):
            # если месяц после августа, оставляем год как есть, иначе предполагаем следующий календарный год
            year = ACADEMIC_YEAR if month_number >= 9 else ACADEMIC_YEAR + 1
            iso_date = f"{year:04d}-{month_number:02d}-{day:02d}"

        lessons.append(
            {
                "id": f"col_{col}",
                "order": order,
                "month": current_month,
                "day": day,
                "date": iso_date,
                "label": f"{day:02d} {current_month}".strip() if day else current_month,
            }
        )

    return lessons


def detect_students(df: pd.DataFrame) -> pd.DataFrame:
    mask = df[0].apply(lambda val: str(val).strip().isdigit() if pd.notna(val) else False)
    students_df = df.loc[mask].copy()
    students_df = students_df[students_df[1].notna()]
    students_df = students_df.drop_duplicates(subset=[0, 1], keep="first")
    return students_df


def parse_student_row(row: pd.Series, lessons: List[Dict[str, Any]]) -> Dict[str, Any]:
    grades: List[int] = []
    records = []
    total_marked = 0
    absences = 0

    for lesson, col in zip(lessons, LESSON_COLS):
        raw_value = row.get(col)
        entry = {
            "lessonId": lesson["id"],
            "status": "empty",
            "display": "—",
        }

        if pd.isna(raw_value) or (isinstance(raw_value, str) and not raw_value.strip()):
            records.append(entry)
            continue

        total_marked += 1
        if isinstance(raw_value, str):
            normalized = raw_value.strip()
        else:
            normalized = str(raw_value).strip()

        if normalized.lower() in {"нб", "н/б"}:
            entry.update({"status": "absence", "display": "нб"})
            absences += 1
        else:
            try:
                grade_value = int(float(normalized))
                grades.append(grade_value)
                entry.update({"status": "grade", "display": str(grade_value), "grade": grade_value})
            except ValueError:
                entry.update({"status": "note", "display": normalized})

        records.append(entry)

    total_lessons = len(lessons)
    attended = total_marked - absences
    attendance_rate = attended / total_lessons if total_lessons else 0

    return {
        "id": int(row[0]),
        "name": str(row[1]).strip(),
        "totalLessons": total_lessons,
        "markedLessons": total_marked,
        "absences": absences,
        "gradesCount": len(grades),
        "grades": grades,
        "attendanceRate": round(attendance_rate, 3),
        "records": records,
    }


def slugify_subject(title: str, idx: int) -> str:
    raw = title.split()[0] if title else f"sub-{idx+1}"
    ascii_safe = re.sub(r"[^A-Za-z0-9\.]+", "-", raw)
    ascii_safe = ascii_safe.replace(".", "-").strip("-").lower()
    if not ascii_safe:
        ascii_safe = f"sub-{idx+1}"
    return f"{ascii_safe}-{idx+1:02d}"


def build_subject_payload(excel: pd.ExcelFile, sheet_name: str, idx: int) -> Dict[str, Any]:
    df = excel.parse(sheet_name=sheet_name, header=None)
    lessons = build_lessons(df)
    students_df = detect_students(df)
    students = [parse_student_row(row, lessons) for _, row in students_df.iterrows()]
    students.sort(key=lambda item: item["id"])

    return {
        "id": slugify_subject(sheet_name, idx),
        "title": sheet_name,
        "lessonCount": len(lessons),
        "studentsCount": len(students),
        "lessons": lessons,
        "students": students,
    }


def main() -> None:
    if not DATA_FILE.exists():
        raise FileNotFoundError(f"Не найден файл {DATA_FILE}")

    excel = pd.ExcelFile(DATA_FILE)
    candidate_sheets = [
        sheet_name
        for sheet_name in excel.sheet_names
        if sheet_name.startswith(SUBJECT_PREFIXES)
    ]
    if not candidate_sheets:
        raise RuntimeError(
            "Не удалось найти ни одного листа предметов (ожидались вкладки, начинающиеся на ОГСЭ/ОП/МДК)."
        )

    subjects = []
    for idx, sheet_name in enumerate(candidate_sheets):
        subject_payload = build_subject_payload(excel, sheet_name, idx)
        subjects.append(subject_payload)

    payload = {
        "generatedAt": datetime.now(UTC).isoformat(timespec="seconds"),
        "subjectsCount": len(subjects),
        "subjects": subjects,
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_FILE.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)

    print(f"Готово: собрано {len(subjects)} предметов в {OUTPUT_FILE}")


if __name__ == "__main__":
    main()

