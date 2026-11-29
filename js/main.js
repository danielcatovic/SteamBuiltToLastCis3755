document.addEventListener("DOMContentLoaded", function () {
  const container = document.getElementById("fullpage");
  const sections = document.querySelectorAll(".section");

  // 1. Create right-side navigation dots automatically
  const nav = document.createElement("div");
  nav.id = "slide-nav";
  sections.forEach((section, index) => {
    const dot = document.createElement("button");
    dot.setAttribute("aria-label", `Go to slide ${index + 1}`);
    dot.addEventListener("click", () => {
      section.scrollIntoView({ behavior: "smooth" });
    });
    nav.appendChild(dot);
  });
  document.body.appendChild(nav);

  const dots = nav.querySelectorAll("button");

  // 2. Highlight active dot & trigger D3 updates when a slide enters view
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const index = Array.from(sections).indexOf(entry.target);
          dots.forEach((d, i) => d.classList.toggle("active", i === index));

          // Optional: trigger D3 animations when specific pages appear
          if (entry.target.id === "page-4") {
            // e.g., animateGenreChart();
          }
        }
      });
    },
    { root: container, threshold: 0.6 }
  );

  sections.forEach((section) => observer.observe(section));

  // 3. Initialize D3 charts
  initMapChart("#vis-map");
  initGenreChart("#vis-genres");
  initDashboard("#vis-dashboard");
});