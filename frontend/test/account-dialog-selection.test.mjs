import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Exercise the real page with controlled directory responses, without deleting
// accounts or requiring a signed-in browser. Matches the existing hook-test setup.
function loadPage() {
  const slots = [];
  let cursor = 0;
  const account = { id: "42", fullName: "Test Student", email: "student@example.test" };
  let accounts = [account];
  const source = readFileSync(new URL("../src/features/admin/pages/AccountManagementPage.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  const modules = {
    react: { useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], value => { slots[index] = value; }];
    } },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "../hooks/useAccounts": { __esModule: true, default: () => ({ accounts, refetch() {} }) },
  };
  new Function("require", "exports", "window", code)(
    name => modules[name] ?? { __esModule: true, default: name.split("/").pop() },
    exports, { location: { search: "?search=student" } },
  );
  return {
    account,
    setAccounts(value) { accounts = value; },
    render() { cursor = 0; return exports.default(); },
  };
}

function find(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) {
    const result = find(child, predicate);
    if (result) return result;
  }
}
const modal = tree => find(tree, node => node.type === "AccountDetailsModal");
const search = tree => find(tree, node => node.type === "input" && node.props.type === "search");

for (const closingAction of ["onClose", "onDeleted"]) {
  test(`directory refresh cannot dismiss/reopen confirmation; ${closingAction} clears selection`, () => {
    const page = loadPage();
    const table = find(page.render(), node => node.type === "DataTable");
    const actions = table.props.columns.find(column => column.key === "actions").render(page.account);
    find(actions, node => node.type === "button").props.onClick();

    let tree = page.render();
    assert.equal(modal(tree).props.account.id, page.account.id);
    assert.equal(search(tree).props.disabled, true);
    search(tree).props.onChange({ target: { value: "autofilled-admin@example.test" } });
    assert.equal(search(page.render()).props.value, "student");

    page.setAccounts([]);
    tree = page.render();
    assert.equal(modal(tree).props.account.id, page.account.id, "keep the selected target when it leaves the results");
    modal(tree).props[closingAction]();
    assert.equal(modal(page.render()), undefined);
    page.setAccounts([page.account]);
    tree = page.render();
    assert.equal(modal(tree), undefined, "returning search results must not reopen a closed dialog");
    assert.equal(search(tree).props.disabled, false);
  });
}
