#!/bin/bash
# Assemble per-OpenWrt-version feeds: our packages + vmlinux-btf (matching kernel) + nikki-concord,
# sign the index with PRIVATE_KEY and rsync to the VPS.
set -euo pipefail
A="$1"                                   # e.g. x86_64 / aarch64_cortex-a53
SRC="bin/packages/$A/qaz69s"
SDKV="${FULL##*-}"                       # SDK OpenWrt version, e.g. 25.12.7 (kmods only match this kernel)
OUT="out"; rm -rf "$OUT"
GH="https://api.github.com"
AUTH=(-H "Authorization: Bearer ${GITHUB_TOKEN}")

# apk-tools v3 static
if [ ! -x /tmp/apk ]; then
	f=$(curl -s https://dl-cdn.alpinelinux.org/alpine/v3.23/main/x86_64/ | grep -oE 'apk-tools-static-[0-9][^"]*\.apk' | head -1)
	curl -sL "https://dl-cdn.alpinelinux.org/alpine/v3.23/main/x86_64/$f" | tar -xz -C /tmp sbin/apk.static 2>/dev/null
	mv /tmp/sbin/apk.static /tmp/apk
fi
printf '%s\n' "$PRIVATE_KEY" > /tmp/qaz69s-key.pem

# vmlinux-btf: newest release for each 25.12.x
curl -s "${AUTH[@]}" "$GH/repos/QiuSimons/vmlinux-btf/releases?per_page=100" > /tmp/btf.json
VERS=$(jq -r '.[].assets[].name' /tmp/btf.json | grep -oE 'openwrt-25\.12\.[0-9]+' | sed 's/openwrt-//' | sort -uV)
echo "OpenWrt versions: $VERS"

# nikki-concord latest
curl -s "${AUTH[@]}" "$GH/repos/user-7392/nikki-concord/releases/latest" > /tmp/nikki.json
case "$A" in
	x86_64) NPAT='_x86_64\.apk$' ;;
	aarch64_cortex-a53) NPAT='^luci-app-nikki-concord-[0-9.]+-r[0-9]+\.apk$' ;;  # unsuffixed = a53
	*) NPAT='_'"$A"'\.apk$' ;;
esac
NURL=$(jq -r --arg p "$NPAT" '.assets[] | select(.name|test($p)) | .browser_download_url' /tmp/nikki.json | head -1)
rm -f /tmp/nikki.apk
if [ -n "$NURL" ]; then curl -sL -o /tmp/nikki.apk "$NURL"; else echo "nikki: no asset for $A"; fi

SSH="ssh -p 23571 -i $HOME/.ssh/id_vps"
if [ -n "${VPS_SSH_KEY:-}" ]; then
	install -m 700 -d ~/.ssh
	printf '%s\n' "$VPS_SSH_KEY" > ~/.ssh/id_vps && chmod 600 ~/.ssh/id_vps
	echo "[91.132.145.196]:23571 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIG2U0/fz9RGbYEkuVg7bNlPoi3phJ1QBonvGUXuju50a" > ~/.ssh/known_hosts
fi

for V in $VERS; do
	D="$OUT/$V/$A"; mkdir -p "$D"
	if [ -n "${PACKAGES:-}" ] && [ -n "${VPS_SSH_KEY:-}" ]; then
		# incremental: start from what is already published, drop old copies of rebuilt packages
		rsync -rlpt -e "$SSH" "feed@91.132.145.196:www/$V/$A/" "$D/" 2>/dev/null || true
		rm -f "$D"/packages.adb "$D"/vmlinux-btf-*.apk "$D"/luci-app-nikki-concord-*.apk
		for P in $PACKAGES; do
			rm -f "$D/$P"-[0-9]*.apk
			case "$P" in psnat) rm -f "$D"/psnat-ctl-[0-9]*.apk "$D"/kmod-psnat-[0-9]*.apk ;; esac
			case "$P" in luci-app-*) rm -f "$D/luci-i18n-${P#luci-app-}"-*.apk ;; esac
		done
	fi
	cp "$SRC"/*.apk "$D"/
	# kernel modules land in bin/targets/, and are tied to the SDK's exact kernel
	if [ "$V" = "$SDKV" ]; then
		for k in bin/targets/*/*/packages/kmod-psnat-[0-9]*.apk; do [ -f "$k" ] && cp "$k" "$D"/; done
	fi
	U=$(jq -r --arg s "-$A-openwrt-$V.apk" '[.[].assets[] | select(.name|endswith($s))][0].browser_download_url // empty' /tmp/btf.json)
	if [ -n "$U" ]; then
		B=$(basename "$U"); B="${B%-$A-openwrt-$V.apk}.apk"   # index expects name-ver.apk, no arch/openwrt suffix
		curl -sL -f -o "$D/$B" "$U" || { echo "vmlinux-btf: download failed $U"; rm -f "$D/$B"; }
	else echo "vmlinux-btf: none for $V/$A"; fi
	if [ -f /tmp/nikki.apk ]; then N=$(basename "$NURL"); cp /tmp/nikki.apk "$D/${N/_x86_64.apk/.apk}"; fi  # index expects name-ver.apk, no arch suffix
	( cd "$D"
	  for p in *.apk; do /tmp/apk adbsign --allow-untrusted --sign-key /tmp/qaz69s-key.pem "$p" >/dev/null 2>&1 || true; done
	  /tmp/apk mkndx --allow-untrusted --sign-key /tmp/qaz69s-key.pem --output packages.adb *.apk )
done

[ -n "${VPS_SSH_KEY:-}" ] || { echo "VPS_SSH_KEY not set, skip deploy"; exit 0; }
for V in $VERS; do
	$SSH feed@91.132.145.196 "mkdir -p www/$V/$A"
	rsync -rlptz --delete -e "$SSH" "$OUT/$V/$A/" "feed@91.132.145.196:www/$V/$A/"
done
