const subjectSelect = document.getElementById("subjectSelect");
const studentSelect = document.getElementById("studentSelect");
const overviewEl = document.getElementById("overview");
const lessonBlockEl = document.getElementById("lessonBlock");
const nameEl = document.getElementById("studentName");
const generatedAtEl = document.getElementById("generatedAt");
const statMarkedEl = document.getElementById("statMarked");
const statTotalEl = document.getElementById("statTotal");
const statAbsencesEl = document.getElementById("statAbsences");
const statGradesEl = document.getElementById("statGrades");
const statGradesListEl = document.getElementById("statGradesList");
const statAttendanceEl = document.getElementById("statAttendance");
const lessonTableBody = document.querySelector("#lessonTable tbody");
const rowTemplate = document.getElementById("lessonRowTemplate");

const SUBJECT_STORAGE_KEY = "op10-selected-subject";
const STUDENT_STORAGE_PREFIX = "op10-selected-student:";
const GLOBAL_STUDENT_KEY = "op10-last-student";

let dataset = null;
let currentSubject = null;
let lessonsById = new Map();

init();

function init() {
  fetch("data/op10.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) {
        throw new Error("Не удалось загрузить данные");
      }
      return response.json();
    })
    .then((data) => {
      dataset = normalizeDataset(data);
      generatedAtEl.textContent = `Обновлено ${formatDateTime(dataset.generatedAt)}`;
      populateSubjectSelect(dataset.subjects ?? []);
      restoreSelection();
    })
    .catch((error) => {
      showInlineError(error.message);
      console.error(error);
    });
}

function normalizeDataset(raw) {
  if (raw?.subjects) {
    return raw;
  }
  const fallbackSubject = {
    id: "op10-single",
    title: raw?.title ?? "ОП.10 Численные методы",
    lessonCount: raw?.lessonCount ?? raw?.lessons?.length ?? 0,
    studentsCount: raw?.studentsCount ?? raw?.students?.length ?? 0,
    lessons: raw?.lessons ?? [],
    students: raw?.students ?? [],
  };
  return {
    generatedAt: raw?.generatedAt ?? new Date().toISOString(),
    subjectsCount: 1,
    subjects: [fallbackSubject],
  };
}

subjectSelect.addEventListener("change", () => {
  const subjectId = subjectSelect.value;
  if (!subjectId) {
    localStorage.removeItem(SUBJECT_STORAGE_KEY);
    resetStudentSelect("Сначала выберите предмет");
    currentSubject = null;
    togglePanels(false);
    return;
  }
  localStorage.setItem(SUBJECT_STORAGE_KEY, subjectId);
  applySubject(subjectId);
});

studentSelect.addEventListener("change", () => {
  const selectedId = studentSelect.value;
  if (!selectedId || !currentSubject) {
    if (currentSubject) {
      localStorage.removeItem(STUDENT_STORAGE_PREFIX + currentSubject.id);
    }
    localStorage.removeItem(GLOBAL_STUDENT_KEY);
    togglePanels(false);
    return;
  }
  localStorage.setItem(STUDENT_STORAGE_PREFIX + currentSubject.id, selectedId);
  localStorage.setItem(GLOBAL_STUDENT_KEY, selectedId);
  renderStudent(selectedId);
});

function populateSubjectSelect(subjects) {
  subjectSelect.innerHTML = '<option value="">— выберите предмет —</option>';
  subjects.forEach((subject) => {
    const option = document.createElement("option");
    option.value = subject.id;
    option.textContent = subject.title;
    subjectSelect.appendChild(option);
  });
}

function resetStudentSelect(placeholder) {
  studentSelect.innerHTML = `<option value="">${placeholder}</option>`;
  studentSelect.disabled = true;
}

function populateStudentSelect(students) {
  studentSelect.disabled = false;
  studentSelect.innerHTML = '<option value="">— выберите своё ФИО —</option>';
  students.forEach((student) => {
    const option = document.createElement("option");
    option.value = String(student.id);
    option.textContent = `${String(student.id).padStart(2, "0")} · ${student.name}`;
    studentSelect.appendChild(option);
  });
}

