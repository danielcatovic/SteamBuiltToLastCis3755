function initGenreChart(containerSelector) {
  const container = d3.select(containerSelector);
  container.html("");
  container.style("display", "block").style("border", "none").style("height", "auto");

  // Tracks active y-axis metric and which genres are toggled off in the legend
  let activeMetric = "avg_players"; 
  const hiddenGenres = new Set();

  // Labels and number formatters for each toggle mode
  const metricConfig = {
    avg_players: {
      label: "Average Concurrent Players per Game",
      buttonText: "Avg Players / Game (Retention)",
      format: d => d.toFixed(1)
    },
    total_avg_players: {
      label: "Combined Average Players Across Genre",
      buttonText: "Total Genre Players (Volume)",
      format: d => d3.format(",")(Math.round(d))
    }
  };

  // Metric Toggle Buttons 
  const controlBar = container
    .append("div")
    .style("display", "flex")
    .style("justify-content", "center")
    .style("gap", "10px")
    .style("margin-bottom", "10px");

  const modeButtons = controlBar // CSS styling from style.css
    .selectAll("button")
    .data(["avg_players", "total_avg_players"])
    .join("button")
    .text(d => metricConfig[d].buttonText)
    .style("padding", "6px 14px")
    .style("font-size", "13px")
    .style("cursor", "pointer")
    .style("border", "1px solid #66c0f4")
    .style("border-radius", "3px")
    .style("background", d => (d === activeMetric ? "#66c0f4" : "#171a21"))
    .style("color", d => (d === activeMetric ? "#171a21" : "#c7d5e0"))
    .style("font-weight", d => (d === activeMetric ? "bold" : "normal"));

  // Standard D3 Margin Convention and SVG Canvas 
  const margin = { top: 28, right: 155, bottom: 45, left: 68 };
  const width = 900 - margin.left - margin.right;
  const height = 400 - margin.top - margin.bottom;

  const svgRoot = container
    .append("svg")
    .attr("viewBox", `0 0 900 400`)
    .style("width", "100%")
    .style("max-height", "410px")
    .style("background", "#111923")
    .style("border-radius", "4px");

  const svg = svgRoot
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  // Color palette mapping each of the top 6 Steam genres to a distinct color
  const colorScale = d3.scaleOrdinal()
    .domain(["Strategy", "Simulation", "RPG", "Action", "Adventure", "Indie"])
    .range(["#66c0f4", "#a4d007", "#e5a93b", "#ff6b6b", "#b388ff", "#4dd0e1"]);

  // Hover Tooltip Styling
  const tooltip = d3.select("body")
    .append("div")
    .style("position", "absolute")
    .style("background", "rgba(23, 26, 33, 0.96)")
    .style("border", "1px solid #66c0f4")
    .style("color", "#c7d5e0")
    .style("padding", "8px 12px")
    .style("font-size", "12px")
    .style("line-height", "1.5")
    .style("border-radius", "4px")
    .style("pointer-events", "none")
    .style("opacity", 0);

  // Load Cleaned Yearly Genre Data 
  d3.csv("data/clean/steam_genres_yearly.csv", d3.autoType).then(data => {
    const years = Array.from(new Set(data.map(d => d.year))).sort(d3.ascending);
    const genres = colorScale.domain();
    // Group rows by genre name so d3.line() can draw one continuous path per genre
    const grouped = d3.group(data, d => d.genre);

    // X scale places discrete years evenly across the chart width
    const xScale = d3.scalePoint()
      .domain(years)
      .range([0, width])
      .padding(0.15);

    // Y scale updates dynamically whenever the user toggles metrics or hides genres
    const yScale = d3.scaleLinear()
      .range([height, 0]);

    // SVG groups for horizontal gridlines, axes, lines, and data points
    const gridGroup = svg.append("g").attr("class", "grid");
    const xAxisGroup = svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .style("color", "#8f98a0")
      .style("font-size", "12px");

    const yAxisGroup = svg.append("g")
      .style("color", "#8f98a0")
      .style("font-size", "12px");

    const yAxisLabel = svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -50)
      .attr("text-anchor", "middle")
      .attr("fill", "#c7d5e0")
      .attr("font-size", "12px");

    const linesGroup = svg.append("g");
    const dotsGroup = svg.append("g");

    // Interactive Right-Side Legend 
    const legend = svg.append("g")
      .attr("transform", `translate(${width + 20}, 10)`);

    legend.append("text")
      .attr("y", -8)
      .attr("fill", "#8f98a0")
      .attr("font-size", "11px")
      .text("Click to Toggle Genre:");

    const legendItems = legend.selectAll(".legend-item")
      .data(genres)
      .join("g")
      .attr("class", "legend-item")
      .attr("transform", (d, i) => `translate(0, ${i * 28 + 10})`)
      .style("cursor", "pointer")
      .on("click", (event, genre) => {
        // Toggles genre visibility while ensuring at least 1 genre remains visible
        if (hiddenGenres.has(genre)) {
          hiddenGenres.delete(genre);
        } else if (hiddenGenres.size < genres.length - 1) {
          hiddenGenres.add(genre);
        }
        updateChart();
      });

    legendItems.append("rect")
      .attr("width", 14)
      .attr("height", 14)
      .attr("rx", 2)
      .attr("fill", d => colorScale(d));

    legendItems.append("text")
      .attr("x", 22)
      .attr("y", 11)
      .attr("fill", "#c7d5e0")
      .attr("font-size", "12px")
      .text(d => d);

    // y-axis domain and smoothly animates lines, points, and gridlines.
    function updateChart() {
      const visibleData = data.filter(d => !hiddenGenres.has(d.genre));
      const maxVal = d3.max(visibleData, d => d[activeMetric]) || 200;

      // Add headroom above the highest visible point
      yScale.domain([0, maxVal * 1.12]).nice();

      // Renders axes and horizontal dashed gridlines
      xAxisGroup.call(d3.axisBottom(xScale).tickFormat(d3.format("d")));
      yAxisGroup.transition().duration(500).call(d3.axisLeft(yScale).ticks(6));
      yAxisLabel.text(metricConfig[activeMetric].label);

      gridGroup
        .transition()
        .duration(500)
        .call(d3.axisLeft(yScale).ticks(6).tickSize(-width).tickFormat(""))
        .call(g => g.select(".domain").remove())
        .call(g => g.selectAll("line").attr("stroke", "#1e2a38").attr("stroke-dasharray", "3,3"));

      // Dims legend items that are currently toggled off
      legendItems.attr("opacity", d => (hiddenGenres.has(d) ? 0.35 : 1));

      // Path generator converting pairs into SVG path commands
      const lineGen = d3.line()
        .x(d => xScale(d.year))
        .y(d => yScale(d[activeMetric]));

      const activeGenres = genres.filter(g => !hiddenGenres.has(g));

      // Data joining for genre trend lines
      linesGroup.selectAll(".genre-line")
        .data(activeGenres, d => d)
        .join(
          enter => enter.append("path")
            .attr("class", "genre-line")
            .attr("fill", "none")
            .attr("stroke", d => colorScale(d))
            .attr("stroke-width", 2.8)
            .attr("d", d => lineGen(grouped.get(d) || [])),
          update => update.transition().duration(500)
            .attr("d", d => lineGen(grouped.get(d) || [])),
          exit => exit.remove()
        );

      // Data joining for individual yearly circle markers
      dotsGroup.selectAll(".genre-dot")
        .data(visibleData, d => `${d.genre}-${d.year}`)
        .join(
          enter => enter.append("circle")
            .attr("class", "genre-dot")
            .attr("r", 5)
            .attr("fill", d => colorScale(d.genre))
            .attr("stroke", "#111923")
            .attr("stroke-width", 1.5)
            .attr("cx", d => xScale(d.year))
            .attr("cy", d => yScale(d[activeMetric])),
          update => update.transition().duration(500)
            .attr("cx", d => xScale(d.year))
            .attr("cy", d => yScale(d[activeMetric])),
          exit => exit.remove()
        )
        .on("mouseover", function (event, d) {
          d3.select(this).transition().duration(120).attr("r", 7.5);
          tooltip.style("opacity", 1).html(`
            <div style="color:${colorScale(d.genre)};font-weight:bold;font-size:13px;">
              ${d.genre} (${d.year})
            </div>
            <div>Avg Players / Game: <strong>${d.avg_players.toFixed(1)}</strong></div>
            <div>Combined Genre Players: <strong>${d3.format(",")(d.total_avg_players)}</strong></div>
            <div style="color:#8f98a0;font-size:11px;">Sample: ${d.game_count} tracked titles</div>
          `);
        })
        .on("mousemove", event => {
          tooltip
            .style("left", `${event.pageX + 14}px`)
            .style("top", `${event.pageY - 32}px`);
        })
        .on("mouseout", function () {
          d3.select(this).transition().duration(120).attr("r", 5);
          tooltip.style("opacity", 0);
        });
    }

    // Switching between avg Players/Game and Total Genre Players
    modeButtons.on("click", function (event, mode) {
      activeMetric = mode;
      modeButtons
        .style("background", d => (d === activeMetric ? "#66c0f4" : "#171a21"))
        .style("color", d => (d === activeMetric ? "#171a21" : "#c7d5e0"))
        .style("font-weight", d => (d === activeMetric ? "bold" : "normal"));
      updateChart();
    });

    // render
    updateChart();
  });
}