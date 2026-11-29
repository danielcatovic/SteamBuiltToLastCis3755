function initMapChart(containerSelector) {
  // Selects the target container
  const container = d3.select(containerSelector);
  container.html("");
  container.style("display", "block").style("border", "none").style("height", "auto");

  // Track which bandwidth metric is currently displayed 
  let activeMetric = "peak_gbps";

  // Configuration object storing display labels, CSV share columns, and color scale domains for each mode
  const metricMeta = {
    peak_gbps: {
      label: "Peak Bandwidth Capacity (Max Regional Activity)",
      shareKey: "peak_share_pct",
      domain: [0, 19000]
    },
    current_gbps: {
      label: "Live Snapshot Bandwidth (Current Regional Activity)",
      shareKey: "current_share_pct",
      domain: [0, 11000]
    }
  };

  // Interactive Metric Toggle Controls 
  const controlBar = container
    .append("div")
    .style("display", "flex")
    .style("justify-content", "center")
    .style("gap", "10px")
    .style("margin-bottom", "10px");

  // Bind button definitions to D3 elements to toggle between 24h Peak and Live Snapshot
  const buttons = controlBar
    .selectAll("button")
    .data([
      { key: "peak_gbps", text: "Peak Activity (24h Max)" },
      { key: "current_gbps", text: "Live Snapshot (Current)" }
    ])
    .join("button")  // Most CSS for each decide has been copy pasted from the original style.css, with any necessary changes needed
    .text(d => d.text)
    .style("padding", "6px 14px")
    .style("font-size", "13px")
    .style("cursor", "pointer")
    .style("border", "1px solid #66c0f4")
    .style("border-radius", "3px")
    .style("background", d => (d.key === activeMetric ? "#66c0f4" : "#171a21"))
    .style("color", d => (d.key === activeMetric ? "#171a21" : "#c7d5e0"))
    .style("font-weight", d => (d.key === activeMetric ? "bold" : "normal"));

  // SVG Canvas 
  const width = 900;
  const height = 430;

  // Use viewBox so the SVG scales automatically to any screen width
  const svg = container
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("width", "100%")
    .style("max-height", "420px")
    .style("background", "#111923")
    .style("border-radius", "4px");

  const mapGroup = svg.append("g");

  // Sequential Color Scale and SVG Gradient Legend 
  // changes from dark Steam slate (#243b53) to bright Steam blue (#66c0f4) cleanly
  const colorScale = d3.scaleSequential()
    .domain(metricMeta[activeMetric].domain)
    .interpolator(d3.interpolateRgb("#243b53", "#66c0f4"));

  // Define an SVG linear gradient for the color bar legend
  const defs = svg.append("defs");
  const linearGradient = defs.append("linearGradient").attr("id", "steam-legend-grad");
  linearGradient.selectAll("stop")
    .data([
      { offset: "0%", color: "#243b53" },
      { offset: "100%", color: "#66c0f4" }
    ])
    .join("stop")
    .attr("offset", d => d.offset)
    .attr("stop-color", d => d.color);

  // Positions the legend in the bottom-left corner of the map
  const legend = svg.append("g").attr("transform", `translate(24, ${height - 46})`);
  legend.append("rect")
    .attr("width", 180)
    .attr("height", 10)
    .attr("rx", 2)
    .style("fill", "url(#steam-legend-grad)");

  const legendTitle = legend.append("text")
    .attr("y", -6)
    .attr("fill", "#c7d5e0")
    .attr("font-size", "11px")
    .text(metricMeta[activeMetric].label);

  legend.append("text")
    .attr("y", 22)
    .attr("fill", "#8f98a0")
    .attr("font-size", "10px")
    .text("Low Activity");

  const legendMaxText = legend.append("text")
    .attr("x", 180)
    .attr("y", 22)
    .attr("text-anchor", "end")
    .attr("fill", "#8f98a0")
    .attr("font-size", "10px")
    .text("18.6 Tbps");

  // Floating Hover Tooltip
  const tooltip = d3.select("body")
    .append("div")
    .style("position", "absolute")
    .style("background", "rgba(23, 26, 33, 0.96)")
    .style("border", "1px solid #66c0f4")
    .style("color", "#c7d5e0")
    .style("padding", "10px 14px")
    .style("font-size", "12px")
    .style("line-height", "1.5")
    .style("border-radius", "4px")
    .style("box-shadow", "0 4px 12px rgba(0,0,0,0.5)")
    .style("pointer-events", "none")
    .style("opacity", 0);

  /**
   * Maps each country's geographic centroid [longitude, latitude] to one of Steam's 8 reporting regions.
   */
  function classifySteamRegion(feature) {
    const [lon, lat] = d3.geoCentroid(feature);
    if (lat < -10 && lon > 110) return "Oceania";
    if (lon >= -170 && lon <= -50 && lat > 23) return "North America";
    if (lon >= -118 && lon <= -75 && lat >= 7 && lat <= 23) return "Central America";
    if (lon >= -85 && lon <= -34 && lat < 13) return "South America";
    if (lon >= 25 && lon <= 63 && lat >= 12 && lat <= 42) return "Middle East";
    if (lon >= -25 && lon <= 55 && lat < 37) return "Africa";
    if (lon >= -25 && lon <= 60 && lat >= 35) return "Europe";
    if (lon > 60 && lat >= -10) return "Asia";
    return null;
  }

  // Helper to convert raw Gbps values into readable Tbps or Gbps strings
  function formatBandwidth(gbps) {
    return gbps >= 1000 ? `${(gbps / 1000).toFixed(2)} Tbps` : `${gbps.toFixed(1)} Gbps`;
  }

  // Loads World Map Geometry and cleaned Regional Bandwidth CSV 
  Promise.all([
    d3.json("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"),
    d3.csv("data/clean/steam_regional_activity.csv", d3.autoType)
  ]).then(([world, regionData]) => {
    // fast lookup map keyed by region name
    const regionLookup = new Map(regionData.map(d => [d.region, d]));

    // Converts topoJSON countries into geoJSON features 
    const countries = topojson.feature(world, world.objects.countries).features
      .filter(d => d.properties.name !== "Antarctica"); // Removes antarctica to look smoother on the map

    // Fits Natural Earth projection automatically inside the SVG viewport margins
    const projection = d3.geoNaturalEarth1().fitExtent(
      [[20, 15], [width - 20, height - 35]],
      { type: "FeatureCollection", features: countries }
    );
    const path = d3.geoPath().projection(projection);

    // Draw country paths colored by their Steam region's bandwidth
    const countryPaths = mapGroup
      .selectAll("path")
      .data(countries)
      .join("path")
      .attr("d", path)
      .attr("stroke", "#111923")
      .attr("stroke-width", 0.6)
      .attr("fill", d => {
        const stats = regionLookup.get(classifySteamRegion(d));
        return stats ? colorScale(stats[activeMetric]) : "#1e2a38";
      })
      .on("mouseover", function (event, d) {
        const regName = classifySteamRegion(d);
        const stats = regionLookup.get(regName);

        // Highlights all countries sharing the hovered Steam region and dim other regions
        countryPaths
          .attr("opacity", c => (classifySteamRegion(c) === regName ? 1 : 0.35))
          .attr("stroke", c => (classifySteamRegion(c) === regName ? "#66c0f4" : "#111923"));

        if (stats) {
          tooltip.style("opacity", 1).html(`
            <div style="color:#66c0f4;font-weight:bold;font-size:13px;margin-bottom:4px;">
              ${stats.region} <span style="color:#8f98a0;font-weight:normal;">(${d.properties.name})</span>
            </div>
            <div>Peak Bandwidth: <strong>${formatBandwidth(stats.peak_gbps)}</strong> (${stats.peak_share_pct}% global)</div>
            <div>Live Bandwidth: <strong>${formatBandwidth(stats.current_gbps)}</strong> (${stats.current_share_pct}% global)</div>
            <div style="color:#a4d007;margin-top:3px;">Prime-Time Surge: <strong>${stats.peak_to_current_ratio}x</strong> current</div>
          `);
        } else {
          tooltip.style("opacity", 1).html(`<strong>${d.properties.name}</strong><br/>No Steam regional data`);
        }
      })
      .on("mousemove", event => {
        tooltip
          .style("left", `${event.pageX + 14}px`)
          .style("top", `${event.pageY - 32}px`);
      })
      .on("mouseout", () => {
        // Restores full opacity across all regions when mouse exit
        countryPaths.attr("opacity", 1).attr("stroke", "#111923");
        tooltip.style("opacity", 0);
      });

    // Toggle Button Click Handler 
    buttons.on("click", function (event, btn) {
      activeMetric = btn.key;
      colorScale.domain(metricMeta[activeMetric].domain);

      // Updates active button styling
      buttons
        .style("background", d => (d.key === activeMetric ? "#66c0f4" : "#171a21"))
        .style("color", d => (d.key === activeMetric ? "#171a21" : "#c7d5e0"))
        .style("font-weight", d => (d.key === activeMetric ? "bold" : "normal"));

      // Updates legend labels
      legendTitle.text(metricMeta[activeMetric].label);
      legendMaxText.text(activeMetric === "peak_gbps" ? "18.6 Tbps" : "10.5 Tbps");

      // smooth transition map fill colors over 600ms
      countryPaths
        .transition()
        .duration(600)
        .attr("fill", d => {
          const stats = regionLookup.get(classifySteamRegion(d));
          return stats ? colorScale(stats[activeMetric]) : "#1e2a38";
        });
    });
  });
}