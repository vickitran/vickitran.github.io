#!/bin/bash
# Downloads every accommodation page in the Flachau tourism board's directory (flachau.com).
# Usage: bash scripts/fetch-flachau-listings.sh <empty output folder>
# The list of pages comes from the board's own sitemap, de/provider.xml. Each page is saved as
# <kind>--<slug>.html, where <kind> is the directory's folder (hotel, bauernhof, privatzimmer ...).
# One page a second, so the download takes about eight minutes.
set -euo pipefail

out="$1"
mkdir -p "$out"
if [ -n "$(ls -A "$out")" ]; then
	echo "$out is not empty" >&2
	exit 1
fi

agent='flachau-map-prep/1.0 (personal blog chart)'
curl --fail --silent --show-error --max-time 60 -A "$agent" -o "$out/provider.xml" \
	https://www.flachau.com/de/provider.xml

urls=$(python3 -I -c '
import re, sys
xml = open(sys.argv[1], encoding="utf-8").read()
urls = re.findall(r"<loc>\s*(https://www\.flachau\.com/de/flachau/unterkuenfte/[^<\s]+\.html)\s*</loc>", xml)
if not urls:
    raise SystemExit("No accommodation pages in the sitemap")
print("\n".join(sorted(set(urls))))
' "$out/provider.xml")
total=$(echo "$urls" | wc -l | tr -d ' ')
echo "$total accommodation pages in the sitemap"

n=0
while read -r url; do
	kind=$(echo "$url" | sed -E 's#.*/unterkuenfte/([^/]+)/[^/]+$#\1#')
	slug=$(basename "$url")
	file="$out/$kind--$slug"
	if [ -e "$file" ]; then
		echo "Two pages would share $file" >&2
		exit 1
	fi
	# A listing taken down since the sitemap was written is noted in failed.txt, not skipped silently.
	if ! curl --fail --silent --show-error --max-time 60 -A "$agent" -o "$file" "$url"; then
		echo "$url" >>"$out/failed.txt"
		rm -f "$file"
	fi
	n=$((n + 1))
	if [ $((n % 50)) -eq 0 ]; then echo "$n of $total"; fi
	sleep 1
done <<<"$urls"
failed=0
if [ -e "$out/failed.txt" ]; then failed=$(wc -l <"$out/failed.txt" | tr -d ' '); fi
echo "done: $((n - failed)) pages saved, $failed failed (listed in failed.txt)"
