// SPDX-FileCopyrightText: Euro-Office contributors
// SPDX-License-Identifier: AGPL-3.0-only
//
// The user's own languages (document and interface) in the "Translate" menu
// and the summarization window.

import { describe, test, expect } from "vitest";
import { JSDOM } from "jsdom";
import { createAgent } from "../lib/agent.js";
import { readPluginFile } from "../lib/sandbox.js";

const FIXED = ["English", "French", "German", "Chinese", "Japanese", "Russian", "Korean", "Spanish", "Italian"];

describe("translate menu", () => {
	async function languages(editorType, documentLang, lang) {
		const agent = await createAgent({ editorType, lang, open: false, fake: { methods: { GetDocumentLang: () => documentLang } } });
		return agent.contextMenu.filter((b) => b.parent && b.parent.text === "Translate").map((b) => [b.text, b.data]);
	}
	const fixed = FIXED.map((name) => [name, name]);

	test.each([
		["document and interface in the same language", "word", "da-DK", "da-DA", [["Dansk", "Danish"]]],
		["an English document, Danish interface", "word", "en-US", "da-DK", [["Dansk", "Danish"]]],
		["the document's language comes first", "slide", "sv-SE", "da-DK", [["Svensk", "Swedish"], ["Dansk", "Danish"]]],
		["languages of the fixed list are not repeated", "word", "de-AT", "fr-FR", []],
		["spreadsheets use the interface language", "cell", "nl-NL", "da-DK", [["Dansk", "Danish"]]],
		["an unknown document language is left out", "word", "0x1234", "en-US", []]
	])("%s", async (name, editorType, documentLang, lang, own) => {
		expect(await languages(editorType, documentLang, lang)).toEqual([...own, ...fixed]);
	});
});

describe("summarization window", () => {
	function open(editorType, documentLang, lang) {
		const { window } = new JSDOM(readPluginFile("summarization.html"), { runScripts: "outside-only" });
		window.Asc = { plugin: {
			info: { editorType, lang }, attachEvent() {}, sendToPlugin() {}, tr: (s) => s,
			executeMethod: (name, args, callback) => callback(documentLang)
		} };
		for (const file of ["vendor/jquery/jquery-3.7.1.min.js", "vendor/select2-4.0.6-rc.1/dist/js/select2.js", "scripts/engine/languages.js", "scripts/summarization.js"])
			window.eval(readPluginFile(file));
		window.Asc.plugin.init();
		const select = window.document.getElementById("target-lang-cmb");
		return { selected: select.selectedOptions[0].textContent, options: [...select.options].map((o) => o.textContent) };
	}

	test("offers and selects the document's language", () => {
		const { selected, options } = open("word", "da-DK", "en-US");
		expect(selected).toBe("Dansk – Danish");
		expect(options).toHaveLength(FIXED.length + 1);
	});

	test("keeps the fixed entry for a listed language", () => {
		const { selected, options } = open("word", "de-AT", "en-US");
		expect(selected).toBe("Deutsch – German");
		expect(options).toHaveLength(FIXED.length);
	});

	test("spreadsheets select the interface language", () => {
		expect(open("cell", "en-US", "da-DK").selected).toBe("Dansk – Danish");
	});
});
