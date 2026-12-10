import { calculateGpa, GRADE_SCALE, LEVELS, getGradeForMarks } from "./gpa-rules.js";

const courseBodies = {
  level1: document.getElementById("gpa-courses-level1"),
  level2: document.getElementById("gpa-courses-level2"),
  level3: document.getElementById("gpa-courses-level3")
};
const optionalCourseSelect = document.getElementById("gpa-selected-optional");
const entryRouteSelect = document.getElementById("gpa-entry-route");
const startYearInput = document.getElementById("gpa-start-year");
const completionYearInput = document.getElementById("gpa-completion-year");

function createCourseRow(course) {
  const row = document.createElement("tr");
  row.className = "border-b last:border-0";
  row.dataset.course = course.code;
  row.dataset.type = course.type;

  const courseCell = document.createElement("td");
  courseCell.className = "py-3 pr-3";
  const courseName = document.createElement("span");
  courseName.className = "font-bold text-gray-900";
  courseName.textContent = course.code;
  const courseDescription = document.createElement("span");
  courseDescription.className = "block max-w-xs text-xs leading-5 text-gray-500";
  courseDescription.textContent = course.name;
  courseCell.append(courseName, courseDescription);

  const semesterCell = document.createElement("td");
  semesterCell.className = "py-3 pr-3 text-gray-600";
  semesterCell.textContent = course.semester;

  const creditCell = document.createElement("td");
  creditCell.className = "py-3 pr-3 text-gray-600";
  creditCell.textContent = course.type === "enhancement"
    ? "Non-GPA"
    : String(course.credits);

  const marksCell = document.createElement("td");
  marksCell.className = "py-3 pr-3";
  const marksInput = document.createElement("input");
  marksInput.type = "number";
  marksInput.min = "0";
  marksInput.max = "100";
  marksInput.step = "1";
  marksInput.inputMode = "numeric";
  marksInput.autocomplete = "off";
  marksInput.dataset.course = course.code;
  marksInput.dataset.field = "marks";
  marksInput.setAttribute("aria-label", `${course.code} marks out of 100`);
  marksInput.placeholder = "0–100";
  marksInput.className = "w-24 rounded-md border p-2 text-sm outline-none focus:border-indigo-500";
  marksCell.appendChild(marksInput);
  if (course.type === "enhancement") {
    const outcome = document.createElement("span");
    outcome.className = "ml-2 text-xs font-semibold text-gray-500";
    outcome.dataset.courseOutcome = course.code;
    marksCell.appendChild(outcome);
  } else {
    const outcome = document.createElement("span");
    outcome.className = "ml-2 text-xs font-semibold text-gray-500";
    outcome.dataset.courseOutcome = course.code;
    marksCell.appendChild(outcome);
  }

  const historyCell = document.createElement("td");
  historyCell.className = "py-3";
  const controls = document.createElement("div");
  controls.className = "flex flex-col gap-2";
  controls.appendChild(createCheckbox(course, "absent", course.type === "enhancement"
    ? "Absent / not registered"
    : "Absent / not registered (GPV 0)"));
  if (course.type !== "enhancement") {
    controls.appendChild(createCheckbox(course, "repeated", "Passed on a repeat (earlier attempt below C)"));
  }
  historyCell.appendChild(controls);
  row.append(courseCell, semesterCell, creditCell, marksCell, historyCell);
  return row;
}

function createCheckbox(course, field, labelText) {
  const label = document.createElement("label");
  label.className = "flex items-center gap-2 text-xs text-gray-600";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.dataset.course = course.code;
  input.dataset.field = field;
  input.className = "h-4 w-4 rounded border-gray-300 text-indigo-600";
  label.append(input, document.createTextNode(labelText));
  return label;
}

function renderCourseRows() {
  for (const level of LEVELS) {
    const body = courseBodies[level.id];
    body.replaceChildren(...level.courses.map(createCourseRow));
  }
  const gradeScale = document.getElementById("gpa-grade-scale");
  for (const item of GRADE_SCALE) {
    const entry = document.createElement("span");
    entry.textContent = `${item.grade}: ${item.minimum}+ (${item.points.toFixed(2)})`;
    gradeScale.appendChild(entry);
  }
}

function readCourseInputs() {
  const inputs = {};
  for (const input of document.querySelectorAll("[data-course][data-field]")) {
    const { course, field } = input.dataset;
    if (!inputs[course]) inputs[course] = {};
    inputs[course][field] = input.type === "checkbox" ? input.checked : input.value;
    if (field === "absent") {
      const marksInput = document.querySelector(`[data-course="${course}"][data-field="marks"]`);
      const repeatedInput = document.querySelector(`[data-course="${course}"][data-field="repeated"]`);
      if (marksInput) marksInput.disabled = input.checked;
      if (repeatedInput) repeatedInput.disabled = input.checked;
    }
  }
  return inputs;
}

