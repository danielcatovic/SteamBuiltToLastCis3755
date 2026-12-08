# Built To Last: What Makes a Steam Game Stay Popular for Years

An interactive data visualization web application exploring global Steam activity, multi-year genre retention trends (2017–2020), and game level longevity features (multiplayer, mod support, and free-to-play models).

- **Live Website:** [https://danielcatovic.github.io/SteamBuiltToLastCis3755/](https://danielcatovic.github.io/SteamBuiltToLastCis3755/)
- **Team:** Daniel Catovic, Yastene Labani, Timmy Phung (CIS 3755)

---

## How to Run Locally

Because D3 loads local `.csv` files using `fetch()`, browsers block `file://` URLs due to security rules. Run the site through any local HTTP server, our recommendation:

### VS Code Live Server 
1. Open the project folder in **Visual Studio Code**.
2. Install/enable the **Live Server** extension.
3. Right-click `index.html` and select **Open with Live Server**.

---

### Dependecies

Majority of features are already installed into the site when viewed, If one wanted to view the scripts, need to have Python Installed

## File Guide
- `css/`: Main CSS that powers site (Inspired by Steam's own Style)
- `data/`: contains all raw/clean data, alongside scripts
- `js/` 
  - `dashboard.js`: Dashboard Chart visualization
  - `genreChart.js`: Genre Chart visualization
  - `main.js`: Main JSON file that initializes charts + runs animations for scrolling.
  - `mapChart.js`: Map Chart visualization
- `index.html`: main html file for our website.
