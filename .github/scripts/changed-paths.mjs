// Prints "true" when a changed file matches the given path patterns, else "false".
// Changed files come on stdin, one per line. Patterns use the workflow `paths`
// syntax: `*` stays inside one folder, `**` crosses folders, a leading `!`
// excludes, and the last pattern that matches a file decides.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function toRegExp(glob) {
  var source = glob
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\0")
    .replace(/\*/g, "[^/]*")
    .replace(/\0/g, ".*");
  return new RegExp("^" + source + "$");
}

export function touches(files, patterns) {
  var rules = patterns.map(function (pattern) {
    var exclude = pattern.startsWith("!");
    return { exclude, regExp: toRegExp(exclude ? pattern.slice(1) : pattern) };
  });
  return files.some(function (file) {
    var included = false;
    for (var rule of rules) {
      if (rule.regExp.test(file)) {
        included = !rule.exclude;
      }
    }
    return included;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  var files = readFileSync(0, "utf8").split("\n").filter(Boolean);
  process.stdout.write(String(touches(files, process.argv.slice(2))));
}
