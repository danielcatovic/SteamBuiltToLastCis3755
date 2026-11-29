function initDashboard(containerSelector) {
  const container = d3.select(containerSelector);
  container.html("");
  container.style("display", "block").style("border", "none").style("height", "auto");

  // Hides HTML controls so D3 manages all filter state cleanly
  d3.select("#page-6 .controls").style("display", "none");

  // Central filter & selection state
  const state = {
    genre: "All",
    multiplayer: false,
    moddable: false,
    freetoplay: false,
    selectedGame: null
  };

  let allData = [];
  let updateDashboard = () => {};

  // Filter Controls Bar 
  const controls = container
    .append("div")
    .style("display", "flex")
    .style("flex-wrap", "wrap")
    .style("justify-content", "center")
    .style("align-items", "center")
    .style("gap", "14px")
    .style("margin-bottom", "12px")
    .style("font-size", "13px");

  const genreWrap = controls.append("label").style("color", "#c7d5e0");
  genreWrap.append("span").text("Genre: ").style("margin-right", "6px");

  const genreSelect = genreWrap
    .append("select")
    .style("background", "#171a21")
    .style("color", "#66c0f4")
    .style("border", "1px solid #66c0f4")
    .style("padding", "5px 10px")
    .style("border-radius", "3px")
    .style("cursor", "pointer");

  // Builds interactive toggle checkboxes for each main feature
  const featureDefs = [
    { key: "multiplayer", label: "Multiplayer" },
    { key: "moddable", label: "Mod Support" },
    { key: "freetoplay", label: "Free-to-Play" }
  ];

  featureDefs.forEach(feat => { // CSS styling based of steam + style.css
    const lbl = controls
      .append("label")
      .style("display", "inline-flex")
      .style("align-items", "center")
      .style("gap", "6px")
      .style("padding", "5px 10px")
      .style("background", "#171a21")
      .style("border", "1px solid #2a475e")
      .style("border-radius", "3px")
      .style("cursor", "pointer")
      .style("user-select", "none");

    lbl.append("input")
      .attr("type", "checkbox")
      .style("accent-color", "#66c0f4")
      .style("cursor", "pointer")
      .on("change", function () {
        state[feat.key] = this.checked;
        lbl.style("border-color", this.checked ? "#66c0f4" : "#2a475e");
        updateDashboard();
      });

    lbl.append("span").text(feat.label);
  });

  // Two-Column Layout, Left Scatter SVG + Right Inspector Card 
  const layout = container
    .append("div")
    .style("display", "grid")
    .style("grid-template-columns", "2.1fr 1fr")
    .style("gap", "14px")
    .style("align-items", "stretch");

  const margin = { top: 24, right: 24, bottom: 44, left: 62 };
  const width = 620 - margin.left - margin.right;
  const height = 370 - margin.top - margin.bottom;

  const svgRoot = layout
    .append("svg")
    .attr("viewBox", "0 0 620 370")
    .style("width", "100%")
    .style("background", "#111923")
    .style("border-radius", "4px");

  const svg = svgRoot
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const detailPanel = layout
    .append("div")
    .style("background", "#111923")
    .style("border", "1px solid #2a475e")
    .style("border-radius", "4px")
    .style("padding", "16px")
    .style("text-align", "left")
    .style("display", "flex")
    .style("flex-direction", "column")
    .style("justify-content", "space-between");

  // genre color encoding matching page 4's line chart
  const colorScale = d3.scaleOrdinal()
    .domain(["Strategy", "Simulation", "RPG", "Action", "Adventure", "Indie"])
    .range(["#66c0f4", "#a4d007", "#e5a93b", "#ff6b6b", "#b388ff", "#4dd0e1"]);

  // Hover tooltip
  const tooltip = d3.select("body")
    .append("div")
    .style("position", "absolute")
    .style("background", "rgba(23, 26, 33, 0.96)")
    .style("border", "1px solid #66c0f4")
    .style("color", "#c7d5e0")
    .style("padding", "8px 12px")
    .style("font-size", "12px")
    .style("border-radius", "4px")
    .style("pointer-events", "none")
    .style("opacity", 0);

  // Load Cleaned Game Dashboard Dataset 
  d3.csv("data/clean/steam_games_dashboard.csv", d3.autoType).then(data => {
    allData = data;

    // Derive Player Retention Ratio (%) = (Avg Concurrent Players / Peak Concurrent Players) * 100
    allData.forEach(d => {
      d.stickiness_pct = +((d.avg_players / d.peak_players) * 100).toFixed(1);
    });

    // Populates Genre dropdown options
    const genres = ["All", ...colorScale.domain()];
    genreSelect
      .selectAll("option")
      .data(genres)
      .join("option")
      .attr("value", d => d)
      .text(d => d);

    genreSelect.on("change", function () {
      state.genre = this.value;
      updateDashboard();
    });

    // Scales:
    // X = Linear Retention Ratio (%)
    // Y = Logarithmic Peak Concurrent Players (prevents high-peak outliers from compressing smaller titles)
    // R = Square-root bubble radius proportional to Average Concurrent Players
    // After googling and looking up resources, these were the easiest to do for this chart

    const xScale = d3.scaleLinear().domain([0, 62]).range([0, width]);
    const yScale = d3.scaleLog().domain([300, 150000]).range([height, 0]);
    const rScale = d3.scaleSqrt()
      .domain([200, d3.max(allData, d => d.avg_players)])
      .range([5, 19]);

    // Renders background gridlines and axes
    svg.append("g")
      .call(d3.axisLeft(yScale).ticks(5, "~s").tickSize(-width).tickFormat(""))
      .call(g => g.select(".domain").remove())
      .call(g => g.selectAll("line").attr("stroke", "#1e2a38").attr("stroke-dasharray", "3,3"));

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .style("color", "#8f98a0")
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d => `${d}%`));

    svg.append("g")
      .style("color", "#8f98a0")
      .call(d3.axisLeft(yScale).ticks(5, "~s"));

    // Axis titles
    svg.append("text")
      .attr("x", width / 2)
      .attr("y", height + 36)
      .attr("text-anchor", "middle")
      .attr("fill", "#c7d5e0")
      .attr("font-size", "12px")
      .text("Player Retention Ratio (Avg ÷ Peak Concurrent Players)");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -45)
      .attr("text-anchor", "middle")
      .attr("fill", "#c7d5e0")
      .attr("font-size", "12px")
      .text("Peak Concurrent Players (Log Scale)");

    const bubblesGroup = svg.append("g");

    // Renders the right-hand selected Game Stats card with progress bars and feature badges.
    function renderDetailCard(game, matchCount) {
      detailPanel.html("");
      if (!game) {
        detailPanel.append("div")
          .style("color", "#8f98a0")
          .style("margin", "auto")
          .style("text-align", "center")
          .html("No games match all selected filters.<br/><small>Try unchecking one of the feature filters.</small>"); // anti error just in case
        return;
      }

      const header = detailPanel.append("div");
      header.append("div")
        .style("font-size", "11px")
        .style("text-transform", "uppercase")
        .style("letter-spacing", "0.06em")
        .style("color", "#8f98a0")
        .text(`Selected Game (${matchCount} matching)`);

      header.append("div")
        .style("font-size", "16px")
        .style("font-weight", "bold")
        .style("color", "#ffffff")
        .style("margin", "4px 0")
        .text(game.name);

      header.append("span")
        .style("display", "inline-block")
        .style("padding", "2px 8px")
        .style("font-size", "11px")
        .style("border-radius", "3px")
        .style("background", colorScale(game.primary_genre))
        .style("color", "#111923")
        .style("font-weight", "bold")
        .text(game.primary_genre);

      // Visual metric progress bars
      const barsWrap = detailPanel.append("div").style("margin", "12px 0");
      const metrics = [
        { label: "Retention Ratio", val: `${game.stickiness_pct}%`, pct: Math.min((game.stickiness_pct / 60) * 100, 100), color: "#66c0f4" },
        { label: "Sustained Months", val: `${game.active_months} / 33 mo`, pct: (game.active_months / 33) * 100, color: "#a4d007" },
        { label: "Avg Concurrent", val: d3.format(",")(Math.round(game.avg_players)), pct: Math.min((game.avg_players / 3100) * 100, 100), color: "#e5a93b" }
      ];

      metrics.forEach(m => {
        const row = barsWrap.append("div").style("margin-bottom", "10px");
        const top = row.append("div").style("display", "flex").style("justify-content", "space-between").style("font-size", "12px").style("margin-bottom", "3px");
        top.append("span").style("color", "#8f98a0").text(m.label);
        top.append("strong").style("color", "#c7d5e0").text(m.val);

        const track = row.append("div").style("width", "100%").style("height", "7px").style("background", "#1e2a38").style("border-radius", "3px");
        track.append("div").style("width", `${m.pct}%`).style("height", "100%").style("background", m.color).style("border-radius", "3px");
      });

      // Features status pills
      const tagsRow = detailPanel.append("div").style("display", "flex").style("flex-wrap", "wrap").style("gap", "6px");
      const badges = [
        { active: game.multiplayer === 1, text: "Multiplayer" },
        { active: game.moddable === 1, text: "Mod Support" },
        { active: game.singleplayer === 1, text: "Singleplayer" },
        { active: game.freetoplay === 1, text: "Free-to-Play" }
      ];

      badges.forEach(b => {
        tagsRow.append("span")
          .style("font-size", "11px")
          .style("padding", "3px 7px")
          .style("border-radius", "3px")
          .style("border", b.active ? "1px solid #66c0f4" : "1px solid #2a3441")
          .style("color", b.active ? "#66c0f4" : "#55606e")
          .text(b.active ? `✓ ${b.text}` : b.text);
      });
    }

    /**
     * Filters the dataset against active controls and updates bubbles + inspector card smoothly.
     */
    updateDashboard = function () {
      const filtered = allData.filter(d => {
        if (state.genre !== "All" && d.primary_genre !== state.genre) return false;
        if (state.multiplayer && d.multiplayer !== 1) return false;
        if (state.moddable && d.moddable !== 1) return false;
        if (state.freetoplay && d.freetoplay !== 1) return false;
        return true;
      });

      // Defaults to the first matching game if the previously selected game was outed
      if (!state.selectedGame || !filtered.some(d => d.appid === state.selectedGame.appid)) {
        state.selectedGame = filtered[0] || null;
      }
      renderDetailCard(state.selectedGame, filtered.length);

      // Keyed data join by Steam AppID so transitions track individual games accurately
      const circles = bubblesGroup
        .selectAll(".game-bubble")
        .data(filtered, d => d.appid);

      circles.exit()
        .interrupt()
        .transition()
        .duration(200)
        .attr("r", 0)
        .remove();

      const entered = circles.enter()
        .append("circle")
        .attr("class", "game-bubble")
        .attr("cx", d => xScale(d.stickiness_pct))
        .attr("cy", d => yScale(d.peak_players))
        .attr("r", 0)
        .attr("fill", d => colorScale(d.primary_genre))
        .attr("fill-opacity", 0.85)
        .style("cursor", "pointer");

      const merged = entered.merge(circles);

      // Hover and click interactions
      merged
        .on("mouseover", function (event, d) {
          d3.select(this).attr("fill-opacity", 1).attr("stroke", "#ffffff");
          tooltip.style("opacity", 1).html(`
            <div style="color:${colorScale(d.primary_genre)};font-weight:bold;">${d.name}</div>
            <div>Genre: ${d.primary_genre}</div>
            <div>Avg Players: <strong>${d.avg_players}</strong> | Peak: <strong>${d3.format(",")(d.peak_players)}</strong></div>
            <div>Retention Ratio: <strong>${d.stickiness_pct}%</strong> (${d.active_months} mo)</div>
            <div style="color:#8f98a0;font-size:11px;margin-top:2px;">Click bubble to inspect stats</div>
          `);
        })
        .on("mousemove", event => {
          tooltip.style("left", `${event.pageX + 14}px`).style("top", `${event.pageY - 32}px`);
        })
        .on("mouseout", function (event, d) {
          const isSelected = state.selectedGame && d.appid === state.selectedGame.appid;
          d3.select(this)
            .attr("fill-opacity", 0.85)
            .attr("stroke", isSelected ? "#ffffff" : "#111923");
          tooltip.style("opacity", 0);
        })
        .on("click", function (event, d) {
          state.selectedGame = d;
          updateDashboard();
        });

      // Animates bubble positions, rad, and selected highlight ring
      merged
        .interrupt()
        .transition()
        .duration(350)
        .attr("cx", d => xScale(d.stickiness_pct))
        .attr("cy", d => yScale(d.peak_players))
        .attr("r", d => rScale(d.avg_players))
        .attr("stroke", d => (state.selectedGame && d.appid === state.selectedGame.appid ? "#ffffff" : "#111923"))
        .attr("stroke-width", d => (state.selectedGame && d.appid === state.selectedGame.appid ? 2.5 : 1.2));
    };
    // final render
    updateDashboard();
  });
}