function restoreSelection() {
  if (!dataset?.subjects?.length) {
    resetStudentSelect("Данные отсутствуют");
    return;
  }
  const savedSubject = localStorage.getItem(SUBJECT_STORAGE_KEY);
  const subjectExists = dataset.subjects.find((subj) => subj.id === savedSubject);
  const initialSubject = subjectExists ? savedSubject : dataset.subjects[0].id;
  subjectSelect.value = initialSubject;
  applySubject(initialSubject);
}

function applySubject(subjectId) {
  const subject = dataset.subjects.find((item) => item.id === subjectId);
  if (!subject) {
    resetStudentSelect("Предмет не найден");
    currentSubject = null;
    togglePanels(false);
    return;
  }
  currentSubject = subject;
  lessonsById = new Map(subject.lessons.map((lesson) => [lesson.id, lesson]));
  populateStudentSelect(subject.students ?? []);

  const savedForSubject = localStorage.getItem(STUDENT_STORAGE_PREFIX + subject.id);
  const globalStudent = localStorage.getItem(GLOBAL_STUDENT_KEY);
  const preferredId = savedForSubject || globalStudent;
  if (
    preferredId &&
    subject.students.some((s) => String(s.id) === String(preferredId))
  ) {
    studentSelect.value = preferredId;
    renderStudent(preferredId);
  } else {
    studentSelect.value = "";
    togglePanels(false);
  }
}

function renderStudent(studentId) {
  if (!currentSubject) {
    togglePanels(false);
    return;
  }
  const student = currentSubject.students.find((item) => String(item.id) === String(studentId));
  if (!student) {
    togglePanels(false);
    return;
  }

  togglePanels(true);
  nameEl.textContent = student.name;
  statMarkedEl.textContent = student.markedLessons;
  statTotalEl.textContent = student.totalLessons;
  statAbsencesEl.textContent = student.absences;
  statGradesEl.textContent = student.gradesCount || "—";
  statGradesListEl.textContent = student.grades.length ? student.grades.join(", ") : "пока нет оценок";
  statAttendanceEl.textContent = new Intl.NumberFormat("ru-RU", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(student.attendanceRate);

  renderLessonTable(student.records);
}

function renderLessonTable(records) {
  lessonTableBody.innerHTML = "";
  records.forEach((record, idx) => {
    const lesson = lessonsById.get(record.lessonId) ?? {};
    const clone = rowTemplate.content.cloneNode(true);
    clone.querySelector(".col-order").textContent = idx + 1;
    clone.querySelector(".col-date").textContent = formatLessonDate(lesson);
    clone.querySelector(".col-month").textContent = lesson.month || "—";

    const statusEl = clone.querySelector(".col-status");
    const pill = document.createElement("span");
    if (record.status === "grade") {
      pill.textContent = record.display;
      pill.classList.add("success");
    } else if (record.status === "absence") {
      pill.textContent = "нб";
      pill.classList.add("danger");
    } else {
      pill.textContent = record.display || "—";
      pill.classList.add("neutral");
    }
    statusEl.appendChild(pill);

    lessonTableBody.appendChild(clone);
  });
}

function togglePanels(isVisible) {
  if (isVisible) {
    overviewEl.classList.remove("hidden");
    lessonBlockEl.classList.remove("hidden");
  } else {
    overviewEl.classList.add("hidden");
    lessonBlockEl.classList.add("hidden");
  }
}

function formatLessonDate(lesson) {
  if (!lesson || !lesson.date) {
    return lesson?.label ?? "—";
  }
  const date = new Date(lesson.date);
  if (Number.isNaN(date.getTime())) {
    return lesson?.label ?? "—";
  }
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function formatDateTime(value) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function showInlineError(message) {
  const errorEl = document.createElement("p");
  errorEl.className = "error-banner";
  errorEl.textContent = message;
  document.querySelector(".page").prepend(errorEl);
}