function setStatus(element, message, tone = "neutral") {
  element.textContent = message;
  element.className = tone === "success"
    ? "text-sm font-semibold text-green-700"
    : tone === "error"
      ? "text-sm font-semibold text-red-700"
      : "text-sm text-gray-700";
}

function getProgressionMessage(level) {
  if (!level.complete) return "Pending — enter marks or an absence result for every course.";
  if (level.canProgress) return `Eligible to proceed to the next level (GPA ${level.gpa.toFixed(2)}; ${level.creditsAtCOrAbove} credits at C or above).`;
  const reasons = [];
  if (level.gpa < 2) reasons.push(`level GPA ${level.gpa.toFixed(2)} is below 2.00`);
  if (level.creditsAtCOrAbove < 20) reasons.push(`only ${level.creditsAtCOrAbove}/20 credits have GPV 2.00 or above`);
  if (level.allEnhancementsPass === false) reasons.push("one or more enhancement courses are not PASS");
  if (level.hasGradeBelowD) reasons.push("at least one course is below D or is absent/unregistered");
  return `Not eligible yet — ${reasons.join("; ")}.`;
}

function getDiplomaMessage(eligible, levelName, awardName) {
  if (eligible === null) return `${awardName}: pending — enter every ${levelName} course result.`;
  return eligible
    ? `${awardName}: meets the entered-grade requirements.`
    : `${awardName}: not eligible — all GPA courses need at least C and every enhancement course must be PASS.`;
}

function getDegreeFailureReasons(result) {
  const reasons = [];
  if (result.expectedCredits < 90) reasons.push(`only ${result.expectedCredits}/90 required GPA credits are counted`);
  for (const level of result.levels) {
    if (level.expectedCredits < 30) reasons.push(`${level.name} has fewer than 30 GPA credits`);
    if (level.creditsAtCOrAbove < 20) reasons.push(`${level.name} has fewer than 20 credits at C or above`);
    if (level.hasGradeBelowD) reasons.push(`${level.name} contains a grade below D, an absence or an unregistered course`);
    if (level.allEnhancementsPass === false) reasons.push(`${level.name} enhancement courses are not all PASS`);
  }
  if (result.overallGpa < 2) reasons.push(`cumulative GPA ${result.overallGpa.toFixed(2)} is below 2.00`);
  if (result.levels[2].projectGradePoint < 2) reasons.push("Software Development Project is below C");
  return reasons;
}

function getClassAwardMessage(result) {
  if (!result.allLevelsComplete) return "Complete all selected course results to assess a class.";
  if (!result.degreeEligible) return "No class yet — BIT degree criteria are not all met.";
  if (!result.className) return `Class GPA ${result.overallClassGpa.toFixed(2)} is below the 3.00 class threshold.`;
  if (result.withinClassTimeLimit === null) {
    return `GPA suggests ${result.className} (class GPA ${result.overallClassGpa.toFixed(2)}). Enter both years to check the time limit.`;
  }
  if (!result.withinClassTimeLimit) {
    return `The ${result.className} GPA threshold is met, but ${result.durationYears} years exceeds the ${result.allowedYears}-year limit.`;
  }
  return `${result.className} criteria met (class GPA ${result.overallClassGpa.toFixed(2)}; within the time limit).`;
}

