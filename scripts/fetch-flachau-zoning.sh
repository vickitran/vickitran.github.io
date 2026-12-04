#!/bin/bash
# Downloads Land Salzburg's zoning polygons (Flächenwidmung, INSPIRE land use service) around Flachau.
# Usage: bash scripts/fetch-flachau-zoning.sh <empty output folder>
# The box covers the whole municipality plus bits of its neighbours; the prep script clips to the boundary.
# The service returns at most 1000 polygons per request, so this pages until a page comes back short.
set -euo pipefail

out="$1"
mkdir -p "$out"
if [ -n "$(ls -A "$out")" ]; then
	echo "$out is not empty" >&2
	exit 1
fi

layer='https://service.salzburg.gv.at/arcgis/rest/services/Inspire/Bodennutzung_Inspire_Land_Salzburg/MapServer/0/query'
box='13.335,47.200,13.492,47.406' # west,south,east,north in WGS84

page=0
while true; do
	file="$out/zoning-$page.geojson"
	curl --fail --silent --show-error --max-time 120 -G "$layer" \
		--data-urlencode "geometry=$box" \
		--data-urlencode 'geometryType=esriGeometryEnvelope' \
		--data-urlencode 'inSR=4326' \
		--data-urlencode 'spatialRel=esriSpatialRelIntersects' \
		--data-urlencode 'outFields=OBJECTID,specificLandUse,hilucsLandUse,beginLifeSpanVersion,datasetlink' \
		--data-urlencode 'outSR=4326' \
		--data-urlencode 'orderByFields=OBJECTID' \
		--data-urlencode "resultOffset=$((page * 1000))" \
		--data-urlencode 'resultRecordCount=1000' \
		--data-urlencode 'f=geojson' \
		-o "$file"
	count=$(python3 -I -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["features"]))' "$file")
	echo "page $page: $count polygons"
	if [ "$count" -lt 1000 ]; then
		break
	fi
	page=$((page + 1))
done
