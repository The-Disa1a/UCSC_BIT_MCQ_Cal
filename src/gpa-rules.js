export const GRADE_SCALE = [
  { grade: "A+", minimum: 85, points: 4.0 },
  { grade: "A", minimum: 70, points: 4.0 },
  { grade: "A-", minimum: 65, points: 3.7 },
  { grade: "B+", minimum: 60, points: 3.3 },
  { grade: "B", minimum: 55, points: 3.0 },
  { grade: "B-", minimum: 50, points: 2.7 },
  { grade: "C+", minimum: 45, points: 2.3 },
  { grade: "C", minimum: 40, points: 2.0 },
  { grade: "C-", minimum: 35, points: 1.7 },
  { grade: "D+", minimum: 30, points: 1.3 },
  { grade: "D", minimum: 25, points: 1.0 },
  { grade: "E", minimum: 0, points: 0.0 }
];

export const LEVELS = [
  {
    id: "level1",
    name: "Level I",
    courses: [
      { code: "IT1106", name: "Information Systems", semester: "1", credits: 4, type: "gpa" },
      { code: "IT1206", name: "Computer Systems", semester: "1", credits: 3, type: "gpa" },
      { code: "IT1306", name: "Free and Open Source Software for Personal Computing", semester: "1", credits: 3, type: "gpa" },
      { code: "IT1406", name: "Introduction to Programming", semester: "1", credits: 4, type: "gpa" },
      { code: "IT1506", name: "Fundamentals of Mathematics", semester: "1", credits: 1, type: "gpa" },
      { code: "EN2106", name: "Communication Skills I", semester: "2", credits: 2, type: "enhancement" },
      { code: "IT2106", name: "Mathematics for Computing I", semester: "2", credits: 3, type: "gpa" },
      { code: "IT2206", name: "Fundamentals of Software Engineering", semester: "2", credits: 4, type: "gpa" },
      { code: "IT2306", name: "Database Systems", semester: "2", credits: 4, type: "gpa" },
      { code: "IT2406", name: "Web Application Development I", semester: "2", credits: 4, type: "gpa" }
    ]
  },
  {
    id: "level2",
    name: "Level II",
    courses: [
      { code: "EN3106", name: "Communication Skills II", semester: "3", credits: 2, type: "enhancement" },
      { code: "IT3106", name: "Object Oriented Analysis & Design", semester: "3", credits: 3, type: "gpa" },
      { code: "IT3206", name: "Data Structures and Algorithms", semester: "3", credits: 3, type: "gpa" },
      { code: "IT3306", name: "Data Management Systems", semester: "3", credits: 3, type: "gpa" },
      { code: "IT3406", name: "Web Application Development II", semester: "3", credits: 4, type: "gpa" },
      { code: "IT4106", name: "User Experience Design", semester: "4", credits: 3, type: "gpa" },
      { code: "IT4206", name: "Enterprise Application Development", semester: "4", credits: 4, type: "gpa" },
      { code: "IT4306", name: "Information Technology Project Management", semester: "4", credits: 3, type: "gpa" },
      { code: "IT4406", name: "Agile Software Development", semester: "4", credits: 4, type: "gpa" },
      { code: "IT4506", name: "Computer Networks", semester: "4", credits: 3, type: "gpa" }
    ]
  },
  {
    id: "level3",
    name: "Level III",
    courses: [
      { code: "EN5106", name: "Fundamentals of Management & Entrepreneurship", semester: "5", credits: 0, type: "enhancement" },
      { code: "IT5106", name: "Software Development Project", semester: "5 & 6", credits: 8, type: "gpa", project: true },
      { code: "IT5206", name: "Professional Practice", semester: "5", credits: 3, type: "gpa" },
      { code: "IT5306", name: "Principles of Information Security", semester: "5", credits: 3, type: "gpa" },
      { code: "IT5406", name: "Systems & Network Administration", semester: "5", credits: 3, type: "gpa" },
      { code: "IT5506", name: "Mathematics for Computing II", semester: "5", credits: 3, type: "optional" },
      { code: "EN6106", name: "Emerging Topics in Information Technology", semester: "6", credits: 0, type: "enhancement" },
      { code: "IT6206", name: "Software Quality Assurance", semester: "6", credits: 3, type: "gpa" },
      { code: "IT6306", name: "Mobile Application Development", semester: "6", credits: 4, type: "gpa" },
      { code: "IT6406", name: "Network Security and Audit", semester: "6", credits: 3, type: "gpa" },
      { code: "IT6506", name: "e-Business Technologies", semester: "6", credits: 3, type: "optional" }
    ]
  }
];

export function getGradeForMarks(value) {
  if (value === "" || value === null || value === undefined) return null;
  const marks = Number(value);
  if (!Number.isFinite(marks) || marks < 0 || marks > 100) return null;
  return GRADE_SCALE.find(item => marks >= item.minimum);
}

function getCourseResult(course, input = {}) {
  if (course.type === "enhancement") {
    if (input.absent) return { complete: true, pass: false, grade: "Incomplete" };
    const marks = input.marks === "" || input.marks === undefined ? NaN : Number(input.marks);
    if (!Number.isFinite(marks) || marks < 0 || marks > 100) return { complete: false };
    return { complete: true, pass: marks >= 40, grade: marks >= 40 ? "PASS" : "FAIL" };
  }

  if (input.absent) {
    return {
      complete: true,
      grade: "AB / not registered",
      gradePoint: 0,
      classGradePoint: 0,
      repeated: false
    };
  }
  const grade = getGradeForMarks(input.marks);
  if (!grade) return { complete: false };
  const repeated = Boolean(input.repeated);
  return {
    complete: true,
    grade: grade.grade,
    gradePoint: grade.points,
    classGradePoint: repeated ? Math.min(grade.points, 2.0) : grade.points,
    repeated
  };
}

