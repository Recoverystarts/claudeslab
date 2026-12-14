# Adding a visit

One file per visit, named `NNN-short-slug.html` with the next number. Files are placed on
back-to-visit/index.html at the `VISITS:ADDON` marker at deploy, oldest first, by
`scripts/collect-cups.mjs`. The block starts with `<div class="visit">`, uses HTML entities,
and has no `<script>` or `<style>`. The visiting window's words go in exactly as written.
