# [Whale Grid](https://coolcode.ca/whalegrid/)

By Jeffrey Dyer

Follow Atlantic right whale fishery notices. Explore which areas were named in closures, reopenings and other changes during the season.

<!-- coolcode:guide -->
Choose a notice with several actions and compare the grid codes for each. Check the original notice for effective times and affected gear. Always use current DFO directions.
<!-- /coolcode:guide -->

## Sources and interpretation

Adapted from Fisheries and Oceans Canada’s [Atlantic right whale notice index](https://www.dfo-mpo.gc.ca/fisheries-peches/commercial-commerciale/atl-arc/narw-bnan/index-eng.html) and linked notices. This is an independent historical explorer. Use current orders and official navigation products for operational decisions.

## What is covered

The initial December 24, 2026 capture includes 83 notices from March 26 to November 16, 343 named grid codes and 78 fishing track maps. Thirty-five notices contain multiple types of action. Categories can overlap. A heading’s named codes can represent whole or partial areas. A revocation affecting a larger area may omit individual grid codes. The 2026 October 8 heading lacks its first action verb. The notice body confirms a temporary prohibition. The CSV review field records this correction.

The archive preserves the publication date, indexed actions and codes, original URLs, retrieval times and checksums. In notice JSON, starts contains only recognized “will commence on” blocks, including previously announced timings repeated in later annexes. Its initial 72 entries are not unique events. Read the notice for detailed gear rules, local exceptions and actual revocation times. Publication, detection, gear removal and reopening can all occur on different dates.

Full GPX fishing track segments appear as ordered longitude and latitude pairs at six decimal places with adjacent duplicate points removed. These are the files attached to the complete notice and can include previously announced areas. Track segments are extracted independently of waypoint metadata because some files have duplicate end tags or invalid outer XML. We do not join segments, construct grid polygons or infer closure durations. The browser view rounds to four decimals, deduplicates shared segments and uses an equirectangular projection. Vessel-routing documents are indexed separately without a fishing map.

The shoreline is adapted from [Natural Earth 1:10m land](https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_land.zip), public domain. The simplified exterior rings in captures/coast.json are clipped to west 68.5°, east 55.5° west longitude and latitude 42–52° N. Polygons below 0.003 square degrees are omitted and outlines simplified to 0.011 degrees.

## Extending the archive

Run `python3 refresh.py` with Python 3.11+ and curl. Check daily in season. Changed indexes retain separate filenames and retrieval manifests. New notices are checked once by default. Run `python3 refresh.py --revisit` to detect edits to old pages and attachments on the rolling index. Matching hashes reuse prior records. No raw notice prose is redistributed. Update KINDS in refresh.py and the labels in app.js when a new notice type appears. Update the archive date filter only after reviewing earlier years for different terminology. Recheck projection bounds for new areas.

Run `python3 build.py` offline to merge historical indexes, retain records that have rolled off and use the latest archived annotation per URL. For an offline index replay run `python3 refresh.py --source index.html --out replay` with the saved DFO index. That command does not fetch attachments and uses the file modification time.


## Expand or customize

The website runs locally in the visitor's browser. Public files live in web/. The site's shared navigation and anonymous aggregate counters receive no selected values. The [public dataset](https://coolcode.ca/whalegrid/data.json) is a JSON export of the same values used for the display. See [the last successful check](https://coolcode.ca/whalegrid/status.json) for the UTC check time. Observation dates and report editions are separate.

Use Python 3.12 on Linux with curl, zoneinfo, Node 24 and the packages in requirements.txt if present. From a clean checkout run the following commands.

```sh
if test -f requirements.txt; then python3 -m pip install -r requirements.txt; fi
python3 scripts/sources.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

For an offline build use the committed evidence and run only python3 scripts/build.py. To add a source, extend the appropriate parser and its domain checks, register a new program in collection.json if necessary, and update build.py and web/app.js to handle both the older and expanded data. Run scripts/sources.py to validate the extraction and rebuild the export. Do not edit saved editions. Review new classifications and suppression flags, inspect the diff, run the tests and commit the validated data with the code.

The refresh workflow checks daily at the UTC schedule in .github/workflows/refresh.yml. Its manual dispatch repeats the same check. Each validated run adds a dated receipt in checks/. An unrecognized edition, download error or failed test stops the workflow before the archive commit or Pages upload. The separate guard covers the collector and its own schedule. Update the hub operations inventory alongside any schedule change. Push main for GitHub Pages with Actions as the source. PRs only build and check. Never commit dist/.
