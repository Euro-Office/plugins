// SPDX-FileCopyrightText: Euro-Office contributors
// SPDX-License-Identifier: AGPL-3.0-only
//
// "Translate" in spreadsheets: each selected text cell is sent and written on
// its own, so formats, formulas and numbers survive.

import { describe, test, expect } from "vitest";
import { createAgent } from "../lib/agent.js";
import { createWorkbook } from "../fakes/cell.js";

async function setup(spec, { reply, selectedText = "", edit } = {}) {
	const fake = createWorkbook(spec);
	Object.assign(fake.methods, { GetVersion: () => "9.3.0", GetSelectedText: () => selectedText, GetSelectedContent: () => "" });
	const agent = await createAgent({ editorType: "cell", fake });
	const log = [];
	agent.ctx.AI.Request.create = () => ({
		modelUI: { name: "Fake", provider: "FakeProvider", id: "fake-1" },
		model: { id: "fake-1" },
		async chatRequest(prompt) {
			log.push(["chatRequest", prompt]);
			if (edit) edit(fake);
			return reply;
		}
	});
	agent.ctx.Asc.Library.PasteText = async (text) => { log.push(["PasteText", text]); };
	agent.ctx.Asc.Library.SendError = async (text) => { log.push(["SendError", text]); };
	const translate = () => agent.ctx.AIContextMenu.runOneShotAction(agent.ctx.AIContextMenu.TRANSLATE_ACTION, "English");
	return { agent, fake, log, translate, sheet: fake.sheet("Sheet1") };
}

describe("translate cells", () => {
	test("writes each text cell and leaves formulas, empty and hidden cells alone", async () => {
		const t = await setup({
			sheets: { Sheet1: [["Hej", { v: "Hej", f: "=A1" }], ["Skjult", "Skjult"], ["", "Verden"]] },
			selection: "A1:C3"
		}, { reply: "```json\n[\"Hello\", \"World\"]\n```" });
		t.sheet.hiddenRows.add(1);
		t.sheet.cell("A1").numFmt = "@";
		await t.translate();
		expect(t.log).toEqual([["chatRequest", t.agent.ctx.Asc.Prompts.getTranslateCellsPrompt(["Hej", "Verden"], "English")]]);
		expect(t.sheet.cell("A1")).toEqual({ value: "Hello", formula: null, numFmt: "@" });
		expect(t.sheet.formula("B1")).toBe("=A1");
		expect(t.sheet.value("A2")).toBe("Skjult");
		expect(t.sheet.value("B3")).toBe("World");
	});

	test("is one undo step", async () => {
		const t = await setup({ sheets: { Sheet1: [["Hej"], ["Verden"]] }, selection: "A1:A2" }, { reply: '["Hello", "World"]' });
		await t.translate();
		for (const name of ["StartAction", "EndAction"])
			expect(t.agent.host.methodCalls(name).filter((c) => c.args[0] === "GroupActions")).toHaveLength(1);
	});

	test("reads several and overlapping ranges once, and whole columns up to the last used row", async () => {
		const t = await setup({ sheets: { Sheet1: [["a", "b"], ["c", "d"]] }, selection: "A:A,A1:B1" }, { reply: '["1a", "1c", "1b"]' });
		await t.translate();
		expect(t.log[0][1]).toContain('["a","c","b"]');
		expect([t.sheet.value("A1"), t.sheet.value("A2"), t.sheet.value("B1"), t.sheet.value("B2")]).toEqual(["1a", "1c", "1b", "d"]);
	});

	test("a translation that looks like a formula stays text", async () => {
		const t = await setup({ sheets: { Sheet1: [["lig"]] } }, { reply: '["=equal"]' });
		await t.translate();
		expect(t.sheet.cell("A1")).toMatchObject({ value: "=equal", formula: null });
	});

	test("a cell edited while the model works keeps the edit", async () => {
		const t = await setup({ sheets: { Sheet1: [["Hej"], ["Verden"]] }, selection: "A1:A2" }, {
			reply: '["Hello", "World"]',
			edit: (fake) => fake.sheet("Sheet1").GetRange("A1").SetValue("Ny")
		});
		await t.translate();
		expect([t.sheet.value("A1"), t.sheet.value("A2")]).toEqual(["Ny", "World"]);
	});

	test.each([["not JSON", "Hello World"], ["a text too few", '["Hello"]'], ["an empty text", '["Hello", ""]']])("%s changes nothing and shows an error", async (name, reply) => {
		const t = await setup({ sheets: { Sheet1: [["Hej"], ["Verden"]] }, selection: "A1:A2" }, { reply });
		await t.translate();
		expect(t.log[1]).toEqual(["SendError", "Something went wrong"]);
		expect([t.sheet.value("A1"), t.sheet.value("A2")]).toEqual(["Hej", "Verden"]);
	});

	test("without text cells nothing is sent", async () => {
		const t = await setup({ sheets: { Sheet1: [[{ v: "3", f: "=1+2" }]] } }, { reply: "[]" });
		await t.translate();
		expect(t.log).toEqual([]);
	});

	test("text in a shape or in the cell editor is still pasted", async () => {
		const t = await setup({ sheets: { Sheet1: [["Hej"]] } }, { reply: "Shape text", selectedText: "Figurtekst" });
		await t.translate();
		expect(t.log[0][1]).toBe(t.agent.ctx.Asc.Prompts.getTranslatePrompt("Figurtekst", "English"));
		expect(t.log[1]).toEqual(["PasteText", "Shape text"]);
		expect(t.sheet.value("A1")).toBe("Hej");
	});

	test("a selected drawing does not translate the cells behind it", async () => {
		const t = await setup({ sheets: { Sheet1: [["Hej"]] } }, { reply: '["Hello"]' });
		t.sheet.selectedDrawings = [{}];
		await t.translate();
		expect(t.log).toEqual([]);
	});
});
