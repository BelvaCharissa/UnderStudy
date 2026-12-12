import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

/** Constants whose text is translated where it is shown, e.g. t(step.title). */
const SHOWN_LATER = new Set(["title", "body", "label", "hint", "note", "description", "subject", "points"]);
const CONSTANTS = /^(FEATURES|STEPS|SOURCES|GOALS|TOPIC_WORD|STATUS_LABEL|DIFFICULTY_LABEL|QUESTION_TYPE_LABEL|STARTERS|SUGGESTED)$/;

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
    const p = path.join(dir, f.name);
    return f.isDirectory() ? (f.name === "server" || f.name === "api" ? [] : files(p)) : /\.tsx?$/.test(f.name) ? [p] : [];
  });
}

/** Every English text the interface can show. */
export function interfaceTexts(root = "src") {
  const keys = new Set();
  const add = (n) => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && n.text.trim() && keys.add(n.text);
  for (const file of files(root)) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (n, inConstant) => {
      if (ts.isCallExpression(n) && n.expression.getText() === "t") {
        const each = (a) => (ts.isConditionalExpression(a) ? (each(a.whenTrue), each(a.whenFalse)) : ts.isBinaryExpression(a) ? each(a.right) : add(a));
        if (n.arguments[0]) each(n.arguments[0]);
      }
      // Error messages are thrown in English and translated when they are shown.
      if (ts.isNewExpression(n) && /Error$/.test(n.expression.getText()) && n.arguments?.[0]) n.arguments.forEach(add);
      if (ts.isVariableDeclaration(n) && CONSTANTS.test(n.name.getText())) inConstant = /WORD|LABEL/.test(n.name.getText()) ? "all" : "some";
      if (inConstant && ts.isPropertyAssignment(n)) {
        const name = n.name.getText();
        if (inConstant === "all" || SHOWN_LATER.has(name)) add(n.initializer);
        if (name === "points") n.initializer.elements?.forEach(add);
      }
      if (file.endsWith("gamification.ts") && ts.isCallExpression(n) && n.expression.getText() === "badge") n.arguments.slice(1, 3).forEach(add);
      if (file.endsWith("gamification.ts") && ((ts.isPropertyAssignment(n) && n.name.getText() === "title") || ts.isConditionalExpression(n))) (ts.isPropertyAssignment(n) ? [n.initializer] : [n.whenTrue, n.whenFalse]).forEach(add);
      if (file.endsWith("speech.ts") && ts.isCallExpression(n) && n.expression.getText() === "setError") n.arguments.forEach((a) => ts.isConditionalExpression(a) && (add(a.whenTrue), add(a.whenFalse)));
      if (file.endsWith("ui.tsx") && ts.isPropertyAssignment(n) && /^(pdf|text|web|photo|sample)$/.test(n.name.getText())) add(n.initializer);
      if (file.endsWith("plan.ts") && ts.isPropertyAssignment(n) && n.name.getText() === "title") add(n.initializer);
      if (file.endsWith("sample.ts") && ts.isCallExpression(n) && n.expression.getText() === "t") add(n.arguments[1]);
      ts.forEachChild(n, (c) => visit(c, inConstant));
    };
    visit(source, null);
  }
  return [...keys].filter((k) => /[A-Za-z]{2}/.test(k) && !/^(t\d+|https?:.*)$/.test(k));
}
