#!/usr/bin/env node
// Fastest Nested JSON Flattener to Dotted CSV (make.fun bounty entry).
//
// Input: a JSON array of objects. Nested plain objects are flattened
// with '.'-joined keys (a.b.c); arrays are kept as compact JSON
// strings; null / missing fields become empty strings. Output: CSV
// with all unique column names sorted lexicographically as the header
// row, input row order preserved, RFC 4180 quoting for fields that
// contain commas, quotes or newlines.
//
// In the grading sandbox the program reads /input/<id>.in and writes
// /output/<id>.out; locally it reads stdin and writes stdout (or a
// file path given as the first argument).
//
// Speed notes: column paths are interned in a trie keyed by object
// key, so the dotted name of a column is built once per distinct
// path instead of once per row, and rows store integer column ids.
// Traversal is iterative, so deeply nested objects cannot overflow
// the call stack. Standard library only, no network.

import fs from "node:fs";

const NEEDS_QUOTE = /[",\n\r]/;

function quote(field) {
  return NEEDS_QUOTE.test(field)
    ? '"' + field.replaceAll('"', '""') + '"'
    : field;
}

function solve(text) {
  const data = JSON.parse(text);
  const rowsIn = Array.isArray(data) ? data : [data];

  // Column trie: node = { id, name, children: Map<key, node> }.
  // The root has id -1; every leaf column gets a sequential id.
  const colNames = [];
  // Two different paths can spell the same column name
  // ({"a":{"b":1}} vs {"a.b":2}); they are one column, so leaf ids
  // are deduplicated by full name.
  const colIdByName = new Map();
  const root = { id: -1, name: "", children: new Map() };

  const rows = new Array(rowsIn.length);

  // Explicit DFS stack of frames (parallel arrays), visiting leaves
  // in document order. That makes a later duplicate column (e.g.
  // {"a":{"b":1},"a.b":2}) win over an earlier one, matching what a
  // recursive flatten-into-an-object reference implementation does.
  const stackObj = [];
  const stackNode = [];
  const stackKeys = [];
  const stackIdx = [];

  for (let r = 0; r < rowsIn.length; r++) {
    const rowObj = rowsIn[r];
    const cells = []; // flat [colId, stringValue, colId, stringValue, ...]
    rows[r] = cells;
    if (rowObj === null || typeof rowObj !== "object" || Array.isArray(rowObj)) {
      continue;
    }
    stackObj.length = 0;
    stackNode.length = 0;
    stackKeys.length = 0;
    stackIdx.length = 0;
    stackObj.push(rowObj);
    stackNode.push(root);
    stackKeys.push(Object.keys(rowObj));
    stackIdx.push(0);
    while (stackObj.length > 0) {
      const top = stackObj.length - 1;
      const keys = stackKeys[top];
      const idx = stackIdx[top];
      if (idx >= keys.length) {
        stackObj.pop();
        stackNode.pop();
        stackKeys.pop();
        stackIdx.pop();
        continue;
      }
      stackIdx[top] = idx + 1;
      const key = keys[idx];
      const node = stackNode[top];
      let child = node.children.get(key);
      if (child === undefined) {
        child = {
          id: -1,
          name: node === root ? key : node.name + "." + key,
          children: new Map(),
        };
        node.children.set(key, child);
      }
      const value = stackObj[top][key];
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        stackObj.push(value);
        stackNode.push(child);
        stackKeys.push(Object.keys(value));
        stackIdx.push(0);
      } else {
        if (child.id === -1) {
          let id = colIdByName.get(child.name);
          if (id === undefined) {
            id = colNames.length;
            colNames.push(child.name);
            colIdByName.set(child.name, id);
          }
          child.id = id;
        }
        cells.push(
          child.id,
          value === null
            ? ""
            : typeof value === "string"
              ? value
              : Array.isArray(value)
                ? JSON.stringify(value)
                : String(value),
        );
      }
    }
  }

  const nCols = colNames.length;
  const order = new Array(nCols);
  for (let i = 0; i < nCols; i++) order[i] = i;
  order.sort((a, b) => (colNames[a] < colNames[b] ? -1 : colNames[a] > colNames[b] ? 1 : 0));
  const pos = new Array(nCols);
  for (let i = 0; i < nCols; i++) pos[order[i]] = i;

  const lines = new Array(rows.length + 1);
  const header = new Array(nCols);
  for (let i = 0; i < nCols; i++) header[i] = quote(colNames[order[i]]);
  lines[0] = header.join(",");

  for (let r = 0; r < rows.length; r++) {
    const fields = new Array(nCols).fill("");
    const cells = rows[r];
    for (let i = 0; i < cells.length; i += 2) {
      fields[pos[cells[i]]] = quote(cells[i + 1]);
    }
    lines[r + 1] = fields.join(",");
  }
  return lines.join("\n") + "\n";
}

function main() {
  let names = [];
  try {
    names = fs
      .readdirSync("/input")
      .filter((name) => {
        try {
          return fs.statSync("/input/" + name).isFile();
        } catch {
          return false;
        }
      })
      .sort();
  } catch {
    names = [];
  }
  if (names.length > 0) {
    fs.mkdirSync("/output", { recursive: true });
    for (const name of names) {
      const result = solve(fs.readFileSync("/input/" + name, "utf8"));
      const stem = name.endsWith(".in") ? name.slice(0, -3) : name;
      fs.writeFileSync("/output/" + stem + ".out", result);
    }
  } else if (process.argv[2]) {
    process.stdout.write(solve(fs.readFileSync(process.argv[2], "utf8")));
  } else {
    process.stdout.write(solve(fs.readFileSync(0, "utf8")));
  }
}

main();
