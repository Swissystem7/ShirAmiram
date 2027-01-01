/* ShirAmiram generated cover art.
   The games used to hotlink YouTube thumbnail images — real album
   artwork, which is third-party IP, served from YouTube's image
   servers in breach of their terms. A cover is now drawn by the
   browser from code alone, in the app's own cover language (the
   ShirAmiram Originals, e.g. Hold the Light): a gradient whose hue
   derives from the song id, a sun disc, and the green stripe band
   along the bottom. No image files, no network requests. Song and
   artist names stay as text — facts, not artwork. */
(function (root) {
	"use strict";

	function hueFor(id) {
		if (typeof id === "string") {
			var h = 5381;
			for (var i = 0; i < id.length; i++) h = ((h << 5) + h + id.charCodeAt(i)) >>> 0;
			return h % 360;
		}
		return ((Number(id) || 0) * 47) % 360;
	}

	function backgroundFor(id) {
		var h = hueFor(id);
		var h2 = (h + 40) % 360;
		var sun = (h + 50) % 360;
		return (
			"radial-gradient(circle at 24% 30%, hsla(" +
			sun +
			", 90%, 80%, .95) 0 11%, hsla(" +
			sun +
			", 90%, 80%, 0) 12.5%), " +
			"repeating-linear-gradient(180deg, rgba(11,17,12,.30) 0 4px, rgba(11,17,12,0) 4px 9px) 0 100% / 100% 34% no-repeat, " +
			"linear-gradient(155deg, hsl(" +
			h +
			", 52%, 58%), hsl(" +
			h2 +
			", 58%, 36%))"
		);
	}

	var api = { hueFor: hueFor, backgroundFor: backgroundFor };
	if (typeof module !== "undefined" && module.exports) module.exports = api;
	root.ShirAmiramCover = api;
})(typeof window !== "undefined" ? window : globalThis);
