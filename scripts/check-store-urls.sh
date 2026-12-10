#!/bin/sh
# SPDX-FileCopyrightText: Euro-Office contributors
# SPDX-License-Identifier: Apache-2.0
#
# Fails if the plugin store loads anything from ONLYOFFICE services, a plugin page
# loads the v1 helpers from onlyoffice.github.io, a store plugin uses the ONLYOFFICE
# proxy, or a link to this repo still points at the old master branch.
# Docs (*.md), third-party code (vendor/, licenses/) and dev tests (.dev/) are not checked.
cd "$(dirname "$0")/.." || exit 1
if grep -rnE 'onlyoffice\.github\.io|plugins-services\.onlyoffice\.com|github\.com/ONLYOFFICE' store \
	--exclude-dir=vendor --exclude-dir=licenses --exclude='*.md'; then
	echo 'store/ references ONLYOFFICE services, see above' >&2
	exit 1
fi
if grep -rn --include='*.html' '//onlyoffice\.github\.io/sdkjs-plugins/' sdkjs-plugins/content; then
	echo 'plugin pages load helpers from onlyoffice.github.io, use relative paths to sdkjs-plugins/v1/' >&2
	exit 1
fi
for name in $(sed -n 's/.*"name": *"\([^"]*\)".*/\1/p' store/config.json); do
	if grep -rln --exclude-dir=.dev 'plugins-services\.onlyoffice\.com' "sdkjs-plugins/content/$name"; then
		echo "store/config.json lists $name, which uses the ONLYOFFICE proxy" >&2
		exit 1
	fi
done
if grep -rn 'Euro-Office/plugins/tree/master' store sdkjs-plugins; then
	echo 'links point at the old master branch, use main' >&2
	exit 1
fi
