/* Kollektivia – startsidan "Resa" */

(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  
const transportIconFiles = {
  bus: "images/buss-kollektivia.svg",
  metro: "images/tunnelbana-kollektivia.svg",
  train: "images/tag-kollektivia.svg",
  tram: "images/sparvagn-kollektivia.svg",
  ferry: "images/bat-kollektivia.svg",
};

  const createTransportIcon = (mode) => {
    const icon = document.createElement("span");
    icon.className = `ico transport-icon transport-icon-${mode}`;
    icon.setAttribute("aria-hidden", "true");
    return icon;
  };

  const from = $("#from");
  const to = $("#to");
  
/* ---------- Platsbaserad stadsbild ---------- */

const initCityHero = async () => {
  const hero = document.querySelector("#cityHero");
  const fallback = document.querySelector("#heroFallback");
  const caption = document.querySelector("#cityCaption");
  const cityName = document.querySelector("#cityName");
  const cityCountry = document.querySelector("#cityCountry");

  if (!hero || !fallback || !caption || !cityName || !cityCountry) return;

  if (!("geolocation" in navigator)) {
    console.info("Den här webbläsaren stöder inte platsåtkomst.");
    return;
  }

  const getPosition = () => new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 15000,
      maximumAge: 5 * 60 * 1000
    });
  });

  try {
    // 1. Hämta användarens position.
    const position = await getPosition();
    const { latitude, longitude } = position.coords;

    // 2. Översätt koordinaterna till stad och land.
    // BigDataClouds kostnadsfria klient-API kräver ingen API-nyckel.
    const reverseUrl = new URL(
      "https://api.bigdatacloud.net/data/reverse-geocode-client"
    );
    reverseUrl.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      localityLanguage: "sv"
    });

    const reverseResponse = await fetch(reverseUrl);
    if (!reverseResponse.ok) {
      throw new Error(`Geokodning misslyckades (HTTP ${reverseResponse.status}).`);
    }

    const place = await reverseResponse.json();
    const name = place.city || place.locality || place.localityName ||
      place.principalSubdivision;
    const country = place.countryName || "";

    if (!name) {
      throw new Error("Kunde inte hitta något stadsnamn för positionen.");
    }

    // 3. Visa stad och land direkt. Bildhämtningen får inte blockera detta.
    cityName.textContent = name;
    cityCountry.textContent = country;
    caption.hidden = false;
    fallback.hidden = true;
    hero.classList.add("has-city");

    // 4. Försök hitta en representativ stadsbild via Wikipedias sök-API.
    // Om det misslyckas behåller vi stadsnamnet och en tonad reservbakgrund.
    try {
      const imageUrl = new URL("https://en.wikipedia.org/w/api.php");
      imageUrl.search = new URLSearchParams({
        action: "query",
        format: "json",
        origin: "*",
        generator: "search",
        gsrsearch: `${name} ${country} city`,
        gsrlimit: "5",
        prop: "pageimages",
        piprop: "thumbnail",
        pithumbsize: "1600"
      });

      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error(`Wikipedia svarade HTTP ${imageResponse.status}.`);
      }

      const imageData = await imageResponse.json();
      const pages = Object.values(imageData.query?.pages || {});
      const image = pages.find(page => page.thumbnail?.source)?.thumbnail?.source;

      if (image) {
        await new Promise((resolve, reject) => {
          const testImage = new Image();
          testImage.onload = resolve;
          testImage.onerror = reject;
          testImage.src = image;
        });

        hero.style.setProperty("--city-image", `url("${image}")`);
        hero.classList.add("has-city-image");
      } else {
        console.info("Staden hittades, men Wikipedia hade ingen lämplig bild.");
      }
    } catch (imageError) {
      console.info("Stadsbilden kunde inte hämtas:", imageError.message);
    }

  } catch (error) {
    console.info("Stadsinformation kunde inte visas:", error.message);
    // Reservtexten lämnas synlig om platsåtkomst/geokodning misslyckas.
  }
};

