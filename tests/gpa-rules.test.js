import assert from "node:assert/strict";
import test from "node:test";
import { calculateGpa, getGradeForMarks, LEVELS } from "../src/gpa-rules.js";

function completeInputs(marks = 40) {
  const inputs = {};
  for (const level of LEVELS) {
    for (const course of level.courses) {
      inputs[course.code] = course.type === "enhancement"
        ? { marks: "40" }
        : { marks: String(marks) };
    }
  }
  return inputs;
}

test("handbook grade boundaries map to the right grade points", () => {
  assert.deepEqual(getGradeForMarks(85), { grade: "A+", minimum: 85, points: 4 });
  assert.deepEqual(getGradeForMarks(84), { grade: "A", minimum: 70, points: 4 });
  assert.deepEqual(getGradeForMarks(40), { grade: "C", minimum: 40, points: 2 });
  assert.deepEqual(getGradeForMarks(24), { grade: "E", minimum: 0, points: 0 });
  assert.equal(getGradeForMarks(""), null);
  assert.equal(getGradeForMarks(101), null);
});

test("minimum passing grades qualify for the standard 2025 diploma and degree rules", () => {
  const result = calculateGpa(completeInputs(), {
    startYear: "2020",
    completionYear: "2025"
  });
  assert.equal(result.expectedCredits, 90);
  assert.equal(result.overallGpa, 2);
  assert.equal(result.levels[0].canProgress, true);
  assert.equal(result.levels[1].canProgress, true);
  assert.equal(result.ditEligible, true);
  assert.equal(result.hditEligible, true);
  assert.equal(result.degreeEligible, true);
  assert.equal(result.withinClassTimeLimit, true);
});

test("repeated passes are capped at C for class GPA, not the entered course GPA", () => {
  const inputs = completeInputs(85);
  inputs.IT5106.repeated = true;
  const result = calculateGpa(inputs);
  assert.equal(result.overallGpa, 4);
  assert.ok(result.overallClassGpa < result.overallGpa);
});

test("the selected Level III optional course is the only optional course counted", () => {
  const inputs = completeInputs(70);
  const result = calculateGpa(inputs, { selectedOptional: "IT6506" });
  assert.equal(result.levels[2].expectedCredits, 30);
  assert.equal(result.expectedCredits, 90);
  assert.equal(result.selectedOptional, "IT6506");
});

test("blank marks remain pending while an explicit absence is evaluated as a zero", () => {
  const inputs = completeInputs();
  inputs.IT1106.marks = "";
  const pending = calculateGpa(inputs);
  assert.equal(pending.levels[0].complete, false);
  assert.equal(pending.ditEligible, null);

  inputs.IT1106.absent = true;
  const absent = calculateGpa(inputs);
  assert.equal(absent.levels[0].complete, true);
  assert.equal(absent.levels[0].canProgress, false);
  assert.equal(absent.levels[0].hasGradeBelowD, true);
});

test("lateral-entry class-award time limits use their shorter handbook window", () => {
  const result = calculateGpa(completeInputs(85), {
    entryRoute: "level2",
    startYear: "2020",
    completionYear: "2025"
  });
  assert.equal(result.degreeEligible, true);
  assert.equal(result.allowedYears, 4);
  assert.equal(result.withinClassTimeLimit, false);
  assert.equal(result.classEligible, false);
});
