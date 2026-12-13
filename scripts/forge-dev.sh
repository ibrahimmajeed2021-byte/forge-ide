#!/usr/bin/env bash
#
# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.

set -e

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

if [[ "${1:-}" == "--disposable" ]]; then
	shift
	for argument in "$@"; do
		case "${argument%%=*}" in
			--)
				break
				;;
			--user-data-dir|--extensions-dir|--shared-data-dir|--agent-plugins-dir|--extensions-download-dir|--agents-user-data-dir|--agents-extensions-dir|--crash-reporter-directory|--logsPath|--use-inmemory-secretstorage|--no-use-inmemory-secretstorage)
				printf 'The disposable profile owns this option: %s\n' "${argument%%=*}" >&2
				exit 2
				;;
		esac
	done

	profile=$(mktemp -d "${TMPDIR:-/tmp}/forge-ide-test.XXXXXXXX")
	export VSCODE_PORTABLE="$profile"
	unset VSCODE_EXTENSIONS VSCODE_AGENT_PLUGINS
	printf 'Disposable Forge profile: %s\n' "$VSCODE_PORTABLE" >&2
	exec "$repo_root/scripts/code.sh" --new-window --use-inmemory-secretstorage "$@"
fi

exec "$repo_root/scripts/code.sh" "$@"
