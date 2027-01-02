// SPDX-FileCopyrightText: Euro-Office contributors
// SPDX-License-Identifier: AGPL-3.0-only
//
// Which translations/helpers file the tool names are loaded from.

import { describe, test, expect } from "vitest";
import { createSandbox } from "../lib/sandbox.js";

describe("tool name translations", () => {
	async function load(lang) {
		const sandbox = createSandbox({ Asc: { plugin: { info: { lang } } } });
		sandbox.load("scripts/engine/storage.js");
		const files = [];
		sandbox.ctx.AI.loadResourceAsText = async (url) => {
			files.push(url.split("/").pop());
			return url.endsWith("langs.json") ? '["de-DE", "ja-JA", "sr-Cyrl-RS", "sr-Latn-RS"]' : "{}";
		};
		await sandbox.ctx.AI.loadHelperTranslations();
		return files[1];
	}

	test.each([["de-DE", "de-DE.json"], ["de-AT", "de-DE.json"], ["ja", "ja-JA.json"], ["ja-JP", "ja-JA.json"], ["sr-Latn-RS", "sr-Latn-RS.json"], ["fi-FI", undefined], ["en-GB", undefined]])("%s", async (lang, file) => {
		expect(await load(lang)).toBe(file);
	});
});