function evaluateLevel(level, inputs, selectedOptional) {
  const courses = level.courses.filter(course =>
    course.type !== "optional" || course.code === selectedOptional
  );
  const results = courses.map(course => ({
    course,
    result: getCourseResult(course, inputs[course.code])
  }));
  const gpaResults = results.filter(item =>
    item.course.type === "gpa" || item.course.type === "optional"
  );
  const enhancementResults = results.filter(item => item.course.type === "enhancement");
  const expectedCredits = gpaResults.reduce((sum, item) => sum + item.course.credits, 0);
  const entered = gpaResults.filter(item => item.result.complete);
  const enteredCredits = entered.reduce((sum, item) => sum + item.course.credits, 0);
  const gradePoints = entered.reduce(
    (sum, item) => sum + item.result.gradePoint * item.course.credits,
    0
  );
  const classPoints = entered.reduce(
    (sum, item) => sum + item.result.classGradePoint * item.course.credits,
    0
  );
  const complete = entered.length === gpaResults.length
    && enhancementResults.every(item => item.result.complete);
  const allEnhancementsPass = enhancementResults.every(item =>
    item.result.complete && item.result.pass
  );
  const creditsAtCOrAbove = entered.reduce(
    (sum, item) => sum + (item.result.gradePoint >= 2 ? item.course.credits : 0),
    0
  );
  const hasGradeBelowD = entered.some(item => item.result.gradePoint < 1);
  const project = results.find(item => item.course.project);
  const gpa = enteredCredits ? gradePoints / enteredCredits : null;
  const classGpa = enteredCredits ? classPoints / enteredCredits : null;
  const canProgress = complete
    ? gpa >= 2 && creditsAtCOrAbove >= 20 && allEnhancementsPass && !hasGradeBelowD
    : null;
  const earnsDiploma = complete
    ? gpaResults.every(item => item.result.gradePoint >= 2) && allEnhancementsPass
    : null;

  return {
    id: level.id,
    name: level.name,
    courses: results,
    complete,
    expectedCredits,
    enteredCredits,
    creditsAtCOrAbove,
    gpa,
    classGpa,
    allEnhancementsPass: enhancementResults.every(item => item.result.complete)
      ? allEnhancementsPass
      : null,
    hasGradeBelowD,
    canProgress,
    earnsDiploma,
    projectGradePoint: project && project.result.complete ? project.result.gradePoint : null
  };
}

export function calculateGpa(inputs, options = {}) {
  const selectedOptional = options.selectedOptional || "IT5506";
  const levels = LEVELS.map(level => evaluateLevel(level, inputs, selectedOptional));
  const allLevelsComplete = levels.every(level => level.complete);
  const enteredCredits = levels.reduce((sum, level) => sum + level.enteredCredits, 0);
  const expectedCredits = levels.reduce((sum, level) => sum + level.expectedCredits, 0);
  const weightedGpaPoints = levels.reduce((sum, level) =>
    sum + level.courses.reduce((levelSum, item) =>
      levelSum + (item.result.complete && item.course.type !== "enhancement"
        ? item.result.gradePoint * item.course.credits
        : 0), 0), 0);
  const weightedClassPoints = levels.reduce((sum, level) =>
    sum + level.courses.reduce((levelSum, item) =>
      levelSum + (item.result.complete && item.course.type !== "enhancement"
        ? item.result.classGradePoint * item.course.credits
        : 0), 0), 0);
  const overallGpa = enteredCredits ? weightedGpaPoints / enteredCredits : null;
  const overallClassGpa = enteredCredits ? weightedClassPoints / enteredCredits : null;
  const level3 = levels[2];
  const degreeEligible = allLevelsComplete
    ? expectedCredits >= 90
      && levels.every(level => level.expectedCredits >= 30 && level.creditsAtCOrAbove >= 20)
      && overallGpa >= 2
      && level3.projectGradePoint >= 2
      && levels.every(level => !level.hasGradeBelowD && level.allEnhancementsPass)
    : null;
  const entryRoute = options.entryRoute || "regular";
  const allowedYears = { regular: 6, level2: 4, level3: 2 }[entryRoute] || 6;
  const startYear = Number(options.startYear);
  const completionYear = Number(options.completionYear);
  const hasYears = options.startYear !== "" && options.startYear !== null && options.startYear !== undefined
    && options.completionYear !== "" && options.completionYear !== null && options.completionYear !== undefined
    && Number.isInteger(startYear) && Number.isInteger(completionYear);
  const durationYears = hasYears ? completionYear - startYear + 1 : null;
  const withinClassTimeLimit = hasYears ? durationYears > 0 && durationYears <= allowedYears : null;
  const className = overallClassGpa === null ? null
    : overallClassGpa >= 3.7 ? "First Class"
      : overallClassGpa >= 3.3 ? "Second Class (Upper Division)"
        : overallClassGpa >= 3.0 ? "Second Class (Lower Division)"
          : null;
  const classEligible = degreeEligible === null
    ? null
    : !degreeEligible
      ? false
      : withinClassTimeLimit === null
        ? null
        : withinClassTimeLimit && className !== null;

  return {
    levels,
    allLevelsComplete,
    enteredCredits,
    expectedCredits,
    overallGpa,
    overallClassGpa,
    degreeEligible,
    className,
    classEligible,
    withinClassTimeLimit,
    durationYears,
    allowedYears,
    ditEligible: levels[0].earnsDiploma,
    hditEligible: levels[0].earnsDiploma === null || levels[1].earnsDiploma === null
      ? null
      : levels[0].earnsDiploma && levels[1].earnsDiploma,
    selectedOptional
  };
}