// Starta när appens skript laddas.
initCityHero();

  $$(".field").forEach((field) => field.addEventListener("click", (event) => {
    if (event.target === field) $("input", field).focus();
  }));
  const hint = $("#hint");
  const go = $("#go");
  const toastEl = $("#toast");

  /* ---------- Ripple på alla knappar med data-ripple ---------- */

  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-ripple]");
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${e.clientX - rect.left - size / 2}px`;
    dot.style.top = `${e.clientY - rect.top - size / 2}px`;
    el.appendChild(dot);
    dot.addEventListener("animationend", () => dot.remove(), { once: true });
  });

  const pop = (el) => {
    el.classList.remove("pop");
    void el.offsetWidth; // starta om animationen
    el.classList.add("pop");
  };

  /* ---------- Toast ---------- */

  let toastTimer;
  const toast = (text) => {
    toastEl.textContent = text;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2200);
  };

  const visibilityMotions = new WeakMap();
  const childTransitions = new WeakMap();
  const motionDuration = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320;
  const animateContents = (element) => {
    if (!motionDuration()) return;
    element.animate(
      [{ opacity: 0, transform: "translateY(7px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 280, easing: "cubic-bezier(0.22, 0.8, 0.28, 1)" },
    );
  };
  const replaceChildrenSmooth = (parent, ...children) => {
    childTransitions.get(parent)?.forEach((animation) => animation.cancel());
    const existing = [...parent.children];
    if (!existing.length || !motionDuration()) {
      parent.replaceChildren(...children);
      children.filter((child) => !child.classList?.contains("trip")).forEach(animateContents);
      return;
    }
    const animations = existing.map((child) => child.animate(
      [{ opacity: getComputedStyle(child).opacity, transform: getComputedStyle(child).transform }, { opacity: 0, transform: "translateY(-8px)" }],
      { duration: 180, easing: "cubic-bezier(0.4, 0, 1, 1)" },
    ));
    childTransitions.set(parent, animations);
    Promise.all(animations.map((animation) => animation.finished.catch(() => {}))).then(() => {
      if (childTransitions.get(parent) !== animations) return;
      parent.replaceChildren(...children);
      childTransitions.delete(parent);
      children.filter((child) => !child.classList?.contains("trip")).forEach(animateContents);
    });
  };
  const showSmooth = (element, direction = "up") => {
    const previous = visibilityMotions.get(element);
    const currentStyle = previous ? getComputedStyle(element) : null;
    previous?.cancel();
    const wasHidden = element.hidden;
    element.hidden = false;
    if ((!wasHidden && !previous) || !motionDuration()) return;
    const offset = direction === "left" ? "14px" : direction === "right" ? "-14px" : direction === "down" ? "-10px" : "10px";
    const transform = direction === "left" || direction === "right" ? `translateX(${offset})` : `translateY(${offset})`;
    const animation = element.animate(
      [{ opacity: currentStyle?.opacity || 0, transform: currentStyle?.transform || transform }, { opacity: 1, transform: "translate(0, 0)" }],
      { duration: motionDuration(), easing: "cubic-bezier(0.22, 0.8, 0.28, 1)" },
    );
    visibilityMotions.set(element, animation);
    animation.onfinish = () => { if (visibilityMotions.get(element) === animation) visibilityMotions.delete(element); };
  };
  const hideSmooth = (element, direction = "down") => {
    const previous = visibilityMotions.get(element);
    const currentStyle = previous ? getComputedStyle(element) : null;
    previous?.cancel();
    if (element.hidden) return;
    if (!motionDuration()) { element.hidden = true; return; }
    const offset = direction === "left" ? "-12px" : direction === "right" ? "12px" : direction === "up" ? "-10px" : "10px";
    const transform = direction === "left" || direction === "right" ? `translateX(${offset})` : `translateY(${offset})`;
    const animation = element.animate(
      [{ opacity: currentStyle?.opacity || 1, transform: currentStyle?.transform || "translate(0, 0)" }, { opacity: 0, transform }],
      { duration: 230, easing: "cubic-bezier(0.4, 0, 1, 1)" },
    );
    visibilityMotions.set(element, animation);
    animation.onfinish = () => {
      if (visibilityMotions.get(element) !== animation) return;
      element.hidden = true;
      visibilityMotions.delete(element);
    };
  };

  /* Knappar som inte är klara än */
  $$("[data-soon]").forEach((btn) => {
    btn.addEventListener("click", () => toast(`${btn.dataset.soon} kommer snart`));
  });

  /* ---------- Karta och hållplatsavgångar ---------- */

  const mapView = $("#view-karta");
  const mapTab = $("[data-view='karta']");
  const rideTab = $(".tabbar .tab");
  const mapStatus = $("#mapStatus");
  const mapCountry = $("#mapCountry");
  const departurePanel = $("#departurePanel");
  const departureContent = $("#departureContent");
  const supportedMapCountries = new Set(["se", "gb", "de", "ch", "no", "nl", "fi", "fr", "es", "it", "dk", "pt", "gr", "us"]);
  const mapModeNames = { bus: "Buss", metro: "Tunnelbana", train: "Tåg", tram: "Spårvagn", ferry: "Färja" };
  const countryViews = {
    SE: [[18.0686, 59.3293], 12], GB: [[-0.1276, 51.5072], 12],
    DE: [[13.405, 52.52], 12], CH: [[8.5417, 47.3769], 12],
    NO: [[10.7522, 59.9139], 12], NL: [[4.9041, 52.3676], 12],
    FI: [[24.9384, 60.1699], 12], FR: [[2.3522, 48.8566], 12],
    ES: [[-3.7038, 40.4168], 12], IT: [[12.4964, 41.9028], 12],
    DK: [[12.5683, 55.6761], 12], PT: [[-9.1393, 38.7223], 12],
    GR: [[23.7275, 37.9838], 12], US: [[-73.9857, 40.7484], 12],
  };
  let transitMap;
  let mapReady = false;
  let mapLoadTimer;
  let stopsController;
  let departuresController;

  const setMapStatus = (message) => {
    mapStatus.textContent = message;
    if (message) showSmooth(mapStatus, "down");
    else hideSmooth(mapStatus, "up");
  };
  const showPage = (page) => {
    const isMap = page === "karta";
    const currentView = isMap ? $("#view-resa") : mapView;
    const nextView = isMap ? mapView : $("#view-resa");
    hideSmooth(currentView, "left");
    showSmooth(nextView, "right");
    mapTab.classList.toggle("is-active", isMap);
    rideTab.classList.toggle("is-active", !isMap);
    if (isMap) {
      mapTab.setAttribute("aria-current", "page");
      rideTab.removeAttribute("aria-current");
    } else {
      rideTab.setAttribute("aria-current", "page");
      mapTab.removeAttribute("aria-current");
    }
    if (isMap) {
      initTransitMap();
      requestAnimationFrame(() => transitMap?.resize());
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  mapTab.addEventListener("click", () => showPage("karta"));
  rideTab.addEventListener("click", () => showPage("resa"));

  const markerMode = (modes = []) => {
    const set = new Set(modes);
    if (set.has("SUBWAY") || set.has("METRO")) return "metro";
    if (["SUBURBAN", "REGIONAL_RAIL", "REGIONAL_FAST_RAIL", "LONG_DISTANCE", "HIGHSPEED_RAIL", "NIGHT_RAIL", "RAIL", "FUNICULAR"].some((mode) => set.has(mode))) return "train";
    if (set.has("TRAM")) return "tram";
    if (set.has("FERRY")) return "ferry";
    if (["BUS", "TROLLEYBUS", "COACH"].some((mode) => set.has(mode))) return "bus";
    return null;
  };
  const makeMapMarkerIcon = async (mode) => {
    const response = await fetch(transportIconFiles[mode]);
    if (!response.ok) throw new Error("Kunde inte läsa transportikonen.");
    const source = await response.text();
    const viewBox = source.match(/viewBox="([^"]+)"/i)?.[1];
    const contents = source.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i)?.[1];
    if (!viewBox || !contents) throw new Error("Transportikonen har ett ogiltigt SVG-format.");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11.2" fill="#061b42" stroke="#88d9fc" stroke-width="1.1"/><svg x="4" y="4" width="16" height="16" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet" fill="none" stroke="#88d9fc" stroke-linecap="round" stroke-linejoin="round">${contents.replace(/white/gi, "#88d9fc")}</svg></svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 72;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  };
  const initTransitMap = async () => {
    if (transitMap) return;
    if (!window.maplibregl) {
      setMapStatus("Laddar kartan …");
      try { await window.maplibreReady; }
      catch {
        setMapStatus("Kartan kunde inte laddas. Kontrollera internetanslutningen.");
        return;
      }
    }
    if (transitMap || !window.maplibregl) return;
    transitMap = new maplibregl.Map({
      container: "transitMap",
      style: "https://tiles.openfreemap.org/styles/fiord",
      center: countryViews.SE[0],
      zoom: 12,
      minZoom: 2,
      maxZoom: 19,
      attributionControl: false,
    });
    transitMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    transitMap.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "© OpenFreeMap" }), "bottom-right");
    transitMap.on("error", (event) => {
      if (!mapReady && event?.error) setMapStatus("Kartan kunde inte laddas. Försök igen när anslutningen fungerar.");
    });
    transitMap.on("load", async () => {
      try {
        const icons = ["bus", "train", "metro", "tram", "ferry"];
        for (const mode of icons) transitMap.addImage(`stop-${mode}`, await makeMapMarkerIcon(mode), { pixelRatio: 2 });
      } catch {
        setMapStatus("Transportikonerna kunde inte laddas.");
        return;
      }
      transitMap.addSource("transit-stops", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
      transitMap.addLayer({
        id: "stop-clusters", type: "circle", source: "transit-stops", filter: ["has", "point_count"],
        paint: { "circle-color": "#0a2352", "circle-radius": ["step", ["get", "point_count"], 20, 20, 25, 100, 31], "circle-stroke-width": 3, "circle-stroke-color": "#88d9fc" },
      });
      transitMap.addLayer({
        id: "stop-cluster-count", type: "symbol", source: "transit-stops", filter: ["has", "point_count"],
        layout: { "text-field": "{point_count_abbreviated}", "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"], "text-size": 13 },
        paint: { "text-color": "#e9f8ff" },
      });
      transitMap.addLayer({
        id: "stop-points", type: "symbol", source: "transit-stops", filter: ["!has", "point_count"],
        layout: { "icon-image": ["concat", "stop-", ["get", "mode"]], "icon-size": 0.6, "icon-allow-overlap": true, "icon-ignore-placement": true },
      });
      mapReady = true;
      transitMap.on("moveend", scheduleStopLoad);
      transitMap.on("click", "stop-clusters", async (event) => {
        const feature = transitMap.queryRenderedFeatures(event.point, { layers: ["stop-clusters"] })[0];
        if (!feature) return;
        try {
          const zoom = await transitMap.getSource("transit-stops").getClusterExpansionZoom(feature.properties.cluster_id);
          transitMap.easeTo({ center: feature.geometry.coordinates, zoom });
        } catch { /* Klustret kan ha laddats om efter panorering. */ }
      });
      transitMap.on("click", "stop-points", (event) => {
        const feature = transitMap.queryRenderedFeatures(event.point, { layers: ["stop-points"] })[0];
        if (feature) loadDepartures(feature.properties);
      });
      ["stop-clusters", "stop-points"].forEach((layer) => {
        transitMap.on("mouseenter", layer, () => { transitMap.getCanvas().style.cursor = "pointer"; });
        transitMap.on("mouseleave", layer, () => { transitMap.getCanvas().style.cursor = ""; });
      });
      scheduleStopLoad();
    });
  };

  const scheduleStopLoad = () => {
    clearTimeout(mapLoadTimer);
    mapLoadTimer = setTimeout(loadVisibleStops, 350);
  };
  
  const loadVisibleStops = async () => {
    if (!mapReady || mapView.hidden) return;

    const bounds = transitMap.getBounds();
    const south = bounds.getSouth();
    const west = bounds.getWest();
    const north = bounds.getNorth();
    const east = bounds.getEast();

    if (
      transitMap.getZoom() < 10.5 ||
      (north - south) * (east - west) > 0.055
    ) {
      stopsController?.abort();

      transitMap.getSource("transit-stops")?.setData({
        type: "FeatureCollection",
        features: []
      });

      setMapStatus("Zooma in för att visa hållplatserna i området.");
      return;
    }

    stopsController?.abort();
    stopsController = new AbortController();

    const currentController = stopsController;

    setMapStatus("Hämtar hållplatser …");

    const params = new URLSearchParams({
      min: `${south},${west}`,
      max: `${north},${east}`
    });

    try {
      const stops = await getJson(
        `${apiBase}/v6/map/stops?${params}`,
        { signal: currentController.signal }
      );

      // Ignorera svar från äldre anrop om kartan hunnit flyttas.
      if (stopsController !== currentController) return;

      // Deduplikera endast på unikt stopId.
      // Olika plattformar med samma namn eller parentId
      // ska behållas som separata hållplatslägen.
     
      // Deduplikera samma hållplats-ID endast när även koordinaterna
      // är identiska. Olika fysiska hållplatslägen ska behållas.
      const stopsByLocation = new Map();

      (Array.isArray(stops) ? stops : []).forEach((stop) => {
        const stopId = String(stop.stopId || "").trim();
        const lat = Number(stop.lat);
        const lon = Number(stop.lon);

        if (!stopId) return;

        const country = stopId.slice(0, 2).toLowerCase();

        if (!supportedMapCountries.has(country)) return;
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

        const modes = Array.isArray(stop.modes) ? stop.modes : [];
        const mode = markerMode(modes);

        if (!mode) return;

        // Samma ID kan förekomma på flera fysiska platser.
        const locationKey =
          `${stopId}@${lat.toFixed(7)},${lon.toFixed(7)}`;

        const existing = stopsByLocation.get(locationKey);

        if (existing) {
          existing.modes = [
            ...new Set([...existing.modes, ...modes])
          ];
          existing.mode = markerMode(existing.modes) || existing.mode;
          return;
        }

        stopsByLocation.set(locationKey, {
          stopId,
          name: stop.name || "Hållplats",
          parentId: stop.parentId || "",
          tz: stop.tz || "",
          lat,
          lon,
          country: country.toUpperCase(),
          modes,
          mode
        });
      });

      const features = [...stopsByLocation.values()].map((stop) => ({
  type: "Feature",
  id: `${stop.stopId}@${stop.lat.toFixed(7)},${stop.lon.toFixed(7)}`,
  geometry: {
    type: "Point",
    coordinates: [stop.lon, stop.lat]
  },
  properties: {
    name: stop.name,
    stopId: stop.stopId,
    parentId: stop.parentId,
    tz: stop.tz,
    lat: stop.lat,
    lon: stop.lon,
    country: stop.country,
    modes: stop.modes.join(" "),
    mode: stop.mode
  }
}));


      // Kontrollera igen innan kartans data uppdateras.
      if (stopsController !== currentController) return;

      transitMap.getSource("transit-stops")?.setData({
        type: "FeatureCollection",
        features
      });

      setMapStatus(
        features.length
          ? `${features.length.toLocaleString("sv-SE")} hållplatslägen i kartutsnittet`
          : "Inga hållplatser hittades i det här området."
      );

    } catch (error) {
      if (
        error.name !== "AbortError" &&
        stopsController === currentController
      ) {
        setMapStatus(
          "Hållplatserna kunde inte hämtas. Försök panorera eller zooma igen."
        );
      }
    }
  };


  const formatStopTime = (isoTime, timeZone) => {
    if (!isoTime) return "–:–";
    try { return new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: timeZone || undefined }).format(new Date(isoTime)); }
    catch { return new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" }).format(new Date(isoTime)); }
  };
  const loadDepartures = async (stop) => {
    departuresController?.abort();
    departuresController = new AbortController();
    showSmooth(departurePanel, "right");
    departureContent.replaceChildren();
    const title = document.createElement("h2");
    title.textContent = stop.name;
    const subtitle = document.createElement("p");
    subtitle.className = "departure-subtitle";
    const subtitleIcon = createTransportIcon(stop.mode || "bus");
    subtitle.append(subtitleIcon, document.createTextNode(`${mapModeNames[stop.mode] || "Kollektivtrafik"} · Kommande avgångar`));
    const searchTrip = document.createElement("button");
searchTrip.type = "button";
searchTrip.className = "departure-search";
searchTrip.textContent = "Sök resa";

searchTrip.addEventListener("click", () => {
  from.value = stop.name || "Hållplats";
  from.dataset.stopId = stop.stopId || "";
  from.dataset.lat = String(stop.lat ?? "");
  from.dataset.lon = String(stop.lon ?? "");
  from.dataset.country = stop.country || "";
  from.dataset.tz = stop.tz || "";
  from.dataset.type = "STOP";
  delete from.dataset.position;

  clearError(from);
  showPage("resa");
  window.setTimeout(() => to.focus({ preventScroll: true }), 270);
});
    const loading = document.createElement("p");
    loading.className = "departure-loading";
    loading.textContent = "Hämtar tider …";
    departureContent.append(title, subtitle, searchTrip, loading);
    animateContents(departureContent);
    const params = new URLSearchParams({ stopId: stop.stopId, n: "10", radius: "0", exactRadius: "true" });
    try {
      const result = await getJson(`${apiBase}/v6/stoptimes?${params}`, { signal: departuresController.signal });
      const departures = (result.stopTimes || []).filter((item) => !item.cancelled && !item.tripCancelled).slice(0, 10);
      const timeline = document.createElement("ol");
      timeline.className = "departure-timeline";
      departures.forEach((item, index) => {
        const row = document.createElement("li");
        row.style.setProperty("--row-index", index);
        const time = document.createElement("time");
        time.textContent = formatStopTime(item.place?.departure || item.place?.arrival, stop.tz);
        const dot = document.createElement("span");
        dot.className = "departure-dot";
        const details = document.createElement("span");
        details.className = "departure-details";
        const heading = document.createElement("span");
        heading.className = "departure-heading";
        const destination = document.createElement("strong");
        destination.textContent = item.headsign || item.tripTo?.name || "Avgång";
        heading.append(destination);
        const lineNumber = item.displayName || item.routeShortName;
        if (lineNumber) {
          const lineBadge = document.createElement("span");
          lineBadge.className = "departure-line-badge";
          lineBadge.textContent = lineNumber;
          heading.append(lineBadge);
        }
        const mode = document.createElement("span");
        mode.className = "departure-mode";
        mode.textContent = mapModeNames[markerMode(String(item.mode || "").split(" "))] || modeInfo[item.mode]?.[0] || "Kollektivtrafik";
        details.append(heading, mode);
        row.append(time, dot, details);
        timeline.append(row);
      });
      departureContent.replaceChildren(title, subtitle, searchTrip);
      if (departures.length) departureContent.append(timeline);
      else {
        const empty = document.createElement("p");
        empty.className = "departure-loading";
        empty.textContent = "Inga kommande avgångar hittades för hållplatsen.";
        departureContent.append(empty);
      }
      animateContents(departureContent);
    } catch (error) {
      if (error.name !== "AbortError") {
        const message = document.createElement("p");
        message.className = "departure-loading";
        message.textContent = "Avgångarna kunde inte hämtas just nu.";
        departureContent.replaceChildren(title, subtitle, searchTrip, message);
        animateContents(departureContent);
      }
    }
  };
  $("#departureClose").addEventListener("click", () => {
    departuresController?.abort();
    hideSmooth(departurePanel, "right");
  });
  mapCountry.addEventListener("change", () => {
    const [center, zoom] = countryViews[mapCountry.value];
    hideSmooth(departurePanel, "right");
    if (transitMap) transitMap.flyTo({ center, zoom, essential: true });
    else initTransitMap();
  });

  /* ---------- Min position ---------- */

  const locate = $("#locate");
  locate.addEventListener("click", (e) => {
    e.preventDefault();
    if (!navigator.geolocation) return toast("Din webbläsare kan inte hämta positionen.");
    locate.disabled = true;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      from.value = "Min position";
      ["stopId", "tz", "country", "type"].forEach((key) => delete from.dataset[key]);
      from.dataset.lat = String(coords.latitude);
      from.dataset.lon = String(coords.longitude);
      from.dataset.position = "true";
      locate.disabled = false;
      locate.classList.add("is-set");
      clearError(from);
      to.focus();
    }, () => {
      locate.disabled = false;
      toast("Kunde inte hämta din position. Kontrollera platsbehörigheten.");
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
  from.addEventListener("input", () => locate.classList.remove("is-set"));

  /* ---------- Riktiga hållplatsförslag från Transitous ---------- */

  const modeInfo = {
    BUS: ["Buss", "bus"], TROLLEYBUS: ["Trådbuss", "bus"], COACH: ["Buss", "bus"],
    TRAM: ["Spårvagn", "tram"], SUBWAY: ["Tunnelbana", "metro"], METRO: ["Tunnelbana", "metro"],
    SUBURBAN: ["Pendeltåg", "train"], REGIONAL_RAIL: ["Regionaltåg", "train"], RAIL: ["Tåg", "train"],
    REGIONAL_FAST_RAIL: ["Regionaltåg", "train"], NIGHT_RAIL: ["Nattåg", "train"],
    LONG_DISTANCE: ["Fjärrtåg", "train"], HIGHSPEED_RAIL: ["Snabbtåg", "train"],
    FERRY: ["Färja", "ferry"], FUNICULAR: ["Bana", "train"],
  };
  const supportedCountries = new Set([
    "SE", "GB", "DE", "CH", "NO", "NL", "FI", "FR", "ES", "IT", "DK", "PT", "GR", "US",
  ]);
  const countryNames = new Intl.DisplayNames(["sv"], { type: "region" });
  const setupStopAutocomplete = (input) => {
    const listbox = document.getElementById(`${input.id}Suggestions`);
    let timer;
    let controller;
    let items = [];
    let activeIndex = -1;

    const close = () => {
      hideSmooth(listbox, "up");
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      activeIndex = -1;
    };
    const showMessage = (message) => {
      listbox.replaceChildren();
      const status = document.createElement("p");
      status.className = "suggestion-status";
      status.textContent = message;
      listbox.append(status);
      showSmooth(listbox, "down");
      input.setAttribute("aria-expanded", "true");
    };
    const select = (stop) => {
      input.value = stop.name;
      input.dataset.stopId = stop.id || "";
      input.dataset.lat = stop.lat ?? "";
      input.dataset.lon = stop.lon ?? "";
      input.dataset.country = stop.country || "";
      input.dataset.tz = stop.tz || "";
      input.dataset.type = stop.type || "STOP";
      delete input.dataset.position;
      close();
      clearError(input);
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const setActive = (index) => {
      activeIndex = (index + items.length) % items.length;
      [...listbox.querySelectorAll(".suggestion")].forEach((option, i) => {
        option.setAttribute("aria-selected", String(i === activeIndex));
      });
      const active = listbox.querySelectorAll(".suggestion")[activeIndex];
      input.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    };

    input.addEventListener("input", () => {
      ["stopId", "lat", "lon", "country", "tz", "type", "position"].forEach((key) => delete input.dataset[key]);
      items = [];
      clearTimeout(timer);
      controller?.abort();
      const query = input.value.trim();
      if ([...query].length < 2) {
        close();
        return;
      }
      showMessage("Söker hållplatser …");
      timer = setTimeout(async () => {
        controller = new AbortController();
        try {
          const url = new URL("https://api.transitous.org/api/v1/geocode");
          url.search = new URLSearchParams({ text: query, type: "STOP", numResults: "50" });
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const stops = await response.json();
          if (input.value.trim() !== query) return;
          items = Array.isArray(stops)
            ? stops.filter((stop) => stop.name && stop.id && supportedCountries.has(String(stop.country || "").toUpperCase()))
            : [];
          listbox.replaceChildren();
          if (!items.length) {
            showMessage("Inga hållplatser hittades i Kollektivias länder. Prova ett annat namn.");
            return;
          }
          items.forEach((stop, index) => {
            const option = document.createElement("button");
            option.type = "button";
            option.id = `${input.id}-suggestion-${index}`;
            option.className = "suggestion";
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            const copy = document.createElement("span");
            copy.className = "suggestion-copy";
            const name = document.createElement("span");
            name.className = "suggestion-name";
            name.textContent = stop.name;
            copy.append(name);
            const areas = Array.isArray(stop.areas) ? stop.areas : [];
            const place = areas.find((area) => area.unique && area.adminLevel >= 6)
              || [...areas].filter((area) => area.adminLevel >= 6).sort((a, b) => b.adminLevel - a.adminLevel)[0];
            if (place?.name) {
              const location = document.createElement("span");
              location.className = "suggestion-place";
              location.textContent = place.name;
              copy.append(location);
            }
            option.append(copy);

            const meta = document.createElement("span");
            meta.className = "suggestion-meta";
            const countryLine = document.createElement("span");
            countryLine.className = "suggestion-meta-line";
            const countryCode = String(stop.country || "").toUpperCase();
            if (/^[A-Z]{2}$/.test(countryCode)) {
              const flag = document.createElement("span");
              flag.className = "suggestion-flag";
              flag.setAttribute("aria-hidden", "true");
              flag.textContent = String.fromCodePoint(...[...countryCode].map((letter) => 127397 + letter.charCodeAt(0)));
              countryLine.append(flag);
            }
            const countryLabel = document.createElement("span");
            countryLabel.textContent = countryCode ? countryNames.of(countryCode) : "Land okänt";
            countryLine.append(countryLabel);
            meta.append(countryLine);

            const modesLine = document.createElement("span");
            modesLine.className = "suggestion-mode-list";
            const modes = Array.isArray(stop.modes) ? [...new Set(stop.modes)] : [];
            modes.forEach((mode) => {
              const [label, iconName] = modeInfo[mode] || [mode, "route"];
              const modeItem = document.createElement("span");
              modeItem.className = "suggestion-meta-line";
              const icon = createIcon(iconName);
              const modeLabel = document.createElement("span");
              modeLabel.textContent = label;
              modeItem.append(icon, modeLabel);
              modesLine.append(modeItem);
            });
            if (modes.length) meta.append(modesLine);
            option.append(meta);
            option.addEventListener("pointerdown", (event) => event.preventDefault());
            option.addEventListener("click", () => select(stop));
            listbox.append(option);
          });
          showSmooth(listbox, "down");
          input.setAttribute("aria-expanded", "true");
        } catch (error) {
          if (error.name === "AbortError") return;
          if (input.value.trim() === query) showMessage("Kunde inte hämta hållplatser just nu. Försök igen.");
        }
      }, 250);
    });

    input.addEventListener("keydown", (event) => {
      if (listbox.hidden) return;
      if (event.key === "ArrowDown" && items.length) {
        event.preventDefault();
        setActive(activeIndex + 1);
      } else if (event.key === "ArrowUp" && items.length) {
        event.preventDefault();
        setActive(activeIndex < 0 ? items.length - 1 : activeIndex - 1);
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        select(items[activeIndex]);
      } else if (event.key === "Escape") {
        close();
      }
    });
    input.addEventListener("blur", () => setTimeout(() => {
      if (!listbox.contains(document.activeElement)) close();
    }, 0));
  };
  [from, to].forEach(setupStopAutocomplete);

  /* ---------- Byt plats på Från och Till ---------- */

  const swap = $("#swap");
  swap.addEventListener("click", () => {
    [from.value, to.value] = [to.value, from.value];
    ["stopId", "lat", "lon", "country", "tz", "type", "position"].forEach((key) => {
      [from.dataset[key], to.dataset[key]] = [to.dataset[key], from.dataset[key]];
    });
    swap.classList.toggle("is-spin");
    locate.classList.toggle("is-set", from.value === "Min position");
    [from, to].forEach((i) => pop(i.closest(".field")));
  });

  /* ---------- Färdmedel ---------- */

  $$(".chip-mode").forEach((chip) => {
    chip.addEventListener("click", () => {
      const on = chip.getAttribute("aria-pressed") === "true";
      chip.setAttribute("aria-pressed", String(!on));
      pop(chip);
    });
  });

  /* ---------- Tid ---------- */

  const seg = $(".segmented");
  const timeWrap = $("#timeWrap");
  const when = $("#when");

  $$(".seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      const later = btn.dataset.time === "later";
      seg.dataset.value = btn.dataset.time;
      $$(".seg").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      if (later) showSmooth(timeWrap, "down");
      else hideSmooth(timeWrap, "up");
      if (later && !when.value) {
        const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
        when.value = d.toISOString().slice(0, 16);
      }
    });
  });

  /* ---------- Snabbval ---------- */

  $$("#quick .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      to.value = chip.dataset.to;
      clearError(to);
      pop(to.closest(".field"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => (from.value ? to : from).focus({ preventScroll: true }), 250);
    });
  });

  /* ---------- Felhantering ---------- */

  const clearError = (input) => {
    input.closest(".field").classList.remove("is-error");
    if (!$$(".field.is-error").length) hideSmooth(hint, "up");
  };
  [from, to].forEach((i) => i.addEventListener("input", () => clearError(i)));

  const showError = (input, text) => {
    const field = input.closest(".field");
    field.classList.remove("is-error");
    void field.offsetWidth;
    field.classList.add("is-error");
    hint.textContent = text;
    showSmooth(hint, "down");
    input.focus();
  };

  /* ---------- Riktiga reseförslag ---------- */

  const results = $("#results");
  const list = $("#resultList");
  const title = $("#resultsTitle");
  const apiBase = "https://api.transitous.org/api";
  const getJson = async (url, options = {}) => {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`Trafikdata svarade med ${response.status}.`);
    return response.json();
  };
  const resolvePlace = async (input) => {
    const lat = Number(input.dataset.lat);
    const lon = Number(input.dataset.lon);
    if (input.dataset.position === "true") {
      const reverse = new URL(`${apiBase}/v1/reverse-geocode`);
      reverse.search = new URLSearchParams({ place: `${lat},${lon}`, type: "STOP,PLACE,ADDRESS", numResults: "10" });
      const matches = await getJson(reverse);
      const match = matches.find((item) => supportedCountries.has(String(item.country || "").toUpperCase()));
      if (!match) throw new Error("Din position ligger utanför Kollektivias stödda länder.");
      return { place: `${lat},${lon}`, country: match.country, tz: match.tz, name: "Min position", isCoordinate: true };
    }
    if (input.dataset.stopId && supportedCountries.has(input.dataset.country)) {
      return {
        place: input.dataset.stopId,
        country: input.dataset.country,
        tz: input.dataset.tz,
        name: input.value.trim(),
        isCoordinate: false,
      };
    }

    const lookup = new URL(`${apiBase}/v1/geocode`);
    lookup.search = new URLSearchParams({ text: input.value.trim(), type: "STOP,PLACE,ADDRESS", numResults: "50" });
    const matches = await getJson(lookup);
    const match = matches.find((item) => supportedCountries.has(String(item.country || "").toUpperCase()));
    if (!match) throw new Error(`Vi hittade ingen plats i Kollektivias stödda länder för ”${input.value.trim()}”.`);
    const isStop = match.type === "STOP" && match.id;
    return {
      place: isStop ? match.id : `${match.lat},${match.lon}${match.level != null ? `,${match.level}` : ""}`,
      country: String(match.country).toUpperCase(),
      tz: match.tz,
      name: match.name,
      isCoordinate: !isStop,
    };
  };
  const zonedTimeToIso = (value, timeZone) => {
    const [date, clock] = value.split("T");
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = clock.split(":").map(Number);
    const desired = Date.UTC(year, month - 1, day, hour, minute);
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    });
    let instant = desired;
    for (let i = 0; i < 3; i += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map((part) => [part.type, part.value]));
      const represented = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
      instant += desired - represented;
    }
    return new Date(instant).toISOString();
  };
  const formatTime = (value, timeZone) => {
    if (!value) return "–:–";
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: timeZone || undefined, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(value));
  };
  const formatDuration = (seconds) => {
    const minutes = Math.max(0, Math.round(Number(seconds || 0) / 60));
    if (minutes < 60) return minutes + " min";
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? hours + " h " + remainder + " min" : hours + " h";
  };
  const createIcon = (id) => {
    if (transportIconFiles[id]) return createTransportIcon(id);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("ico");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#i-${id}`);
    svg.append(use);
    return svg;
  };
  const renderMessage = (fromName, toName, message) => {
    title.textContent = `${fromName} till ${toName}`;
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = message;
    replaceChildrenSmooth(list, note);
    showSmooth(results, "up");
  };
  const createTripTimeline = (trip, fromPlace, toPlace, timeZone) => {
    const details = document.createElement("div");
    details.className = "trip-details";
    const heading = document.createElement("h3");
    heading.textContent = "Resan steg för steg";
    details.append(heading);
    const timeline = document.createElement("ol");
    timeline.className = "timeline";

    const addStop = (time, name, label, kind) => {
      const item = document.createElement("li");
      item.className = "timeline-stop " + kind;
      const timeEl = document.createElement("time");
      timeEl.textContent = formatTime(time, timeZone);
      const marker = document.createElement("span");
      marker.className = "timeline-marker";
      marker.setAttribute("aria-hidden", "true");
      const copy = document.createElement("span");
      copy.className = "timeline-copy";
      const caption = document.createElement("small");
      caption.textContent = label;
      const stopName = document.createElement("strong");
      stopName.textContent = name;
      copy.append(caption, stopName);
      item.append(timeEl, marker, copy);
      timeline.append(item);
    };

    const legs = trip.legs || [];
    addStop(trip.startTime, legs[0]?.from?.name || fromPlace.name, "Start", "is-origin");
    legs.forEach((leg, index) => {
      const previous = legs[index - 1];
      if (previous && previous.mode !== "WALK" && leg.mode !== "WALK") {
        const wait = Math.max(0, (new Date(leg.startTime) - new Date(previous.endTime)) / 1000);
        const transfer = document.createElement("li");
        transfer.className = "timeline-transfer";
        transfer.append(createIcon("swap"));
        const text = document.createElement("span");
        const stopName = previous.to?.name || leg.from?.name;
        text.textContent = "Byte" + (stopName ? " vid " + stopName : "") + (wait >= 60 ? " · " + formatDuration(wait) + " väntan" : "");
        transfer.append(text);
        timeline.append(transfer);
      }

      const item = document.createElement("li");
      item.className = "timeline-segment" + (leg.mode === "WALK" ? " is-walk" : "");
      const timeEl = document.createElement("time");
      timeEl.textContent = formatTime(leg.startTime, timeZone);
      const marker = document.createElement("span");
      marker.className = "timeline-marker";
      marker.append(createIcon(leg.mode === "WALK" ? "walk" : (modeInfo[leg.mode]?.[1] || "route")));
      const copy = document.createElement("span");
      copy.className = "timeline-copy";
      const title = document.createElement("strong");
      const modeLabel = leg.mode === "WALK" ? "Gång" : (modeInfo[leg.mode]?.[0] || "Kollektivtrafik");
      title.textContent = leg.mode === "WALK" ? modeLabel + " · " + formatDuration(leg.duration) : modeLabel;
      if (leg.mode !== "WALK" && (leg.routeShortName || leg.displayName)) {
        const route = document.createElement("span");
        route.className = "leg-line";
        route.textContent = leg.routeShortName || leg.displayName;
        title.append(" ", route);
      }
      const path = document.createElement("span");
      path.className = "timeline-path";
      path.textContent = (leg.from?.name || fromPlace.name) + " → " + (leg.to?.name || toPlace.name);
      copy.append(title);
      if (leg.headsign && leg.mode !== "WALK") {
        const direction = document.createElement("small");
        direction.textContent = "Mot " + leg.headsign;
        copy.append(direction);
      }
      copy.append(path);
      const meta = document.createElement("small");
      meta.className = "timeline-meta";
      meta.textContent = [
        formatTime(leg.startTime, timeZone) + "–" + formatTime(leg.endTime, timeZone),
        formatDuration(leg.duration),
        leg.agencyName,
        leg.realTime ? "Realtidsuppdaterad" : (leg.mode === "WALK" ? "" : "Tid enligt tidtabell"),
      ].filter(Boolean).join(" · ");
      copy.append(meta);
      item.append(timeEl, marker, copy);
      timeline.append(item);
    });
    const lastLeg = legs[legs.length - 1];
    addStop(trip.endTime, lastLeg?.to?.name || toPlace.name, "Framme", "is-destination");
    details.append(timeline);
    return details;
  };
  const renderTrips = (fromPlace, toPlace, trips) => {
    title.textContent = `${fromPlace.name} till ${toPlace.name}`;
    const cards = [];
    const timeZone = fromPlace.tz || undefined;
    trips.forEach((trip) => {
      const card = document.createElement("details");
      card.className = "trip";
      const summary = document.createElement("summary");
      summary.className = "trip-summary";
      summary.dataset.ripple = "";
      const top = document.createElement("span");
      top.className = "trip-top";
      const times = document.createElement("span");
      times.className = "trip-times";
      times.textContent = `${formatTime(trip.startTime, timeZone)} – ${formatTime(trip.endTime, timeZone)}`;
      const duration = document.createElement("span");
      duration.className = "trip-dur";
      duration.textContent = formatDuration(trip.duration);
      top.append(times, duration);
      summary.append(top);

      const legs = document.createElement("span");
      legs.className = "legs";
      (trip.legs || []).forEach((leg, index) => {
        if (index) {
          const separator = createIcon("chevron");
          separator.classList.add("leg-sep");
          legs.append(separator);
        }
        const legEl = document.createElement("span");
        legEl.className = "leg";
        const mode = leg.mode || "OTHER";
        const [modeLabel, iconName] = mode === "WALK" ? ["Gång", "walk"] : (modeInfo[mode] || ["Kollektivtrafik", "route"]);
        legEl.append(createIcon(iconName));
        if (mode !== "WALK" && (leg.routeShortName || leg.displayName)) {
          const route = document.createElement("span");
          route.className = "leg-line";
          route.textContent = leg.routeShortName || leg.displayName;
          legEl.append(route);
        }
        const legText = document.createElement("span");
        if (mode === "WALK") {
          legText.textContent = `${modeLabel} ${formatDuration(leg.duration)}`;
        } else {
          legText.textContent = modeLabel;
        }
        legEl.append(legText);
        legs.append(legEl);
      });
      summary.append(legs);

      const meta = document.createElement("span");
      meta.className = "trip-meta";
      const changes = Number(trip.transfers || 0);
      const updated = (trip.legs || []).some((leg) => leg.mode !== "WALK" && leg.realTime);
      const cancelled = (trip.legs || []).some((leg) => leg.cancelled);
      meta.textContent = `${changes === 0 ? "Inga byten" : `${changes} ${changes === 1 ? "byte" : "byten"}`}${updated ? " · Realtidsuppdaterad" : " · Tid enligt tidtabell"}${cancelled ? " · Turen är inställd" : ""}`;
      summary.append(meta);
      const tripDetails = createTripTimeline(trip, fromPlace, toPlace, timeZone);
      card.append(summary, tripDetails);
      card.addEventListener("click", (event) => {
        if (!card.open || !summary.contains(event.target)) return;
        if (!motionDuration()) return;
        event.preventDefault();
        if (card.dataset.closing) return;
        card.dataset.closing = "true";
        const animation = tripDetails.animate(
          [{ opacity: getComputedStyle(tripDetails).opacity, transform: "translateY(0)", clipPath: "inset(0)" }, { opacity: 0, transform: "translateY(-8px)", clipPath: "inset(0 0 100% 0)" }],
          { duration: 210, easing: "cubic-bezier(0.4, 0, 1, 1)" },
        );
        animation.onfinish = () => {
          card.open = false;
          delete card.dataset.closing;
        };
      });
      cards.push(card);
    });
    replaceChildrenSmooth(list, ...cards);
    showSmooth(results, "up");
  };

  $("#planner").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!from.value.trim()) return showError(from, "Ange var du börjar, eller välj Min position.");
    if (!to.value.trim()) return showError(to, "Ange vart du ska, så hittar vi närmaste hållplats.");

    hideSmooth(hint, "up");
    const label = $(".btn-label", go);
    go.classList.add("is-loading");
    label.textContent = "Söker";
    go.disabled = true;
    try {
      const selectedModes = $$(".chip-mode[aria-pressed='true']").flatMap((chip) => chip.dataset.modes.split(","));
      if (!selectedModes.length) throw new Error("Välj minst ett färdmedel.");
      const [fromPlace, toPlace] = await Promise.all([resolvePlace(from), resolvePlace(to)]);
      const parameters = new URLSearchParams({
        fromPlace: fromPlace.place,
        toPlace: toPlace.place,
        transitModes: [...new Set(selectedModes)].join(","),
        directModes: "WALK",
        maxTransfers: "4",
        timetableView: "true",
        searchWindow: "1800",
        detailedLegs: "false",
      });
      if (fromPlace.isCoordinate || toPlace.isCoordinate) parameters.set("radius", "1200");
      if (seg.dataset.value === "later" && when.value) parameters.set("time", zonedTimeToIso(when.value, fromPlace.tz));
      const plan = await getJson(`${apiBase}/v6/plan?${parameters}`);
      const trips = (plan.itineraries || []).filter((trip) => !trip.legs?.some((leg) => leg.cancelled)).slice(0, 5);
      if (!trips.length) {
        renderMessage(fromPlace.name, toPlace.name, "Inga resor hittades för den valda tiden och färdmedlen. Prova en annan avgångstid eller hållplats.");
      } else {
        renderTrips(fromPlace, toPlace, trips);
      }
    } catch (error) {
      renderMessage(from.value.trim(), to.value.trim(), error.message || "Kunde inte hämta resor just nu. Försök igen.");
    } finally {
      go.classList.remove("is-loading");
      go.disabled = false;
      label.textContent = "Sök resa";
      results.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
})();
