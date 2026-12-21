# Santhosh Kumar Sharoff

[View my engineering portfolio](https://santhoshbuildz.github.io/)

I’m a master’s student in embedded and cyber-physical systems at UC Irvine. The portfolio includes a searchable project archive and three featured projects.

- **EagleNav** pairs on-device object detection with depth measurements on iOS and Android.
- **LightSwarm** lets you disconnect a simulated ESP32 leader and watch the remaining nodes elect a replacement.
- **Whisper Overlay** transcribes or translates macOS audio locally and exports timed captions.

## Running the site

Open `index.html` in a browser. The site uses plain HTML, CSS and JavaScript. It needs no package installation, build step, server or API key.

GitHub Pages serves the root of the `main` branch. The pixel art illustrates the featured projects. The LightSwarm demo uses sample readings.

## Project archive

Use [the archive](https://santhoshbuildz.github.io/#archive) to find a project by skill or category. Each entry has a permanent fragment link, such as [ThermoPress](https://santhoshbuildz.github.io/#project-thermopress). The three featured projects are also searchable.

Entries live in the HTML as native `details` elements, so the full collection can be read without JavaScript. To add a project, copy one entry, choose a unique `project-` ID and reuse one of the existing `data-area` values. Include alternate project names or technology names in `data-search`. The browser calculates result counts and handles filtering, sharing and deep links.