function updateResults() {
  const inputs = readCourseInputs();
  const result = calculateGpa(inputs, {
    selectedOptional: optionalCourseSelect.value,
    entryRoute: entryRouteSelect.value,
    startYear: startYearInput.value,
    completionYear: completionYearInput.value
  });

  const overall = document.getElementById("gpa-overall");
  const classGpa = document.getElementById("gpa-class");
  overall.textContent = result.overallGpa === null ? "—" : result.overallGpa.toFixed(2);
  classGpa.textContent = result.overallClassGpa === null ? "—" : result.overallClassGpa.toFixed(2);
  document.getElementById("gpa-credit-progress").textContent =
    `${result.enteredCredits} of ${result.expectedCredits} GPA credits have entered marks or absence results.`;

  for (const level of result.levels) {
    const summary = document.getElementById(`${level.id}-summary`);
    const gpa = level.gpa === null ? "—" : level.gpa.toFixed(2);
    summary.textContent = `GPA ${gpa} · ${level.creditsAtCOrAbove} credits at C or above (20 required)`;

    const levelDefinition = LEVELS.find(item => item.id === level.id);
    for (const course of levelDefinition.courses) {
      const outcome = document.querySelector(`[data-course-outcome="${course.code}"]`);
      const row = document.querySelector(`tr[data-course="${course.code}"]`);
      const evaluatedCourse = level.courses.find(item => item.course.code === course.code);
      if (!evaluatedCourse) {
        row.classList.add("opacity-50");
        outcome.textContent = "Not counted";
        outcome.className = "ml-2 text-xs font-semibold text-gray-500";
        for (const field of ["marks", "absent", "repeated"]) {
          const input = document.querySelector(`[data-course="${course.code}"][data-field="${field}"]`);
          if (input) input.disabled = true;
        }
        continue;
      }
      const courseResult = evaluatedCourse.result;
      if (course.type === "enhancement") {
        row.classList.remove("opacity-50");
        outcome.textContent = courseResult.complete ? courseResult.grade : "";
        outcome.className = courseResult.complete
          ? `ml-2 text-xs font-semibold ${courseResult.pass ? "text-green-700" : "text-red-700"}`
          : "ml-2 text-xs font-semibold text-gray-500";
      } else {
        const marksInput = document.querySelector(`[data-course="${course.code}"][data-field="marks"]`);
        const absentInput = document.querySelector(`[data-course="${course.code}"][data-field="absent"]`);
        const repeatedInput = document.querySelector(`[data-course="${course.code}"][data-field="repeated"]`);
        const selectedOptional = course.type !== "optional" || course.code === result.selectedOptional;
        const grade = courseResult.complete
          ? `${courseResult.grade} · GPV ${courseResult.gradePoint.toFixed(2)}${courseResult.repeated ? ` · class GPV ${courseResult.classGradePoint.toFixed(2)}` : ""}`
          : "";
        outcome.textContent = selectedOptional ? grade : "Not counted";
        outcome.className = courseResult.complete && courseResult.gradePoint < 1
          ? "ml-2 text-xs font-semibold text-red-700"
          : "ml-2 text-xs font-semibold text-gray-500";
        row.classList.toggle("opacity-50", !selectedOptional);
        marksInput.disabled = absentInput.checked || !selectedOptional;
        absentInput.disabled = !selectedOptional;
        if (repeatedInput) repeatedInput.disabled = absentInput.checked || !selectedOptional;
      }
    }
  }

  const progression = document.getElementById("gpa-progression");
  progression.replaceChildren();
  for (const level of result.levels.slice(0, 2)) {
    const item = document.createElement("p");
    item.textContent = `${level.name} → ${level.id === "level1" ? "Level II" : "Level III"}: ${getProgressionMessage(level)}`;
    item.className = level.canProgress === true ? "text-green-700" : level.canProgress === false ? "text-red-700" : "text-gray-700";
    progression.appendChild(item);
  }

  const ditStatus = document.getElementById("gpa-dit");
  setStatus(ditStatus, getDiplomaMessage(result.ditEligible, "Level I", "DIT"),
    result.ditEligible === true ? "success" : result.ditEligible === false ? "error" : "neutral");
  const hditStatus = document.getElementById("gpa-hdit");
  setStatus(hditStatus, getDiplomaMessage(result.hditEligible, "Level I and II", "HDIT"),
    result.hditEligible === true ? "success" : result.hditEligible === false ? "error" : "neutral");

  const degree = document.getElementById("gpa-degree");
  if (result.degreeEligible === null) {
    setStatus(degree, `Pending — complete all selected courses (${result.enteredCredits}/${result.expectedCredits} GPA credits entered).`);
  } else if (result.degreeEligible) {
    setStatus(degree, `BIT degree requirements met on entered results (${result.expectedCredits} GPA credits; cumulative GPA ${result.overallGpa.toFixed(2)}).`, "success");
  } else {
    setStatus(degree, `BIT degree requirements not met: ${getDegreeFailureReasons(result).join("; ")}.`, "error");
  }
  const classAward = document.getElementById("gpa-class-award");
  const classMessage = getClassAwardMessage(result);
  setStatus(classAward, classMessage, result.classEligible ? "success" : result.allLevelsComplete && result.degreeEligible ? "error" : "neutral");

  updateCourseGradeHints(inputs);
}

function updateCourseGradeHints(inputs) {
  for (const input of document.querySelectorAll('[data-course][data-field="marks"]')) {
    const course = input.dataset.course;
    const value = input.value;
    const isValid = value === "" || (Number(value) >= 0 && Number(value) <= 100);
    input.classList.toggle("border-red-500", !isValid);
    const outcome = document.querySelector(`[data-course-outcome="${course}"]`);
    if (outcome && !inputs[course].absent && value !== "" && !getGradeForMarks(value)) {
      outcome.textContent = "Enter 0–100";
      outcome.className = "ml-2 text-xs font-semibold text-red-700";
    }
  }
}

renderCourseRows();
document.addEventListener("input", updateResults);
document.addEventListener("change", updateResults);
updateResults();
