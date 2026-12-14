#!/bin/bash
# Licensed under the MIT License. See License.txt in the project root for license information.

set -euo pipefail

repo=$(cd -- "$(dirname -- "$0")/.." && pwd -P)
bundle_name='Forge IDE.app'
bundle_id='io.github.ibrahimmajeed2021-byte.forge-ide'

fail() {
	printf '%s\n' "$*" >&2
	exit 1
}

usage() {
	fail "Usage: $0 build | install APP [--destination DIRECTORY] [--replace]"
}

check_space() {
	local directory=$1 required_kib=$2 available_kib
	available_kib=$(/bin/df -Pk "$directory" | /usr/bin/awk 'NR == 2 { print $4 }')
	[[ $available_kib =~ ^[0-9]+$ ]] || fail "Cannot measure available storage in $directory"
	(( available_kib >= required_kib )) || fail "Insufficient storage in $directory ($available_kib KiB available, $required_kib KiB required)."
}

plist_value() {
	/usr/libexec/PlistBuddy -c "Print :$2" "$1/Contents/Info.plist"
}

verify_bundle() {
	local app=$1
	[[ $(plist_value "$app" CFBundleIdentifier) == "$bundle_id" ]] || fail "Unexpected bundle identifier in $app"
	[[ $(plist_value "$app" CFBundleExecutable) == 'Forge IDE' ]] || fail "Unexpected executable in $app"
	[[ $(/usr/bin/lipo -archs "$app/Contents/MacOS/Forge IDE") == arm64 ]] || fail "Expected an ARM64 Forge executable in $app"
	/usr/bin/codesign --verify --deep --strict "$app"
}

check_replacement() {
	local target=$1 running
	[[ -d $target && ! -L $target && $(plist_value "$target" CFBundleIdentifier) == "$bundle_id" ]] || fail "Refusing to replace a non-Forge application at $target"
	running=$(/usr/bin/osascript -l JavaScript - "$target" <<'JXA'
ObjC.import('AppKit');
function run([bundlePath]) {
	const applications = $.NSWorkspace.sharedWorkspace.runningApplications;
	for (let index = 0; index < applications.count; index++) {
		const url = applications.objectAtIndex(index).bundleURL;
		if (url && ObjC.unwrap(url.path) === bundlePath) {
			return 'running';
		}
	}
	return 'stopped';
}
JXA
	) || fail 'Unable to check whether the installed Forge IDE is running.'
	[[ $running == stopped ]] || fail "Quit the Forge IDE application at $target before replacing it."
}

build_app() {
	local required_node required_pnpm version output app plist
	cd -- "$repo"
	required_node=$(<.nvmrc)
	[[ $(node --version) == "v$required_node" && $(node -p process.arch) == arm64 ]] || fail "Use native ARM64 Node.js $required_node."
	required_pnpm=$(node -p 'require("./package.json").packageManager.split("@")[1]')
	[[ $(pnpm --version) == "$required_pnpm" ]] || fail "Use pnpm $required_pnpm."
	[[ -x node_modules/.bin/gulp ]] || fail 'Prepare the pinned workspace dependencies before packaging.'
	check_space "$repo" $((8 * 1024 * 1024))
	check_space "${TMPDIR:-/private/tmp}" $((2 * 1024 * 1024))
	version=$(node -p 'require("./product.json").forgeVersion')
	[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail 'Invalid Forge version in product.json.'
	/bin/mkdir -p .build/forge-macos
	output=$(/usr/bin/mktemp -d "$repo/.build/forge-macos/arm64.XXXXXXXX")
	printf 'Package workspace %s\n' "$output"
	FORGE_MACOS_PACKAGE_DIR="$output" pnpm run gulp vscode-darwin-arm64-min
	app="$output/$bundle_name"
	plist="$app/Contents/Info.plist"
	/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $version" "$plist"
	/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $version" "$plist"
	/usr/bin/codesign --force --deep --sign - --timestamp=none "$app"
	verify_bundle "$app"
	printf 'Built %s\n' "$app"
	/usr/bin/du -sh "$app"
}

install_app() {
	(( $# >= 1 )) || usage
	local app=$1 applications="$HOME/Applications" replace=0
	local target staging backup='' size_kib
	shift
	while (( $# )); do
		case $1 in
			--destination)
				(( $# >= 2 )) || usage
				applications=$2
				shift 2
				;;
			--replace) replace=1; shift ;;
			*) usage ;;
		esac
	done
	[[ -d $app && ! -L $app ]] || fail "Expected an application directory at $app"
	app=$(cd -- "$app" && pwd -P)
	verify_bundle "$app"
	/bin/mkdir -p -- "$applications"
	applications=$(cd -- "$applications" && pwd -P)
	target="$applications/$bundle_name"
	[[ $app != "$target" ]] || fail "Forge is already installed at $target"
	if [[ -e $target || -L $target ]]; then
		(( replace )) || fail "An application already exists at $target. Quit Forge and use --replace only if you want to keep the current bundle as a backup and install this build."
		check_replacement "$target"
	fi
	size_kib=$(/usr/bin/du -sk "$app" | /usr/bin/awk '{ print $1 }')
	check_space "$applications" $((size_kib + 128 * 1024))
	staging=$(/usr/bin/mktemp -d "$applications/.forge-install.XXXXXXXX")
	printf 'Staging the verified copy in %s\n' "$staging"
	/usr/bin/ditto "$app" "$staging/$bundle_name"
	verify_bundle "$staging/$bundle_name"
	if (( replace )) && [[ -e $target || -L $target ]]; then
		check_replacement "$target"
		backup=$(/usr/bin/mktemp -d "$applications/.forge-previous.XXXXXXXX")
		/bin/mv -- "$target" "$backup/"
		printf 'Previous app retained at %s\n' "$backup/$bundle_name"
	fi
	if ! /bin/mv -n -- "$staging/$bundle_name" "$applications/" || [[ -e $staging/$bundle_name ]]; then
		if [[ -n $backup ]]; then
			/bin/mv -n -- "$backup/$bundle_name" "$applications/" || true
		fi
		fail "Could not publish the staged copy. Inspect $staging and the previous app location printed above."
	fi
	/bin/rmdir -- "$staging"
	printf 'Installed %s\n' "$target"
}

[[ $(/usr/bin/uname -s) == Darwin && $(/usr/bin/uname -m) == arm64 ]] || fail 'Run this script natively on Apple Silicon macOS.'
case ${1:-} in
	build) (( $# == 1 )) || usage; build_app ;;
	install) shift; install_app "$@" ;;
	*) usage ;;
esac
