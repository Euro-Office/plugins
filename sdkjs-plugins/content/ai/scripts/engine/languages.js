// SPDX-FileCopyrightText: Euro-Office contributors
// SPDX-License-Identifier: AGPL-3.0-only

// The user's own languages, for the lists of target languages (the
// "Translate" menu and the summarization window): the language of the document
// and that of the interface.
(function(window)
{
	function baseCode(tag) {
		return String(tag || "").split(/[-_]/)[0].toLowerCase();
	}

	// Name of the language `code` in the language `locale`, "" if unknown.
	function getName(code, locale) {
		try {
			let name = new Intl.DisplayNames([locale], { type : "language", fallback : "none" }).of(code) || "";
			return name.charAt(0).toUpperCase() + name.slice(1);
		} catch (e) {
			return "";
		}
	}

	// documentLang is the answer of GetDocumentLang. Spreadsheets have no
	// language and always answer en-US, so it is ignored there.
	// Returns [{ value, nameEn, nameLocale, nameUI }], the document's first.
	function getOwn(documentLang) {
		let info = window.Asc.plugin.info;
		let codes = [info.editorType === "cell" ? "" : baseCode(documentLang), baseCode(info.lang)];
		return codes.filter(function(code, i) {
			return code && codes.indexOf(code) === i && getName(code, "en");
		}).map(function(code) {
			return { value : code, nameEn : getName(code, "en"), nameLocale : getName(code, code), nameUI : getName(code, baseCode(info.lang) || "en") };
		});
	}

	window.AILanguages = {
		baseCode : baseCode,
		getOwn : getOwn
	};

})(window);
